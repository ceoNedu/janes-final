import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { PHOTOS } from './src/data/seedData.ts';
import {
  getConfiguredAdminEmail,
  getDb,
  hasEnvAdminPassword,
  saveDb,
} from './src/server/db.ts';
import { checkSupabaseStatus, syncUserEventToSupabase } from './src/server/supabase.ts';
import {
  createEmailVerificationCode,
  createEmailVerificationToken,
  hashVerificationToken,
  sendWelcomeVerificationEmail,
} from './src/server/email.ts';
import {
  checkLoginLockout,
  clearFailedLogins,
  createRateLimiter,
  getClientKey,
  recordFailedLogin,
} from './src/server/rateLimit.ts';
import {
  canAccessOwnedRecord,
  extractBearerToken,
  requireAdmin,
  requireAuth,
  sanitizeUserForClient,
  scopeRowsForSession,
} from './src/server/rls.ts';
import type { AuthenticatedRequest } from './src/server/rls.ts';
import {
  computeBalance40,
  computeDeposit60,
  computeRefundBreakdown,
  createSessionToken,
  generateOtpCode,
  hashPassword,
  isSafeImageUrl,
  isValidEmail,
  isValidId,
  isValidPhone,
  normalizePhone,
  revokeSessionToken,
  sanitizeText,
  secureId,
  secureReferralCode,
  verifyPassword,
  verifySessionToken,
} from './src/server/security.ts';
import {
  buildSanitizedDatabaseExport,
  buildUserDirectory,
  computeFieldChanges,
  createReceiptForPayment,
  ensureUsernameOnUser,
  generateUniqueUsername,
  isValidUsername,
  normalizeUsername,
  recordActivity,
  syncReceiptOnPaymentDecision,
} from './src/server/storage.ts';
import type {
  Appointment,
  CatalogCategory,
  CatalogProduct,
  Inquiry,
  PageId,
  PaymentMethod,
  PaymentRecord,
  PaymentType,
  RefundRequest,
  ServiceCategory,
  ServiceItem,
  ServiceReview,
  Stylist,
  UserAccount,
} from './src/types.ts';

const ALLOWED_PAGE_IDS = new Set<PageId>([
  'home',
  'services',
  'catalog',
  'book',
  'appointments',
  'payments',
  'account',
  'contact',
  'admin',
]);

dotenv.config({ path: '.env.local' });
dotenv.config();

function readCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

const cliPort = Number(readCliArg('port'));
const PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3000;
const HOST = readCliArg('host') || process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  'Wigs & Frontals',
  'Braids',
  'Styling',
  'Hair Care',
  'Haircuts',
];

const CATALOG_CATEGORIES: readonly CatalogCategory[] = [
  'Wigs',
  'Hair Bundles',
  'Attachments',
  'Hair Care Products',
];

function normalizeAppointmentTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toUpperCase();
  const match12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(trimmed);
  if (match12) {
    const h = Number(match12[1]);
    const m = Number(match12[2]);
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${match12[3]}`;
    }
    return null;
  }
  const match24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (match24) {
    const h24 = Number(match24[1]);
    const m = Number(match24[2]);
    if (h24 >= 0 && h24 <= 23 && m >= 0 && m <= 59) {
      const suffix = h24 >= 12 ? 'PM' : 'AM';
      const h12 = h24 % 12 || 12;
      return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
    }
  }
  return null;
}

function resolveAppBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const proto = forwardedProto === 'https' ? 'https' : req.protocol || (process.env.VERCEL ? 'https' : 'http');
  const host = forwardedHost || req.get('host') || process.env.VERCEL_URL || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

// Server-side OTP challenge registry with 5-minute TTL and max 5 attempts.
interface OtpChallenge {
  phoneDigits: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  name?: string;
  username?: string;
  referralCodeUsed?: string;
}
const otpChallenges = new Map<string, OtpChallenge>();

function isValidDateIso(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function linkReferralIfValid(
  db: ReturnType<typeof getDb>,
  newUser: UserAccount,
  refCodeRaw?: string,
): void {
  const refCode = sanitizeText(refCodeRaw, 32).toUpperCase();
  if (!refCode) return;
  const referrer = db.users.find(
    (u) => u.referralCode.toUpperCase() === refCode && u.id !== newUser.id,
  );
  if (!referrer) return;
  if (db.referrals.some((r) => r.referredUserId === newUser.id)) return;
  db.referrals.unshift({
    id: secureId('ref'),
    referrerUserId: referrer.id,
    referrerCode: referrer.referralCode,
    referredUserId: newUser.id,
    referredName: newUser.name,
    status: 'registered',
    createdAt: new Date().toISOString(),
  });
}

function buildScopedSnapshot(session: { uid: string; role: 'user' | 'admin' }) {
  const db = getDb();
  const authPayload = { uid: session.uid, role: session.role, iat: 0, exp: 0, jti: '' };
  const visibleUsers = scopeRowsForSession('users', db.users, authPayload).map((u) => {
    ensureUsernameOnUser(db, u);
    return sanitizeUserForClient(u);
  });

  return {
    users: visibleUsers,
    services: db.services,
    catalog: db.catalog,
    stylists: db.stylists,
    reviews: db.reviews,
    appointments: scopeRowsForSession('appointments', db.appointments, authPayload),
    payments: scopeRowsForSession('payments', db.payments, authPayload),
    receipts: scopeRowsForSession('receipts', db.receipts, authPayload),
    refunds: scopeRowsForSession('refunds', db.refunds, authPayload),
    referrals: scopeRowsForSession('referrals', db.referrals, authPayload),
    inquiries: scopeRowsForSession('inquiries', db.inquiries, authPayload),
    activityLogs: scopeRowsForSession('activityLogs', db.activityLogs, authPayload).slice(
      0,
      session.role === 'admin' ? 400 : 100,
    ),
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (frame-ancestors allows AI Studio iframe preview).
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors *; " +
        "img-src 'self' https: data:; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src 'self' https://fonts.gstatic.com data:; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
        "connect-src 'self' https: ws: wss:;",
    );
    next();
  });

  // Strict JSON body limit (allows compressed JPEG/WebP receipts while blocking floods).
  app.use(express.json({ limit: '1.5mb' }));

  // Handle malformed JSON safely.
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  // Tiered sliding-window rate limiters
  const apiGeneralLimiter = createRateLimiter({
    name: 'api_general',
    windowMs: 60_000,
    maxRequests: 120,
    message: 'Too many API requests. Please slow down briefly.',
  });
  const authLimiter = createRateLimiter({
    name: 'auth',
    windowMs: 5 * 60_000,
    maxRequests: 12,
    message: 'Too many authentication attempts. Please wait a few minutes.',
  });
  const otpLimiter = createRateLimiter({
    name: 'otp',
    windowMs: 10 * 60_000,
    maxRequests: 5,
    keyFn: (req) => {
      const phone = normalizePhone(String(req.body?.phone ?? ''));
      return `${getClientKey(req)}:${phone || 'none'}`;
    },
    message: 'OTP request limit reached. Please wait before requesting a new code.',
  });
  const financialLimiter = createRateLimiter({
    name: 'financial',
    windowMs: 15 * 60_000,
    maxRequests: 15,
    message: 'Too many payment or refund submissions. Please wait before trying again.',
  });
  const inquiryLimiter = createRateLimiter({
    name: 'inquiry',
    windowMs: 15 * 60_000,
    maxRequests: 10,
    message: 'Too many submissions. Please wait a few minutes before sending another.',
  });
  const emailVerifyLimiter = createRateLimiter({
    name: 'email_verify',
    windowMs: 10 * 60_000,
    maxRequests: 5,
    message: 'Verification email limit reached. Please wait a few minutes before resending.',
  });
  const activityLimiter = createRateLimiter({
    name: 'activity',
    windowMs: 60_000,
    maxRequests: 40,
    message: 'Activity logging limit reached.',
  });

  app.use('/api', apiGeneralLimiter);

  // --- Public Auth Status (Zero PII) ---
  app.get('/api/auth/admin-status', (_req, res) => {
    const db = getDb();
    const envOverride = hasEnvAdminPassword();
    const hasAdminUser = db.users.some((u) => u.role === 'admin');
    res.json({
      configured: envOverride || db.adminClaimed || hasAdminUser,
      envOverride,
    });
  });

  // --- One-time first-run Admin Claim / Setup (locks permanently after claim or env override) ---
  app.post('/api/auth/admin-setup', authLimiter, (req, res) => {
    if (hasEnvAdminPassword()) {
      res.status(403).json({
        error: 'Admin password is already managed by server environment configuration.',
      });
      return;
    }
    const db = getDb();
    if (db.adminClaimed || db.users.some((u) => u.role === 'admin')) {
      res.status(403).json({
        error: 'Admin account has already been configured. Please sign in normally.',
      });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase() || getConfiguredAdminEmail();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = sanitizeText(req.body?.name, 80) || 'Studio Admin';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid admin email address.' });
      return;
    }
    if (password.length < 10) {
      res.status(400).json({ error: 'Admin password must be at least 10 characters long.' });
      return;
    }

    const now = new Date().toISOString();
    const adminUser: UserAccount = {
      id: secureId('adm'),
      username: generateUniqueUsername(db, name || 'studio_admin'),
      name,
      email,
      phone: '',
      passwordHash: hashPassword(password),
      role: 'admin',
      authMethod: 'email',
      referralCode: secureReferralCode('ADMIN'),
      joinedAt: now,
      updatedAt: now,
      lastLoginAt: now,
      lastActiveAt: now,
      loginCount: 1,
      avatarUrl: PHOTOS.stylistJane,
    };

    db.users.unshift(adminUser);
    db.adminClaimed = true;
    recordActivity(db, {
      req,
      user: adminUser,
      action: 'auth.admin_setup',
      entityType: 'user',
      entityId: adminUser.id,
      description: `Administrator account claimed for ${adminUser.email}`,
    });
    saveDb(db);

    const { token, expiresAt } = createSessionToken(adminUser.id, 'admin');
    res.status(201).json({
      token,
      expiresAt,
      user: sanitizeUserForClient(adminUser),
      snapshot: buildScopedSnapshot({ uid: adminUser.id, role: 'admin' }),
    });
  });

  // --- Register (strictly email-only, least-privilege 'user' role, verification required before access) ---
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 80);
    const requestedUsername = normalizeUsername(req.body?.username);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 32).toUpperCase();

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (requestedUsername && !isValidUsername(requestedUsername)) {
      res.status(400).json({
        error: 'Username must be 3–30 characters using only letters, numbers, or underscores.',
      });
      return;
    }
    if (
      requestedUsername &&
      db.users.some((u) => (u.username || '').toLowerCase() === requestedUsername)
    ) {
      res.status(409).json({
        error: 'That username is already taken. Please choose another one.',
      });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const duplicate = db.users.find((u) => u.email.toLowerCase() === email);
    if (duplicate) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in.',
      });
      return;
    }

    const username = requestedUsername || generateUniqueUsername(db, name || email.split('@')[0]);
    const now = new Date().toISOString();
    const verification = createEmailVerificationToken();
    const emailCode = createEmailVerificationCode();
    const newUser: UserAccount = {
      id: secureId('usr'),
      username,
      name,
      email,
      phone: '',
      passwordHash: hashPassword(password),
      role: 'user',
      authMethod: 'email',
      referralCode: secureReferralCode(name),
      referredByCode: referralCodeUsed || undefined,
      joinedAt: now,
      updatedAt: now,
      loginCount: 0,
      emailVerified: false,
      emailVerificationTokenHash: verification.tokenHash,
      emailVerificationExpiresAt: verification.expiresAt,
      emailVerificationCodeHash: hashPassword(emailCode.code),
      emailVerificationCodeExpiresAt: emailCode.expiresAt,
      emailVerificationCodeAttempts: 0,
    };

    db.users.unshift(newUser);
    linkReferralIfValid(db, newUser, referralCodeUsed);
    recordActivity(db, {
      req,
      user: newUser,
      action: 'auth.register',
      entityType: 'user',
      entityId: newUser.id,
      description: `New user registered (@${newUser.username}) via email — awaiting verification`,
      changes: [
        { field: 'username', before: null, after: newUser.username },
        { field: 'name', before: null, after: newUser.name },
        { field: 'email', before: null, after: newUser.email },
        { field: 'emailVerified', before: null, after: false },
      ],
    });
    saveDb(db);

    const verifyUrl = `${resolveAppBaseUrl(req)}/?verify_email=${encodeURIComponent(verification.rawToken)}`;
    const emailVerification = await sendWelcomeVerificationEmail({
      to: newUser.email,
      name: newUser.name,
      verifyUrl,
      verificationCode: emailCode.code,
      isProd: IS_PROD,
    });

    await syncUserEventToSupabase({
      user: newUser,
      action: 'auth.register',
      description: `New user signed up: ${newUser.name} (@${newUser.username}, ${newUser.email}) via email — awaiting verification`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        emailDeliveryStatus: emailVerification.mode,
      },
    });

    // Do NOT issue a session token or app data until the user verifies their email link.
    res.status(201).json({
      requiresVerification: true,
      pendingEmail: newUser.email,
      pendingName: newUser.name,
      emailVerification,
    });
  });

  // --- Email Verification Confirm & Resend ---
  app.post('/api/auth/verify-email', authLimiter, async (req, res) => {
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
      res.status(400).json({ error: 'Invalid verification link token.' });
      return;
    }
    const tokenHash = hashVerificationToken(rawToken);
    const db = getDb();
    const user = db.users.find((u) => u.emailVerificationTokenHash === tokenHash);
    if (!user) {
      res.status(400).json({ error: 'This verification link is invalid or has already been used.' });
      return;
    }
    if (!user.emailVerificationExpiresAt || Date.now() > user.emailVerificationExpiresAt) {
      user.emailVerificationTokenHash = undefined;
      user.emailVerificationExpiresAt = undefined;
      saveDb(db);
      res.status(400).json({ error: 'This verification link has expired. Please request a new one.' });
      return;
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.emailVerificationCodeHash = undefined;
    user.emailVerificationCodeExpiresAt = undefined;
    user.emailVerificationCodeAttempts = undefined;
    const now = new Date().toISOString();
    user.updatedAt = now;
    user.lastLoginAt = now;
    user.lastActiveAt = now;
    user.loginCount = (user.loginCount ?? 0) + 1;
    recordActivity(db, {
      req,
      user,
      action: 'auth.email_verified',
      entityType: 'user',
      entityId: user.id,
      description: `Email verified for @${ensureUsernameOnUser(db, user)}`,
      changes: [{ field: 'emailVerified', before: false, after: true }],
    });
    saveDb(db);

    await syncUserEventToSupabase({
      user,
      action: 'auth.email_verified',
      description: `Email verified: ${user.name} (@${user.username}, ${user.email})`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      verified: true,
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  app.post('/api/auth/verify-email-code', authLimiter, async (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const code = sanitizeText(req.body?.code, 12).replace(/\s+/g, '');
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Please enter the 6-digit verification code from your email.' });
      return;
    }

    const lockKey = `verify-email:${getClientKey(req)}:${email}`;
    const lock = checkLoginLockout(lockKey);
    if (lock.locked) {
      res.setHeader('Retry-After', String(lock.retryAfterSec));
      res.status(429).json({
        error: `Too many failed verification attempts. Please wait ${lock.retryAfterSec}s before trying again.`,
      });
      return;
    }

    const db = getDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === email && u.role === 'user' && u.authMethod === 'email',
    );
    if (!user || user.emailVerified || !user.emailVerificationCodeHash) {
      recordFailedLogin(lockKey);
      res.status(400).json({
        error: 'This verification code is invalid or has already been used. Click Resend for a new code.',
      });
      return;
    }
    if (!user.emailVerificationCodeExpiresAt || Date.now() > user.emailVerificationCodeExpiresAt) {
      user.emailVerificationCodeHash = undefined;
      user.emailVerificationCodeExpiresAt = undefined;
      user.emailVerificationCodeAttempts = undefined;
      saveDb(db);
      res.status(400).json({ error: 'This verification code has expired. Please request a new one.' });
      return;
    }
    if ((user.emailVerificationCodeAttempts ?? 0) >= 5) {
      user.emailVerificationCodeHash = undefined;
      user.emailVerificationCodeExpiresAt = undefined;
      user.emailVerificationCodeAttempts = undefined;
      saveDb(db);
      res.status(429).json({
        error: 'Too many incorrect codes. Please click Resend to get a new verification code.',
      });
      return;
    }
    if (!verifyPassword(code, user.emailVerificationCodeHash)) {
      const nextAttempts = (user.emailVerificationCodeAttempts ?? 0) + 1;
      user.emailVerificationCodeAttempts = nextAttempts;
      recordFailedLogin(lockKey);
      if (nextAttempts >= 5) {
        user.emailVerificationCodeHash = undefined;
        user.emailVerificationCodeExpiresAt = undefined;
        user.emailVerificationCodeAttempts = undefined;
        saveDb(db);
        res.status(429).json({
          error: 'Too many incorrect codes. Please click Resend to get a new verification code.',
        });
        return;
      }
      saveDb(db);
      res.status(401).json({
        error: `Incorrect verification code. ${5 - nextAttempts} attempt(s) left before you need a new code.`,
      });
      return;
    }

    clearFailedLogins(lockKey);
    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.emailVerificationCodeHash = undefined;
    user.emailVerificationCodeExpiresAt = undefined;
    user.emailVerificationCodeAttempts = undefined;
    const now = new Date().toISOString();
    user.updatedAt = now;
    user.lastLoginAt = now;
    user.lastActiveAt = now;
    user.loginCount = (user.loginCount ?? 0) + 1;
    recordActivity(db, {
      req,
      user,
      action: 'auth.email_verified',
      entityType: 'user',
      entityId: user.id,
      description: `Email verified via 6-digit code for @${ensureUsernameOnUser(db, user)}`,
      changes: [{ field: 'emailVerified', before: false, after: true }],
    });
    saveDb(db);

    await syncUserEventToSupabase({
      user,
      action: 'auth.email_verified',
      description: `Email verified via code: ${user.name} (@${user.username}, ${user.email})`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      verified: true,
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  app.post('/api/auth/resend-verification', emailVerifyLimiter, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const bearer = extractBearerToken(req);
    let user: UserAccount | undefined;

    if (bearer) {
      const payload = verifySessionToken(bearer);
      if (payload) {
        user = db.users.find((u) => u.id === payload.uid);
      }
    }

    if (!user) {
      const requestedEmail = sanitizeText(req.body?.email, 160).toLowerCase();
      if (!isValidEmail(requestedEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      user = db.users.find(
        (u) => u.email.toLowerCase() === requestedEmail && u.role === 'user' && u.authMethod === 'email',
      );
      // Generic response prevents confirming whether arbitrary emails exist in the database.
      if (!user || user.emailVerified) {
        res.json({
          sent: true,
          message: 'If an unverified account matches that email, a confirmation link has been sent.',
        });
        return;
      }
    }

    if (!user.email) {
      res.status(400).json({ error: 'No email address is linked to this account.' });
      return;
    }
    if (user.emailVerified) {
      res.json({ verified: true, alreadyVerified: true });
      return;
    }

    const verification = createEmailVerificationToken();
    const emailCode = createEmailVerificationCode();
    user.emailVerificationTokenHash = verification.tokenHash;
    user.emailVerificationExpiresAt = verification.expiresAt;
    user.emailVerificationCodeHash = hashPassword(emailCode.code);
    user.emailVerificationCodeExpiresAt = emailCode.expiresAt;
    user.emailVerificationCodeAttempts = 0;
    saveDb(db);

    const verifyUrl = `${resolveAppBaseUrl(req)}/?verify_email=${encodeURIComponent(verification.rawToken)}`;
    const emailVerification = await sendWelcomeVerificationEmail({
      to: user.email,
      name: user.name,
      verifyUrl,
      verificationCode: emailCode.code,
      isProd: IS_PROD,
    });

    res.json({
      sent: true,
      message: 'If an unverified account matches that email, a verification code and link have been sent.',
      emailVerification,
    });
  });

  // --- User Login (blocks unverified email accounts) ---
  app.post('/api/auth/login', authLimiter, async (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const lockKey = `user:${getClientKey(req)}:${email}`;
    const lock = checkLoginLockout(lockKey);
    if (lock.locked) {
      res.setHeader('Retry-After', String(lock.retryAfterSec));
      res.status(429).json({
        error: `Account temporarily locked after repeated failed attempts. Retry in ${lock.retryAfterSec}s.`,
      });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.role === 'admin' || !verifyPassword(password, user.passwordHash)) {
      recordFailedLogin(lockKey);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.authMethod === 'email' && user.emailVerified === false) {
      clearFailedLogins(lockKey);
      res.status(403).json({
        error: 'Please verify your email address before signing in. Enter the 6-digit code from your email or request a new one.',
        requiresVerification: true,
        pendingEmail: user.email,
        pendingName: user.name,
      });
      return;
    }

    clearFailedLogins(lockKey);
    ensureUsernameOnUser(db, user);
    const now = new Date().toISOString();
    user.lastLoginAt = now;
    user.lastActiveAt = now;
    user.loginCount = (user.loginCount ?? 0) + 1;
    recordActivity(db, {
      req,
      user,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      description: `Signed in via email (@${user.username})`,
    });
    saveDb(db);

    await syncUserEventToSupabase({
      user,
      action: 'auth.login',
      description: `User signed in: ${user.name} (@${user.username}) via email`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  // --- Admin Login (env override always wins over claimed fallback) ---
  app.post('/api/auth/admin-login', authLimiter, (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const lockKey = `admin:${getClientKey(req)}:${email}`;
    const lock = checkLoginLockout(lockKey);
    if (lock.locked) {
      res.setHeader('Retry-After', String(lock.retryAfterSec));
      res.status(429).json({
        error: `Admin login temporarily locked. Retry in ${lock.retryAfterSec}s.`,
      });
      return;
    }

    const db = getDb();
    const configuredEmail = getConfiguredAdminEmail();

    if (hasEnvAdminPassword()) {
      const envPassword = process.env.ADMIN_PASSWORD || '';
      if (
        !constantTimeStringMatch(email, configuredEmail) ||
        !constantTimeStringMatch(password, envPassword)
      ) {
        recordFailedLogin(lockKey);
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }

      let adminUser = db.users.find((u) => u.role === 'admin' && u.email === configuredEmail);
      if (!adminUser) {
        const now = new Date().toISOString();
        adminUser = {
          id: secureId('adm'),
          username: generateUniqueUsername(db, 'studio_admin'),
          name: 'Studio Admin',
          email: configuredEmail,
          phone: '',
          passwordHash: hashPassword(envPassword),
          role: 'admin',
          authMethod: 'email',
          referralCode: secureReferralCode('ADMIN'),
          joinedAt: now,
          updatedAt: now,
          lastLoginAt: now,
          lastActiveAt: now,
          loginCount: 1,
          avatarUrl: PHOTOS.stylistJane,
        };
        db.users.unshift(adminUser);
        db.adminClaimed = true;
      } else {
        ensureUsernameOnUser(db, adminUser);
        const now = new Date().toISOString();
        adminUser.lastLoginAt = now;
        adminUser.lastActiveAt = now;
        adminUser.loginCount = (adminUser.loginCount ?? 0) + 1;
      }

      clearFailedLogins(lockKey);
      recordActivity(db, {
        req,
        user: adminUser,
        action: 'auth.admin_login',
        entityType: 'user',
        entityId: adminUser.id,
        description: `Admin signed in (@${adminUser.username})`,
      });
      saveDb(db);

      const { token, expiresAt } = createSessionToken(adminUser.id, 'admin');
      res.json({
        token,
        expiresAt,
        user: sanitizeUserForClient(adminUser),
        snapshot: buildScopedSnapshot({ uid: adminUser.id, role: 'admin' }),
      });
      return;
    }

    const admin = db.users.find(
      (u) => u.role === 'admin' && u.email.toLowerCase() === email,
    );
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      recordFailedLogin(lockKey);
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    clearFailedLogins(lockKey);
    ensureUsernameOnUser(db, admin);
    const now = new Date().toISOString();
    admin.lastLoginAt = now;
    admin.lastActiveAt = now;
    admin.loginCount = (admin.loginCount ?? 0) + 1;
    recordActivity(db, {
      req,
      user: admin,
      action: 'auth.admin_login',
      entityType: 'user',
      entityId: admin.id,
      description: `Admin signed in (@${admin.username})`,
    });
    saveDb(db);

    const { token, expiresAt } = createSessionToken(admin.id, 'admin');
    res.json({
      token,
      expiresAt,
      user: sanitizeUserForClient(admin),
      snapshot: buildScopedSnapshot({ uid: admin.id, role: 'admin' }),
    });
  });

  // --- Phone OTP Send & Verify (CSPRNG challenge, 5-min TTL, single-use) ---
  app.post('/api/auth/otp/send', otpLimiter, (req, res) => {
    const phone = sanitizeText(req.body?.phone, 24);
    const name = sanitizeText(req.body?.name, 80);
    const username = normalizeUsername(req.body?.username);
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 32).toUpperCase();
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const digits = normalizePhone(phone);
    const nowMs = Date.now();
    for (const [k, entry] of otpChallenges.entries()) {
      if (nowMs > entry.expiresAt) otpChallenges.delete(k);
    }
    if (otpChallenges.size >= 5000) {
      const oldestKey = otpChallenges.keys().next().value;
      if (oldestKey) otpChallenges.delete(oldestKey);
    }
    const code = generateOtpCode();
    otpChallenges.set(digits, {
      phoneDigits: digits,
      codeHash: hashPassword(code),
      expiresAt: nowMs + 5 * 60_000,
      attempts: 0,
      name: name || undefined,
      username: username || undefined,
      referralCodeUsed: referralCodeUsed || undefined,
    });

    const smsConfigured = Boolean(process.env.SMS_API_KEY);
    res.json({
      sent: true,
      expiresInSeconds: 300,
      // Preview OTP is surfaced only when live SMS gateway is not configured in preview mode.
      ...(!smsConfigured && !IS_PROD ? { previewOtp: code } : {}),
    });
  });

  app.post('/api/auth/otp/verify', authLimiter, async (req, res) => {
    const phone = sanitizeText(req.body?.phone, 24);
    const code = sanitizeText(req.body?.code, 6);
    const digits = normalizePhone(phone);
    const challenge = otpChallenges.get(digits);

    if (!challenge || Date.now() > challenge.expiresAt) {
      otpChallenges.delete(digits);
      res.status(400).json({ error: 'Verification code expired or not found. Request a new code.' });
      return;
    }
    if (challenge.attempts >= 5) {
      otpChallenges.delete(digits);
      res.status(429).json({ error: 'Too many invalid code attempts. Request a new code.' });
      return;
    }

    challenge.attempts += 1;
    if (!verifyPassword(code, challenge.codeHash)) {
      res.status(401).json({ error: 'Incorrect verification code.' });
      return;
    }

    otpChallenges.delete(digits);

    const db = getDb();
    let user = db.users.find((u) => normalizePhone(u.phone) === digits);
    if (user && user.role === 'admin') {
      res.status(403).json({ error: 'Admin accounts must sign in using the Admin Login tab.' });
      return;
    }
    if (!user) {
      const cleanName = challenge.name || `Client ${digits.slice(-4)}`;
      const now = new Date().toISOString();
      const chosenUsername =
        challenge.username &&
        isValidUsername(challenge.username) &&
        !db.users.some((u) => (u.username || '').toLowerCase() === challenge.username)
          ? challenge.username
          : generateUniqueUsername(db, cleanName);
      user = {
        id: secureId('usr'),
        username: chosenUsername,
        name: cleanName,
        email: '',
        phone,
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'user',
        authMethod: 'phone',
        referralCode: secureReferralCode(cleanName),
        referredByCode: challenge.referralCodeUsed,
        joinedAt: now,
        updatedAt: now,
        lastLoginAt: now,
        lastActiveAt: now,
        loginCount: 1,
      };
      db.users.unshift(user);
      linkReferralIfValid(db, user, challenge.referralCodeUsed);
      recordActivity(db, {
        req,
        user,
        action: 'auth.otp_register',
        entityType: 'user',
        entityId: user.id,
        description: `New user registered via phone OTP (@${user.username}, ${user.phone})`,
        changes: [
          { field: 'username', before: null, after: user.username },
          { field: 'phone', before: null, after: user.phone },
        ],
      });
    } else {
      ensureUsernameOnUser(db, user);
      const now = new Date().toISOString();
      user.lastLoginAt = now;
      user.lastActiveAt = now;
      user.loginCount = (user.loginCount ?? 0) + 1;
      recordActivity(db, {
        req,
        user,
        action: 'auth.otp_login',
        entityType: 'user',
        entityId: user.id,
        description: `Signed in via phone OTP (@${user.username})`,
      });
    }
    const isNewOtpUser = (user.loginCount ?? 1) === 1;
    saveDb(db);

    await syncUserEventToSupabase({
      user,
      action: isNewOtpUser ? 'auth.otp_register' : 'auth.otp_login',
      description: isNewOtpUser
        ? `New user signed up via phone OTP: ${user.name} (@${user.username}, ${user.phone})`
        : `User signed in via phone OTP: ${user.name} (@${user.username})`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  // --- Google Quick Sign-In (least-privilege 'user' role only) ---
  app.post('/api/auth/google', authLimiter, async (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const name = sanitizeText(req.body?.name, 80);
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 32).toUpperCase();
    if (!isValidEmail(email) || name.length < 2) {
      res.status(400).json({ error: 'Please enter a valid Google name and email.' });
      return;
    }

    const db = getDb();
    let user = db.users.find((u) => u.email.toLowerCase() === email);
    if (user && user.role === 'admin') {
      res.status(403).json({ error: 'Please sign in with your email and password.' });
      return;
    }
    if (user && user.authMethod === 'email') {
      if (user.emailVerified === false) {
        res.status(403).json({
          error: 'Please verify your email address before signing in. Check your inbox for the confirmation link.',
          requiresVerification: true,
          pendingEmail: user.email,
          pendingName: user.name,
        });
        return;
      }
      res.status(403).json({
        error: 'This email is registered with a password. Please sign in using the Email tab.',
      });
      return;
    }
    if (user && user.authMethod === 'phone') {
      res.status(403).json({
        error: 'This account uses phone sign-in. Please continue using the Phone tab.',
      });
      return;
    }
    if (!user) {
      const now = new Date().toISOString();
      user = {
        id: secureId('usr'),
        username: generateUniqueUsername(db, name || email.split('@')[0]),
        name,
        email,
        phone: '',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'user',
        authMethod: 'google',
        referralCode: secureReferralCode(name),
        referredByCode: referralCodeUsed || undefined,
        joinedAt: now,
        updatedAt: now,
        lastLoginAt: now,
        lastActiveAt: now,
        loginCount: 1,
        emailVerified: true,
      };
      db.users.unshift(user);
      linkReferralIfValid(db, user, referralCodeUsed);
      recordActivity(db, {
        req,
        user,
        action: 'auth.google_register',
        entityType: 'user',
        entityId: user.id,
        description: `New user registered via Google (@${user.username})`,
      });
    } else {
      ensureUsernameOnUser(db, user);
      const now = new Date().toISOString();
      user.lastLoginAt = now;
      user.lastActiveAt = now;
      user.loginCount = (user.loginCount ?? 0) + 1;
      recordActivity(db, {
        req,
        user,
        action: 'auth.google_login',
        entityType: 'user',
        entityId: user.id,
        description: `Signed in via Google (@${user.username})`,
      });
    }
    const isNewGoogleUser = (user.loginCount ?? 1) === 1;
    saveDb(db);

    await syncUserEventToSupabase({
      user,
      action: isNewGoogleUser ? 'auth.google_register' : 'auth.google_login',
      description: isNewGoogleUser
        ? `New user signed up via Google: ${user.name} (@${user.username}, ${user.email})`
        : `User signed in via Google: ${user.name} (@${user.username})`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    revokeSessionToken(token);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'Session account no longer exists.' });
      return;
    }
    res.json({
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: user.role }),
    });
  });

  // --- RLS-Scoped Snapshot ---
  app.get('/api/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    res.json(buildScopedSnapshot({ uid: req.auth.uid, role: req.auth.role }));
  });

  // --- Profile Update (username, name, phone) with exact before/after change tracking ---
  app.patch('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const before = {
      name: user.name,
      username: ensureUsernameOnUser(db, user),
      phone: user.phone,
    };

    const nextName =
      req.body?.name !== undefined ? sanitizeText(req.body.name, 80) : user.name;
    const nextUsername =
      req.body?.username !== undefined
        ? normalizeUsername(req.body.username)
        : before.username;
    const nextPhone =
      req.body?.phone !== undefined ? sanitizeText(req.body.phone, 24) : user.phone;

    if (nextName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!isValidUsername(nextUsername)) {
      res.status(400).json({
        error: 'Username must be 3–30 characters using only letters, numbers, or underscores.',
      });
      return;
    }
    const usernameConflict = db.users.some(
      (u) => u.id !== user.id && (u.username || '').toLowerCase() === nextUsername,
    );
    if (usernameConflict) {
      res.status(409).json({ error: 'That username is already taken. Please try another.' });
      return;
    }
    if (nextPhone && !isValidPhone(nextPhone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    const phoneDigits = normalizePhone(nextPhone);
    if (
      phoneDigits.length >= 7 &&
      db.users.some((u) => u.id !== user.id && normalizePhone(u.phone) === phoneDigits)
    ) {
      res.status(409).json({ error: 'That phone number is already linked to another account.' });
      return;
    }

    user.name = nextName;
    user.username = nextUsername;
    user.phone = nextPhone;
    user.updatedAt = new Date().toISOString();

    const changes = computeFieldChanges(
      before,
      { name: user.name, username: user.username, phone: user.phone },
      ['name', 'username', 'phone'],
    );
    const activity = recordActivity(db, {
      req,
      user,
      action: 'profile.updated',
      entityType: 'user',
      entityId: user.id,
      description:
        changes.length > 0
          ? `Updated profile fields: ${changes.map((c) => c.field).join(', ')}`
          : 'Saved profile with no field changes',
      changes,
    });
    saveDb(db);

    res.json({
      user: sanitizeUserForClient(user),
      activity,
    });
  });

  // --- Safe Client Navigation Activity Log (allowlisted page.viewed only) ---
  app.post('/api/activity', requireAuth, activityLimiter, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    const pageId = req.body?.pageId as PageId;
    if (!ALLOWED_PAGE_IDS.has(pageId)) {
      res.status(400).json({ error: 'Unsupported page event.' });
      return;
    }
    const entry = recordActivity(db, {
      req,
      user,
      action: 'page.viewed',
      entityType: 'page',
      entityId: pageId,
      description: `Visited "${pageId}" section`,
      metadata: { page: pageId },
    });
    saveDb(db);
    res.status(201).json({ activity: entry });
  });

  // --- RLS-Scoped Activity & Transaction Receipts ---
  app.get('/api/activity', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const db = getDb();
    const authPayload = { uid: req.auth.uid, role: req.auth.role, iat: 0, exp: 0, jti: '' };
    const logs = scopeRowsForSession('activityLogs', db.activityLogs, authPayload);
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
    res.json({ activityLogs: logs.slice(0, limit) });
  });

  app.get('/api/receipts', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Unauthorized.' });
      return;
    }
    const db = getDb();
    const authPayload = { uid: req.auth.uid, role: req.auth.role, iat: 0, exp: 0, jti: '' };
    const receipts = scopeRowsForSession('receipts', db.receipts, authPayload);
    res.json({ receipts });
  });

  // --- Admin: Full User Directory & Sanitized Database Backup Export ---
  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ users: buildUserDirectory(db) });
  });

  app.get('/api/admin/database/export', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'database.exported',
      entityType: 'system',
      description: 'Exported sanitized JSON database backup',
    });
    saveDb(db);
    const exportPayload = buildSanitizedDatabaseExport(db);
    res.setHeader('Content-Disposition', 'attachment; filename="janes-world-database-backup.json"');
    res.json(exportPayload);
  });

  // --- User: Create Appointment (server recalculates price, 60% deposit & 40% balance) ---
  app.post('/api/appointments', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const serviceId = req.body?.serviceId;
    const stylistId = req.body?.stylistId;
    const date = req.body?.date;
    const time = normalizeAppointmentTime(req.body?.time);
    const tierIndex = typeof req.body?.tierIndex === 'number' ? Math.floor(req.body.tierIndex) : 0;
    const catalogAddOnId = req.body?.catalogAddOnId;
    const balanceDueDate = isValidDateIso(req.body?.balanceDueDate) ? req.body.balanceDueDate : date;
    const notes = sanitizeText(req.body?.notes, 500);

    if (!isValidId(serviceId) || !isValidId(stylistId) || !isValidDateIso(date) || !time) {
      res.status(400).json({ error: 'Invalid appointment date or time.' });
      return;
    }

    const service = db.services.find((s) => s.id === serviceId && s.active);
    const stylist = db.stylists.find((st) => st.id === stylistId && st.active);
    if (!service || !stylist) {
      res.status(404).json({ error: 'Selected service or stylist is unavailable.' });
      return;
    }

    const conflict = db.appointments.some(
      (a) => a.stylistId === stylist.id && a.date === date && a.time === time && a.status !== 'cancelled',
    );
    if (conflict) {
      res.status(409).json({ error: 'That time slot was just booked. Please pick another slot.' });
      return;
    }

    let servicePrice = service.priceMin;
    let selectedTierLabel: string | undefined;
    if (service.tiers && service.tiers.length > 0) {
      const safeTier = service.tiers[tierIndex] ?? service.tiers[0];
      servicePrice = safeTier.price;
      selectedTierLabel = safeTier.label;
    }

    let addOn: CatalogProduct | undefined;
    if (catalogAddOnId && isValidId(catalogAddOnId)) {
      addOn = db.catalog.find((p) => p.id === catalogAddOnId && p.stock > 0);
    }
    const addOnPrice = addOn ? addOn.price : 0;
    const totalAmount = servicePrice + addOnPrice;
    const depositAmount = computeDeposit60(totalAmount);
    const balanceAmount = computeBalance40(totalAmount);
    const now = new Date().toISOString();

    const appointment: Appointment = {
      id: secureId('apt'),
      userId: user.id,
      userName: user.name,
      userPhone: user.phone || user.email,
      serviceId: service.id,
      serviceName: service.name,
      serviceCategory: service.category,
      selectedTierLabel,
      servicePrice,
      catalogAddOnId: addOn?.id,
      catalogAddOnName: addOn?.name,
      catalogAddOnPrice: addOnPrice,
      stylistId: stylist.id,
      stylistName: stylist.name,
      date,
      time,
      totalAmount,
      depositAmount,
      balanceAmount,
      amountPaidConfirmed: 0,
      balanceDueDate,
      notes: notes || undefined,
      status: 'pending',
      paymentStatus: 'unpaid',
      createdAt: now,
      updatedAt: now,
    };

    db.appointments.unshift(appointment);
    db.referrals = db.referrals.map((r) =>
      r.referredUserId === user.id ? { ...r, status: 'booked' } : r,
    );
    recordActivity(db, {
      req,
      user,
      action: 'appointment.created',
      entityType: 'appointment',
      entityId: appointment.id,
      description: `Booked ${appointment.serviceName} with ${appointment.stylistName} on ${appointment.date} at ${appointment.time}`,
      changes: [
        { field: 'service', before: null, after: appointment.serviceName },
        { field: 'date', before: null, after: appointment.date },
        { field: 'time', before: null, after: appointment.time },
        { field: 'totalAmount', before: null, after: appointment.totalAmount },
      ],
    });
    saveDb(db);
    res.status(201).json({ appointment });
  });

  app.patch('/api/appointments/:id/reschedule', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const id = req.params.id;
    const apt = db.appointments.find((a) => a.id === id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (!canAccessOwnedRecord(req.auth!, apt.userId)) {
      res.status(403).json({ error: 'You cannot reschedule another user’s appointment.' });
      return;
    }
    if (apt.status === 'cancelled' || apt.status === 'completed') {
      res.status(400).json({ error: 'Cancelled or completed appointments cannot be rescheduled.' });
      return;
    }
    const newDate = req.body?.newDate;
    const newTime = normalizeAppointmentTime(req.body?.newTime);
    if (!isValidDateIso(newDate) || !newTime) {
      res.status(400).json({ error: 'Please select a valid date and time.' });
      return;
    }
    const prevDate = apt.date;
    const prevTime = apt.time;
    const prevStatus = apt.status;
    apt.requestedDate = newDate;
    apt.requestedTime = newTime;
    apt.status = 'reschedule_requested';
    apt.updatedAt = new Date().toISOString();
    const actor = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: actor,
      action: 'appointment.reschedule_requested',
      entityType: 'appointment',
      entityId: apt.id,
      description: `Requested reschedule for ${apt.serviceName} to ${newDate} at ${newTime}`,
      changes: [
        { field: 'date', before: prevDate, after: newDate },
        { field: 'time', before: prevTime, after: newTime },
        { field: 'status', before: prevStatus, after: apt.status },
      ],
    });
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/appointments/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const apt = db.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (!canAccessOwnedRecord(req.auth!, apt.userId)) {
      res.status(403).json({ error: 'You cannot cancel another user’s appointment.' });
      return;
    }
    if (apt.status === 'cancelled' || apt.status === 'completed') {
      res.status(400).json({ error: 'This appointment is already closed.' });
      return;
    }
    const prevStatus = apt.status;
    apt.status = 'cancelled';
    apt.updatedAt = new Date().toISOString();
    const actor = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: actor,
      action: 'appointment.cancelled',
      entityType: 'appointment',
      entityId: apt.id,
      description: `Cancelled appointment for ${apt.serviceName}`,
      changes: [{ field: 'status', before: prevStatus, after: 'cancelled' }],
    });
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/appointments/:id/schedule-balance', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const apt = db.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (!canAccessOwnedRecord(req.auth!, apt.userId)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const dueDate = req.body?.dueDate;
    if (!isValidDateIso(dueDate)) {
      res.status(400).json({ error: 'Invalid balance payment date.' });
      return;
    }
    const prevDueDate = apt.balanceDueDate ?? null;
    apt.balanceDueDate = dueDate;
    apt.updatedAt = new Date().toISOString();
    const actor = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: actor,
      action: 'appointment.balance_scheduled',
      entityType: 'appointment',
      entityId: apt.id,
      description: `Updated balance due date for ${apt.serviceName} to ${dueDate}`,
      changes: [{ field: 'balanceDueDate', before: prevDueDate, after: dueDate }],
    });
    saveDb(db);
    res.json({ appointment: apt });
  });

  // --- User: Submit Payment (server validates ownership & exact deposit/balance/full amount) ---
  app.post('/api/payments', requireAuth, financialLimiter, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const appointmentId = req.body?.appointmentId;
    const type = req.body?.type as PaymentType;
    const method = req.body?.method as PaymentMethod;
    const reference = sanitizeText(req.body?.reference, 64).toUpperCase();
    const transferSenderName = sanitizeText(req.body?.transferSenderName, 80);
    const receiptImage = req.body?.receiptImage;
    const cardBrand = sanitizeText(req.body?.cardBrand, 24);
    const cardLast4 = sanitizeText(req.body?.cardLast4, 4).replace(/\D/g, '');

    if (
      !isValidId(appointmentId) ||
      !['deposit_60', 'balance_40', 'full_100'].includes(type) ||
      !['bank_transfer', 'card_simulated'].includes(method) ||
      !reference
    ) {
      res.status(400).json({ error: 'Invalid payment details.' });
      return;
    }

    if (receiptImage !== undefined && receiptImage !== '' && !isSafeImageUrl(receiptImage)) {
      res.status(400).json({ error: 'Invalid receipt image format.' });
      return;
    }

    const apt = db.appointments.find((a) => a.id === appointmentId);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (!canAccessOwnedRecord(req.auth!, apt.userId)) {
      res.status(403).json({ error: 'You cannot submit payment for another user’s appointment.' });
      return;
    }

    const remaining = Math.max(0, apt.totalAmount - apt.amountPaidConfirmed);
    const authoritativeAmount =
      type === 'full_100'
        ? remaining
        : type === 'balance_40'
          ? Math.min(apt.balanceAmount, remaining)
          : Math.min(apt.depositAmount, remaining);

    if (authoritativeAmount <= 0) {
      res.status(400).json({ error: 'This appointment has no remaining balance due.' });
      return;
    }

    const payment: PaymentRecord = {
      id: secureId('pay'),
      appointmentId: apt.id,
      serviceName: apt.serviceName,
      userId: user.id,
      userName: user.name,
      type,
      method,
      amount: authoritativeAmount,
      reference,
      transferSenderName: transferSenderName || undefined,
      receiptImage: typeof receiptImage === 'string' && receiptImage ? receiptImage : undefined,
      cardBrand: method === 'card_simulated' ? cardBrand || 'Card' : undefined,
      cardLast4: method === 'card_simulated' ? cardLast4.slice(-4) : undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    db.payments.unshift(payment);
    if (apt.amountPaidConfirmed === 0) {
      apt.paymentStatus = 'deposit_pending';
      apt.updatedAt = new Date().toISOString();
    }
    const receipt = createReceiptForPayment(db, user, apt, payment);
    recordActivity(db, {
      req,
      user,
      action: 'payment.submitted',
      entityType: 'payment',
      entityId: payment.id,
      description: `Submitted ${payment.type.replace('_', ' ')} of ₦${payment.amount.toLocaleString()} for ${apt.serviceName} (Receipt ${receipt.receiptNumber})`,
      metadata: {
        receiptNumber: receipt.receiptNumber,
        reference: payment.reference,
        method: payment.method,
        amount: payment.amount,
      },
    });
    saveDb(db);
    res.status(201).json({ payment, receipt, appointment: apt });
  });

  // --- User: Request Refund (server computes exact 5% fee deduction) ---
  app.post('/api/refunds', requireAuth, financialLimiter, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }

    const appointmentId = req.body?.appointmentId;
    const reason = sanitizeText(req.body?.reason, 400);
    const bankName = sanitizeText(req.body?.bankName, 80);
    const accountNumber = sanitizeText(req.body?.accountNumber, 20).replace(/\D/g, '');
    const accountName = sanitizeText(req.body?.accountName, 80);

    if (!isValidId(appointmentId) || !reason || !bankName || accountNumber.length < 10 || !accountName) {
      res.status(400).json({ error: 'Please provide complete refund payout details.' });
      return;
    }

    const apt = db.appointments.find((a) => a.id === appointmentId);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (!canAccessOwnedRecord(req.auth!, apt.userId)) {
      res.status(403).json({ error: 'You cannot request a refund for another user’s booking.' });
      return;
    }
    if (apt.paymentStatus === 'refunded') {
      res.status(400).json({ error: 'This appointment has already been refunded.' });
      return;
    }
    const existingPending = db.refunds.some(
      (r) => r.appointmentId === apt.id && r.status === 'pending',
    );
    if (existingPending) {
      res.status(409).json({ error: 'A refund request for this appointment is already pending review.' });
      return;
    }

    const confirmedPaid = db.payments
      .filter((p) => p.appointmentId === apt.id && p.status === 'confirmed')
      .reduce((sum, p) => sum + p.amount, 0);
    const grossPaid =
      confirmedPaid > 0
        ? confirmedPaid
        : db.payments
            .filter((p) => p.appointmentId === apt.id && p.status !== 'rejected')
            .reduce((sum, p) => sum + p.amount, 0);

    if (grossPaid <= 0) {
      res.status(400).json({ error: 'No eligible payment found for refund.' });
      return;
    }

    const breakdown = computeRefundBreakdown(grossPaid);
    const refund: RefundRequest = {
      id: secureId('rfd'),
      appointmentId: apt.id,
      serviceName: apt.serviceName,
      userId: user.id,
      userName: user.name,
      grossPaid: breakdown.grossPaid,
      refundFeePercent: 5,
      refundFeeAmount: breakdown.refundFeeAmount,
      netRefundAmount: breakdown.netRefundAmount,
      reason,
      bankName,
      accountNumber,
      accountName,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    db.refunds.unshift(refund);
    apt.paymentStatus = 'refund_requested';
    apt.updatedAt = new Date().toISOString();
    recordActivity(db, {
      req,
      user,
      action: 'refund.requested',
      entityType: 'refund',
      entityId: refund.id,
      description: `Requested refund of ₦${refund.netRefundAmount.toLocaleString()} net for ${apt.serviceName}`,
      changes: [{ field: 'paymentStatus', before: 'deposit_confirmed', after: 'refund_requested' }],
    });
    saveDb(db);
    res.status(201).json({ refund, appointment: apt });
  });

  // --- User: Submit Review & Inquiry ---
  app.post('/api/reviews', requireAuth, inquiryLimiter, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    const serviceId = req.body?.serviceId;
    const stylistId = req.body?.stylistId;
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
    const comment = sanitizeText(req.body?.comment, 600);
    if (!isValidId(serviceId) || comment.length < 3) {
      res.status(400).json({ error: 'Please enter a valid review comment.' });
      return;
    }
    const service = db.services.find((s) => s.id === serviceId);
    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    const stylist =
      stylistId && isValidId(stylistId) ? db.stylists.find((st) => st.id === stylistId) : undefined;

    const review: ServiceReview = {
      id: secureId('rev'),
      userId: user.id,
      userName: user.name,
      serviceId: service.id,
      serviceName: service.name,
      stylistId: stylist?.id,
      stylistName: stylist?.name,
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);

    const svcScore = service.rating * service.reviewCount + rating;
    service.reviewCount += 1;
    service.rating = Number((svcScore / service.reviewCount).toFixed(2));
    if (stylist) {
      const styScore = stylist.rating * stylist.reviewCount + rating;
      stylist.reviewCount += 1;
      stylist.rating = Number((styScore / stylist.reviewCount).toFixed(2));
    }
    recordActivity(db, {
      req,
      user,
      action: 'review.created',
      entityType: 'review',
      entityId: review.id,
      description: `Posted a ${rating}/5 review for ${service.name}`,
    });
    saveDb(db);
    res.status(201).json({ review, service, stylist });
  });

  app.post('/api/inquiries', requireAuth, inquiryLimiter, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 80);
    const contact = sanitizeText(req.body?.contact, 120);
    const subject = sanitizeText(req.body?.subject, 120) || 'General Studio Inquiry';
    const message = sanitizeText(req.body?.message, 1000);
    if (!name || !contact || message.length < 3) {
      res.status(400).json({ error: 'Please complete your name, contact, and message.' });
      return;
    }
    const inquiry: Inquiry = {
      id: secureId('inq'),
      userId: req.auth?.uid,
      name,
      contact,
      subject,
      message,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    db.inquiries.unshift(inquiry);
    const actor = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: actor,
      action: 'inquiry.created',
      entityType: 'inquiry',
      entityId: inquiry.id,
      description: `Sent inquiry: "${inquiry.subject}"`,
    });
    saveDb(db);
    res.status(201).json({ inquiry });
  });

  // --- Admin Routes (Strict requireAdmin + RLS + full change-tracking audit log) ---
  app.patch('/api/admin/payments/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const pay = db.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const decision = req.body?.decision;
    if (decision !== 'confirmed' && decision !== 'rejected') {
      res.status(400).json({ error: 'Invalid payment decision.' });
      return;
    }
    const apt = db.appointments.find((a) => a.id === pay.appointmentId);
    if (decision === 'confirmed' && apt?.paymentStatus === 'refunded') {
      res.status(409).json({ error: 'Cannot confirm payment on an already refunded appointment.' });
      return;
    }
    const prevStatus = pay.status;
    pay.status = decision;
    pay.adminNote = sanitizeText(req.body?.note, 300) || undefined;
    pay.confirmedAt = new Date().toISOString();

    if (apt) {
      const confirmedSum = db.payments
        .filter((p) => p.appointmentId === apt.id && p.status === 'confirmed')
        .reduce((sum, p) => sum + p.amount, 0);
      apt.amountPaidConfirmed = confirmedSum;
      if (decision === 'rejected') {
        apt.paymentStatus = confirmedSum > 0 ? apt.paymentStatus : 'unpaid';
      } else {
        apt.paymentStatus = confirmedSum >= apt.totalAmount ? 'fully_paid' : 'deposit_confirmed';
        if (apt.status === 'pending') apt.status = 'confirmed';
      }
      apt.updatedAt = new Date().toISOString();
    }
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    const receipt = syncReceiptOnPaymentDecision(db, pay, apt, admin);
    recordActivity(db, {
      req,
      user: admin,
      action: decision === 'confirmed' ? 'payment.confirmed' : 'payment.rejected',
      entityType: 'payment',
      entityId: pay.id,
      description: `Admin marked ${pay.userName}'s payment of ₦${pay.amount.toLocaleString()} as ${decision}${receipt ? ` (Receipt ${receipt.receiptNumber})` : ''}`,
      changes: [{ field: 'status', before: prevStatus, after: decision }],
    });
    saveDb(db);
    res.json({ payment: pay, receipt, appointment: apt });
  });

  app.patch('/api/admin/appointments/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const apt = db.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const decision = req.body?.decision;
    if (!['confirmed', 'completed', 'cancelled'].includes(decision)) {
      res.status(400).json({ error: 'Invalid appointment decision.' });
      return;
    }
    const prevStatus = apt.status;
    if (decision === 'completed' && apt.status !== 'completed') {
      const st = db.stylists.find((s) => s.id === apt.stylistId);
      if (st) st.completedJobs += 1;
    }
    apt.status = decision;
    apt.updatedAt = new Date().toISOString();
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'appointment.status_changed',
      entityType: 'appointment',
      entityId: apt.id,
      description: `Updated ${apt.userName}'s appointment (${apt.serviceName}) to ${decision}`,
      changes: [{ field: 'status', before: prevStatus, after: decision }],
    });
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/admin/appointments/:id/reschedule', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const apt = db.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const approve = Boolean(req.body?.approve);
    const prevDate = apt.date;
    const prevTime = apt.time;
    if (approve && apt.requestedDate && apt.requestedTime) {
      apt.date = apt.requestedDate;
      apt.time = apt.requestedTime;
    }
    apt.requestedDate = undefined;
    apt.requestedTime = undefined;
    apt.status = 'confirmed';
    apt.updatedAt = new Date().toISOString();
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'appointment.reschedule_reviewed',
      entityType: 'appointment',
      entityId: apt.id,
      description: approve
        ? `Approved reschedule for ${apt.userName} to ${apt.date} ${apt.time}`
        : `Declined reschedule for ${apt.userName}; kept ${apt.date} ${apt.time}`,
      changes: approve
        ? [
            { field: 'date', before: prevDate, after: apt.date },
            { field: 'time', before: prevTime, after: apt.time },
          ]
        : undefined,
    });
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/admin/refunds/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const refund = db.refunds.find((r) => r.id === req.params.id);
    if (!refund) {
      res.status(404).json({ error: 'Refund request not found.' });
      return;
    }
    const decision = req.body?.decision;
    if (decision !== 'confirmed' && decision !== 'rejected') {
      res.status(400).json({ error: 'Invalid refund decision.' });
      return;
    }
    const prevStatus = refund.status;
    refund.status = decision;
    refund.adminNote = sanitizeText(req.body?.note, 300) || undefined;
    refund.confirmedAt = new Date().toISOString();

    const apt = db.appointments.find((a) => a.id === refund.appointmentId);
    if (apt) {
      apt.paymentStatus = decision === 'confirmed' ? 'refunded' : 'deposit_confirmed';
      if (decision === 'confirmed') apt.status = 'cancelled';
      apt.updatedAt = new Date().toISOString();
    }
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: decision === 'confirmed' ? 'refund.confirmed' : 'refund.rejected',
      entityType: 'refund',
      entityId: refund.id,
      description: `Refund for ${refund.userName} (₦${refund.netRefundAmount.toLocaleString()} net) marked ${decision}`,
      changes: [{ field: 'status', before: prevStatus, after: decision }],
    });
    saveDb(db);
    res.json({ refund, appointment: apt });
  });

  app.post('/api/admin/services', requireAdmin, (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 100);
    const category = req.body?.category as ServiceCategory;
    const description = sanitizeText(req.body?.description, 500);
    const priceMin = Math.max(0, Math.round(Number(req.body?.priceMin) || 0));
    const priceMax = Math.max(priceMin, Math.round(Number(req.body?.priceMax) || priceMin));
    const durationMins = Math.min(600, Math.max(15, Math.round(Number(req.body?.durationMins) || 60)));
    const imageUrl = isSafeImageUrl(req.body?.imageUrl) ? req.body.imageUrl : PHOTOS.classicBraid;
    if (!name || !SERVICE_CATEGORIES.includes(category) || !description) {
      res.status(400).json({ error: 'Invalid service details.' });
      return;
    }
    const service: ServiceItem = {
      id: secureId('svc'),
      name,
      category,
      description,
      priceMin,
      priceMax,
      durationMins,
      imageUrl,
      rating: 5.0,
      reviewCount: 0,
      featured: Boolean(req.body?.featured),
      active: true,
    };
    db.services.unshift(service);
    const admin = db.users.find((u) => u.id === (req as AuthenticatedRequest).auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'service.created',
      entityType: 'service',
      entityId: service.id,
      description: `Added service "${service.name}" (${service.category})`,
    });
    saveDb(db);
    res.status(201).json({ service });
  });

  app.put('/api/admin/services/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const service = db.services.find((s) => s.id === req.params.id);
    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    const before = { ...service };
    const priceMin = Math.max(0, Math.round(Number(req.body?.priceMin) || service.priceMin));
    const priceMax = Math.max(priceMin, Math.round(Number(req.body?.priceMax) || priceMin));
    const category = req.body?.category as ServiceCategory;
    service.name = sanitizeText(req.body?.name, 100) || service.name;
    if (SERVICE_CATEGORIES.includes(category)) service.category = category;
    service.description = sanitizeText(req.body?.description, 500) || service.description;
    service.priceMin = priceMin;
    service.priceMax = priceMax;
    service.durationMins = Math.min(600, Math.max(15, Math.round(Number(req.body?.durationMins) || service.durationMins)));
    if (isSafeImageUrl(req.body?.imageUrl)) service.imageUrl = req.body.imageUrl;
    service.featured = Boolean(req.body?.featured);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'service.updated',
      entityType: 'service',
      entityId: service.id,
      description: `Updated service "${service.name}"`,
      changes: computeFieldChanges(before, { ...service }, ['name', 'category', 'priceMin', 'priceMax', 'durationMins', 'featured']),
    });
    saveDb(db);
    res.json({ service });
  });

  app.delete('/api/admin/services/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const target = db.services.find((s) => s.id === req.params.id);
    db.services = db.services.filter((s) => s.id !== req.params.id);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    if (target) {
      recordActivity(db, {
        req,
        user: admin,
        action: 'service.deleted',
        entityType: 'service',
        entityId: target.id,
        description: `Deleted service "${target.name}"`,
      });
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/catalog', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 120);
    const category = req.body?.category as CatalogCategory;
    const description = sanitizeText(req.body?.description, 500);
    const price = Math.max(0, Math.round(Number(req.body?.price) || 0));
    const stock = Math.max(0, Math.round(Number(req.body?.stock) || 0));
    const lengthOrSize = sanitizeText(req.body?.lengthOrSize, 60) || 'Standard';
    const imageUrl = isSafeImageUrl(req.body?.imageUrl) ? req.body.imageUrl : PHOTOS.longWavyHair;
    if (!name || !CATALOG_CATEGORIES.includes(category) || !description) {
      res.status(400).json({ error: 'Invalid catalog product details.' });
      return;
    }
    const product: CatalogProduct = {
      id: secureId('cat'),
      name,
      category,
      description,
      price,
      stock,
      lengthOrSize,
      imageUrl,
      featured: true,
    };
    db.catalog.unshift(product);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'catalog.created',
      entityType: 'catalog',
      entityId: product.id,
      description: `Added catalog product "${product.name}" (₦${product.price.toLocaleString()})`,
    });
    saveDb(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/catalog/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const product = db.catalog.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const before = { ...product };
    const category = req.body?.category as CatalogCategory;
    product.name = sanitizeText(req.body?.name, 120) || product.name;
    if (CATALOG_CATEGORIES.includes(category)) product.category = category;
    product.description = sanitizeText(req.body?.description, 500) || product.description;
    product.price = Math.max(0, Math.round(Number(req.body?.price) || product.price));
    product.stock = Math.max(0, Math.round(Number(req.body?.stock) || 0));
    product.lengthOrSize = sanitizeText(req.body?.lengthOrSize, 60) || product.lengthOrSize;
    if (isSafeImageUrl(req.body?.imageUrl)) product.imageUrl = req.body.imageUrl;
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'catalog.updated',
      entityType: 'catalog',
      entityId: product.id,
      description: `Updated catalog product "${product.name}"`,
      changes: computeFieldChanges(before, { ...product }, ['name', 'category', 'price', 'stock', 'lengthOrSize']),
    });
    saveDb(db);
    res.json({ product });
  });

  app.delete('/api/admin/catalog/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const target = db.catalog.find((p) => p.id === req.params.id);
    db.catalog = db.catalog.filter((p) => p.id !== req.params.id);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    if (target) {
      recordActivity(db, {
        req,
        user: admin,
        action: 'catalog.deleted',
        entityType: 'catalog',
        entityId: target.id,
        description: `Deleted catalog product "${target.name}"`,
      });
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/stylists', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 80);
    const title = sanitizeText(req.body?.title, 80) || 'Senior Hairstylist';
    const bio = sanitizeText(req.body?.bio, 400);
    const experienceYears = Math.min(60, Math.max(1, Math.round(Number(req.body?.experienceYears) || 1)));
    const rawSpecs = Array.isArray(req.body?.specialties) ? req.body.specialties : ['Styling'];
    const specialties = rawSpecs
      .filter((s: unknown): s is ServiceCategory => typeof s === 'string' && SERVICE_CATEGORIES.includes(s as ServiceCategory))
      .slice(0, 5);
    const imageUrl = isSafeImageUrl(req.body?.imageUrl) ? req.body.imageUrl : PHOTOS.stylistAmaka;
    if (!name) {
      res.status(400).json({ error: 'Stylist name is required.' });
      return;
    }
    const stylist: Stylist = {
      id: secureId('sty'),
      name,
      title,
      specialties: specialties.length > 0 ? specialties : ['Styling'],
      experienceYears,
      bio,
      imageUrl,
      rating: 5.0,
      reviewCount: 0,
      completedJobs: 0,
      recommended: Boolean(req.body?.recommended),
      active: true,
    };
    db.stylists.push(stylist);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'stylist.created',
      entityType: 'stylist',
      entityId: stylist.id,
      description: `Added team member "${stylist.name}" (${stylist.title})`,
    });
    saveDb(db);
    res.status(201).json({ stylist });
  });

  app.put('/api/admin/stylists/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const stylist = db.stylists.find((st) => st.id === req.params.id);
    if (!stylist) {
      res.status(404).json({ error: 'Stylist not found.' });
      return;
    }
    const before = { ...stylist };
    stylist.name = sanitizeText(req.body?.name, 80) || stylist.name;
    stylist.title = sanitizeText(req.body?.title, 80) || stylist.title;
    stylist.bio = sanitizeText(req.body?.bio, 400);
    stylist.experienceYears = Math.min(60, Math.max(1, Math.round(Number(req.body?.experienceYears) || stylist.experienceYears)));
    const rawSpecs = Array.isArray(req.body?.specialties) ? req.body.specialties : stylist.specialties;
    const specialties = rawSpecs
      .filter((s: unknown): s is ServiceCategory => typeof s === 'string' && SERVICE_CATEGORIES.includes(s as ServiceCategory))
      .slice(0, 5);
    if (specialties.length > 0) stylist.specialties = specialties;
    if (isSafeImageUrl(req.body?.imageUrl)) stylist.imageUrl = req.body.imageUrl;
    stylist.recommended = Boolean(req.body?.recommended);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'stylist.updated',
      entityType: 'stylist',
      entityId: stylist.id,
      description: `Updated stylist "${stylist.name}"`,
      changes: computeFieldChanges(before, { ...stylist }, ['name', 'title', 'experienceYears', 'specialties', 'recommended']),
    });
    saveDb(db);
    res.json({ stylist });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const inq = db.inquiries.find((i) => i.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const prevStatus = inq.status;
    inq.status = 'resolved';
    inq.adminReply = sanitizeText(req.body?.reply, 400) || 'Resolved by studio team.';
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    recordActivity(db, {
      req,
      user: admin,
      action: 'inquiry.resolved',
      entityType: 'inquiry',
      entityId: inq.id,
      description: `Resolved inquiry "${inq.subject}" from ${inq.name}`,
      changes: [{ field: 'status', before: prevStatus, after: 'resolved' }],
    });
    saveDb(db);
    res.json({ inquiry: inq });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const target = db.reviews.find((r) => r.id === req.params.id);
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    const admin = db.users.find((u) => u.id === req.auth?.uid);
    if (target) {
      recordActivity(db, {
        req,
        user: admin,
        action: 'review.deleted',
        entityType: 'review',
        entityId: target.id,
        description: `Deleted review by ${target.userName} on ${target.serviceName}`,
      });
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/supabase-status', requireAdmin, async (_req: AuthenticatedRequest, res) => {
    try {
      const report = await checkSupabaseStatus();
      res.json(report);
    } catch {
      res.status(502).json({ error: 'Could not reach Supabase right now.' });
    }
  });

  // Fallback 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

export const apiApp = createApiApp();
export default apiApp;

async function startStandaloneServer() {
  const app = apiApp;

  // Vite dev middleware vs static production serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Vite 8 still calls transport.connect() inside /@vite/client even when ws/hmr are false.
    // Skip only the HMR socket connect so preview iframes never log WebSocket errors.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\(\s*createHMRHandler\(handleMessage\)\s*\);/g,
          '/* HMR WebSocket disabled in middleware mode */',
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Jane's World server running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  });
  server.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`Failed to start server on ${HOST}:${PORT}:`, err.message);
    process.exit(1);
  });
}

const isServerlessRuntime = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT,
);
const isDirectRun =
  !isServerlessRuntime &&
  typeof process.argv[1] === 'string' &&
  /[/\\]?server\.(ts|js|mjs)$/i.test(process.argv[1]);

if (isDirectRun) {
  void startStandaloneServer();
}
