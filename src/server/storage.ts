import crypto from 'node:crypto';
import type { Request } from 'express';
import type {
  ActivityChange,
  ActivityEntityType,
  ActivityLog,
  Appointment,
  PaymentRecord,
  TransactionReceipt,
  UserAccount,
  UserDirectoryRecord,
  UserRole,
} from '../types.ts';
import type { StudioDatabase } from './db.ts';
import { sanitizeUserForClient } from './rls.ts';
import { sanitizeText, secureId } from './security.ts';

const MAX_ACTIVITY_LOGS = 2000;

const SENSITIVE_FIELD_NAMES = new Set([
  'password',
  'passwordHash',
  'token',
  'rawToken',
  'tokenHash',
  'emailVerificationTokenHash',
  'emailVerificationExpiresAt',
  'emailVerificationCodeHash',
  'emailVerificationCodeExpiresAt',
  'emailVerificationCodeAttempts',
  'verificationCode',
  'receiptImage',
  'accountNumber',
]);

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 30);
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,30}$/.test(username);
}

export function generateUniqueUsername(
  db: StudioDatabase,
  seed: string,
  excludeUserId?: string,
): string {
  const baseRaw = normalizeUsername(seed.replace(/\s+/g, '_'));
  const base = (baseRaw.length >= 3 ? baseRaw : `client_${baseRaw || 'jw'}`).slice(0, 22);

  const taken = new Set(
    db.users
      .filter((u) => u.id !== excludeUserId && u.username)
      .map((u) => u.username.toLowerCase()),
  );

  if (!taken.has(base)) return base;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const suffix = crypto.randomInt(100, 9999);
    const candidate = `${base.slice(0, 25)}_${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 20)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function ensureUsernameOnUser(db: StudioDatabase, user: UserAccount): string {
  if (user.username && isValidUsername(user.username)) return user.username;
  const seed = user.name || user.email.split('@')[0] || user.phone.slice(-6) || 'guest';
  user.username = generateUniqueUsername(db, seed, user.id);
  return user.username;
}

function safeDiffValue(field: string, value: unknown): string | number | boolean | null {
  if (SENSITIVE_FIELD_NAMES.has(field)) {
    return value ? '[REDACTED]' : null;
  }
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return '[IMAGE_UPLOAD]';
    return value.length > 140 ? `${value.slice(0, 140)}…` : value;
  }
  if (Array.isArray(value)) {
    return value.join(', ').slice(0, 140);
  }
  return String(value).slice(0, 140);
}

/**
 * Computes field-by-field before/after differences for audit tracking.
 * Sensitive credentials and raw image data URLs are automatically redacted.
 */
export function computeFieldChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[],
): ActivityChange[] {
  const changes: ActivityChange[] = [];
  for (const field of fields) {
    const prevVal = safeDiffValue(field, before[field]);
    const nextVal = safeDiffValue(field, after[field]);
    if (prevVal !== nextVal) {
      changes.push({ field, before: prevVal, after: nextVal });
    }
  }
  return changes;
}

function hashClientIp(req?: Request): string | undefined {
  if (!req) return undefined;
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket?.remoteAddress) || '';
  if (!rawIp.trim()) return undefined;
  return crypto.createHash('sha256').update(rawIp.trim()).digest('hex').slice(0, 12);
}

function cleanUserAgent(req?: Request): string | undefined {
  if (!req) return undefined;
  const ua = req.headers['user-agent'];
  if (typeof ua !== 'string' || !ua.trim()) return undefined;
  return sanitizeText(ua, 160);
}

export interface RecordActivityInput {
  req?: Request;
  user?: Pick<UserAccount, 'id' | 'name' | 'username' | 'role'> | null;
  actorFallback?: { userId?: string; userName: string; username?: string; userRole: UserRole | 'guest' };
  action: string;
  entityType: ActivityEntityType;
  entityId?: string;
  description: string;
  changes?: ActivityChange[];
  metadata?: Record<string, string | number | boolean | null>;
}

/**
 * Appends an immutable activity / change-tracking entry to the database.
 */
export function recordActivity(db: StudioDatabase, input: RecordActivityInput): ActivityLog {
  const now = new Date().toISOString();
  const entry: ActivityLog = {
    id: secureId('act'),
    userId: input.user?.id ?? input.actorFallback?.userId,
    userName: input.user?.name ?? input.actorFallback?.userName ?? 'Anonymous Visitor',
    username: input.user?.username ?? input.actorFallback?.username,
    userRole: input.user?.role ?? input.actorFallback?.userRole ?? 'guest',
    action: sanitizeText(input.action, 64),
    entityType: input.entityType,
    entityId: input.entityId ? sanitizeText(input.entityId, 64) : undefined,
    description: sanitizeText(input.description, 280),
    changes: input.changes && input.changes.length > 0 ? input.changes : undefined,
    metadata: input.metadata,
    ipHash: hashClientIp(input.req),
    userAgent: cleanUserAgent(input.req),
    createdAt: now,
  };

  if (input.user?.id) {
    const matchedUser = db.users.find((u) => u.id === input.user!.id);
    if (matchedUser) {
      matchedUser.lastActiveAt = now;
    }
  }

  db.activityLogs.unshift(entry);
  if (db.activityLogs.length > MAX_ACTIVITY_LOGS) {
    db.activityLogs.length = MAX_ACTIVITY_LOGS;
  }
  return entry;
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
    now.getUTCDate(),
  ).padStart(2, '0')}`;
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JW-RCP-${datePart}-${randomPart}`;
}

export function createReceiptForPayment(
  db: StudioDatabase,
  user: UserAccount,
  appointment: Appointment,
  payment: PaymentRecord,
): TransactionReceipt {
  const now = new Date().toISOString();
  const receipt: TransactionReceipt = {
    id: secureId('rcp'),
    receiptNumber: generateReceiptNumber(),
    paymentId: payment.id,
    appointmentId: appointment.id,
    userId: user.id,
    userName: user.name,
    username: ensureUsernameOnUser(db, user),
    userEmail: user.email || undefined,
    userPhone: user.phone || undefined,
    serviceName: appointment.serviceName,
    stylistName: appointment.stylistName,
    appointmentDate: appointment.date,
    appointmentTime: appointment.time,
    paymentType: payment.type,
    method: payment.method,
    amount: payment.amount,
    totalAppointmentAmount: appointment.totalAmount,
    totalPaidToDate: appointment.amountPaidConfirmed,
    remainingBalance: Math.max(0, appointment.totalAmount - appointment.amountPaidConfirmed),
    currency: 'NGN',
    reference: payment.reference,
    transferSenderName: payment.transferSenderName,
    receiptImage: payment.receiptImage,
    cardBrand: payment.cardBrand,
    cardLast4: payment.cardLast4,
    status: 'pending_verification',
    issuedAt: now,
    updatedAt: now,
  };

  db.receipts.unshift(receipt);
  return receipt;
}

export function syncReceiptOnPaymentDecision(
  db: StudioDatabase,
  payment: PaymentRecord,
  appointment: Appointment | undefined,
  adminUser: Pick<UserAccount, 'id' | 'name'> | undefined,
): TransactionReceipt | undefined {
  const receipt = db.receipts.find((r) => r.paymentId === payment.id);
  if (!receipt) return undefined;
  const now = new Date().toISOString();
  receipt.status = payment.status === 'confirmed' ? 'confirmed' : 'rejected';
  receipt.adminNote = payment.adminNote;
  receipt.confirmedAt = payment.confirmedAt || now;
  receipt.confirmedByUserId = adminUser?.id;
  receipt.confirmedByName = adminUser?.name;
  receipt.updatedAt = now;
  if (appointment) {
    receipt.totalPaidToDate = appointment.amountPaidConfirmed;
    receipt.remainingBalance = Math.max(0, appointment.totalAmount - appointment.amountPaidConfirmed);
  }
  return receipt;
}

export function buildUserDirectory(db: StudioDatabase): UserDirectoryRecord[] {
  return db.users.map((user) => {
    const userAppointments = db.appointments.filter((a) => a.userId === user.id);
    const confirmedSpent = db.payments
      .filter((p) => p.userId === user.id && p.status === 'confirmed')
      .reduce((sum, p) => sum + p.amount, 0);
    const receiptCount = db.receipts.filter((r) => r.userId === user.id).length;
    const activityCount = db.activityLogs.filter((l) => l.userId === user.id).length;

    return {
      id: user.id,
      username: ensureUsernameOnUser(db, user),
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      authMethod: user.authMethod,
      referralCode: user.referralCode,
      referredByCode: user.referredByCode,
      emailVerified: Boolean(user.emailVerified),
      joinedAt: user.joinedAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      lastActiveAt: user.lastActiveAt,
      loginCount: user.loginCount ?? 0,
      appointmentCount: userAppointments.length,
      confirmedSpent,
      receiptCount,
      activityCount,
    };
  });
}

export function buildSanitizedDatabaseExport(db: StudioDatabase) {
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: '1.0',
    counts: {
      users: db.users.length,
      appointments: db.appointments.length,
      payments: db.payments.length,
      receipts: db.receipts.length,
      refunds: db.refunds.length,
      reviews: db.reviews.length,
      referrals: db.referrals.length,
      inquiries: db.inquiries.length,
      activityLogs: db.activityLogs.length,
      services: db.services.length,
      catalog: db.catalog.length,
      stylists: db.stylists.length,
    },
    users: db.users.map(sanitizeUserForClient),
    userDirectory: buildUserDirectory(db),
    services: db.services,
    catalog: db.catalog,
    stylists: db.stylists,
    appointments: db.appointments,
    payments: db.payments,
    receipts: db.receipts,
    refunds: db.refunds,
    reviews: db.reviews,
    referrals: db.referrals,
    inquiries: db.inquiries,
    activityLogs: db.activityLogs,
  };
}
