import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { PHOTOS } from './src/data/seedData.ts';
import {
  getConfiguredAdminEmail,
  getDb,
  hasEnvAdminPassword,
  saveDb,
} from './src/server/db.ts';
import {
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
} from './src/server/security.ts';
import type {
  Appointment,
  CatalogCategory,
  CatalogProduct,
  Inquiry,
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

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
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
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

// Server-side OTP challenge registry with 5-minute TTL and max 5 attempts.
interface OtpChallenge {
  phoneDigits: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  name?: string;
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
  const visibleUsers = scopeRowsForSession('users', db.users, {
    uid: session.uid,
    role: session.role,
    iat: 0,
    exp: 0,
    jti: '',
  }).map(sanitizeUserForClient);

  const authPayload = { uid: session.uid, role: session.role, iat: 0, exp: 0, jti: '' };
  return {
    users: visibleUsers,
    services: db.services,
    catalog: db.catalog,
    stylists: db.stylists,
    reviews: db.reviews,
    appointments: scopeRowsForSession('appointments', db.appointments, authPayload),
    payments: scopeRowsForSession('payments', db.payments, authPayload),
    refunds: scopeRowsForSession('refunds', db.refunds, authPayload),
    referrals: scopeRowsForSession('referrals', db.referrals, authPayload),
    inquiries: scopeRowsForSession('inquiries', db.inquiries, authPayload),
  };
}

async function createApp() {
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

  app.use('/api', apiGeneralLimiter);

  // --- Public Auth Status (Zero PII) ---
  app.get('/api/auth/admin-status', (_req, res) => {
    const db = getDb();
    const envOverride = hasEnvAdminPassword();
    const hasAdminUser = db.users.some((u) => u.role === 'admin');
    res.json({
      configured: envOverride || db.adminClaimed || hasAdminUser,
      envOverride,
      adminEmailHint: getConfiguredAdminEmail(),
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

    const adminUser: UserAccount = {
      id: secureId('adm'),
      name,
      email,
      phone: '',
      passwordHash: hashPassword(password),
      role: 'admin',
      authMethod: 'email',
      referralCode: secureReferralCode('ADMIN'),
      joinedAt: new Date().toISOString(),
      avatarUrl: PHOTOS.stylistJane,
    };

    db.users.unshift(adminUser);
    db.adminClaimed = true;
    saveDb(db);

    const { token, expiresAt } = createSessionToken(adminUser.id, 'admin');
    res.status(201).json({
      token,
      expiresAt,
      user: sanitizeUserForClient(adminUser),
      snapshot: buildScopedSnapshot({ uid: adminUser.id, role: 'admin' }),
    });
  });

  // --- Register (strictly least-privilege 'user' role + welcome verification email) ---
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 24);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 32).toUpperCase();

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone && !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const phoneDigits = normalizePhone(phone);
    const duplicate = db.users.find(
      (u) =>
        u.email.toLowerCase() === email ||
        (phoneDigits.length >= 7 && normalizePhone(u.phone) === phoneDigits),
    );
    if (duplicate) {
      res.status(409).json({
        error: 'An account with this email or phone already exists. Please sign in.',
      });
      return;
    }

    const verification = createEmailVerificationToken();
    const newUser: UserAccount = {
      id: secureId('usr'),
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      role: 'user',
      authMethod: 'email',
      referralCode: secureReferralCode(name),
      referredByCode: referralCodeUsed || undefined,
      joinedAt: new Date().toISOString(),
      emailVerified: false,
      emailVerificationTokenHash: verification.tokenHash,
      emailVerificationExpiresAt: verification.expiresAt,
    };

    db.users.unshift(newUser);
    linkReferralIfValid(db, newUser, referralCodeUsed);
    saveDb(db);

    const verifyUrl = `${resolveAppBaseUrl(req)}/?verify_email=${encodeURIComponent(verification.rawToken)}`;
    const emailVerification = await sendWelcomeVerificationEmail({
      to: newUser.email,
      name: newUser.name,
      verifyUrl,
      isProd: IS_PROD,
    });

    const { token, expiresAt } = createSessionToken(newUser.id, 'user');
    res.status(201).json({
      token,
      expiresAt,
      user: sanitizeUserForClient(newUser),
      snapshot: buildScopedSnapshot({ uid: newUser.id, role: 'user' }),
      emailVerification,
    });
  });

  // --- Email Verification Confirm & Resend ---
  app.post('/api/auth/verify-email', authLimiter, (req, res) => {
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
    saveDb(db);

    res.json({
      verified: true,
      user: sanitizeUserForClient(user),
    });
  });

  app.post('/api/auth/resend-verification', requireAuth, emailVerifyLimiter, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.uid);
    if (!user || !user.email) {
      res.status(400).json({ error: 'No email address is linked to this account.' });
      return;
    }
    if (user.emailVerified) {
      res.json({ verified: true, alreadyVerified: true });
      return;
    }

    const verification = createEmailVerificationToken();
    user.emailVerificationTokenHash = verification.tokenHash;
    user.emailVerificationExpiresAt = verification.expiresAt;
    saveDb(db);

    const verifyUrl = `${resolveAppBaseUrl(req)}/?verify_email=${encodeURIComponent(verification.rawToken)}`;
    const emailVerification = await sendWelcomeVerificationEmail({
      to: user.email,
      name: user.name,
      verifyUrl,
      isProd: IS_PROD,
    });

    res.json({ emailVerification });
  });

  // --- User Login ---
  app.post('/api/auth/login', authLimiter, (req, res) => {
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

    clearFailedLogins(lockKey);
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
        adminUser = {
          id: secureId('adm'),
          name: 'Studio Admin',
          email: configuredEmail,
          phone: '',
          passwordHash: hashPassword(envPassword),
          role: 'admin',
          authMethod: 'email',
          referralCode: secureReferralCode('ADMIN'),
          joinedAt: new Date().toISOString(),
          avatarUrl: PHOTOS.stylistJane,
        };
        db.users.unshift(adminUser);
        db.adminClaimed = true;
        saveDb(db);
      }

      clearFailedLogins(lockKey);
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
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 32).toUpperCase();
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const digits = normalizePhone(phone);
    const code = generateOtpCode();
    otpChallenges.set(digits, {
      phoneDigits: digits,
      codeHash: hashPassword(code),
      expiresAt: Date.now() + 5 * 60_000,
      attempts: 0,
      name: name || undefined,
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

  app.post('/api/auth/otp/verify', authLimiter, (req, res) => {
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
      user = {
        id: secureId('usr'),
        name: cleanName,
        email: '',
        phone,
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'user',
        authMethod: 'phone',
        referralCode: secureReferralCode(cleanName),
        referredByCode: challenge.referralCodeUsed,
        joinedAt: new Date().toISOString(),
      };
      db.users.unshift(user);
      linkReferralIfValid(db, user, challenge.referralCodeUsed);
      saveDb(db);
    }

    const { token, expiresAt } = createSessionToken(user.id, 'user');
    res.json({
      token,
      expiresAt,
      user: sanitizeUserForClient(user),
      snapshot: buildScopedSnapshot({ uid: user.id, role: 'user' }),
    });
  });

  // --- Google Quick Sign-In (least-privilege 'user' role only) ---
  app.post('/api/auth/google', authLimiter, (req, res) => {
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
      res.status(403).json({ error: 'Admin accounts must sign in via the Admin Login tab.' });
      return;
    }
    if (!user) {
      user = {
        id: secureId('usr'),
        name,
        email,
        phone: '',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: 'user',
        authMethod: 'google',
        referralCode: secureReferralCode(name),
        referredByCode: referralCodeUsed || undefined,
        joinedAt: new Date().toISOString(),
      };
      db.users.unshift(user);
      linkReferralIfValid(db, user, referralCodeUsed);
      saveDb(db);
    }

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
    const newDate = req.body?.newDate;
    const newTime = normalizeAppointmentTime(req.body?.newTime);
    if (!isValidDateIso(newDate) || !newTime) {
      res.status(400).json({ error: 'Please select a valid date and time.' });
      return;
    }
    apt.requestedDate = newDate;
    apt.requestedTime = newTime;
    apt.status = 'reschedule_requested';
    apt.updatedAt = new Date().toISOString();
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
    apt.status = 'cancelled';
    apt.updatedAt = new Date().toISOString();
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
    apt.balanceDueDate = dueDate;
    apt.updatedAt = new Date().toISOString();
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
    saveDb(db);
    res.status(201).json({ payment, appointment: apt });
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
    saveDb(db);
    res.status(201).json({ inquiry });
  });

  // --- Admin Routes (Strict requireAdmin + RLS) ---
  app.patch('/api/admin/payments/:id', requireAdmin, (req, res) => {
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
    pay.status = decision;
    pay.adminNote = sanitizeText(req.body?.note, 300) || undefined;
    pay.confirmedAt = new Date().toISOString();

    const apt = db.appointments.find((a) => a.id === pay.appointmentId);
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
    saveDb(db);
    res.json({ payment: pay, appointment: apt });
  });

  app.patch('/api/admin/appointments/:id', requireAdmin, (req, res) => {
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
    if (decision === 'completed' && apt.status !== 'completed') {
      const st = db.stylists.find((s) => s.id === apt.stylistId);
      if (st) st.completedJobs += 1;
    }
    apt.status = decision;
    apt.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/admin/appointments/:id/reschedule', requireAdmin, (req, res) => {
    const db = getDb();
    const apt = db.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const approve = Boolean(req.body?.approve);
    if (approve && apt.requestedDate && apt.requestedTime) {
      apt.date = apt.requestedDate;
      apt.time = apt.requestedTime;
    }
    apt.requestedDate = undefined;
    apt.requestedTime = undefined;
    apt.status = 'confirmed';
    apt.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ appointment: apt });
  });

  app.patch('/api/admin/refunds/:id', requireAdmin, (req, res) => {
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
    refund.status = decision;
    refund.adminNote = sanitizeText(req.body?.note, 300) || undefined;
    refund.confirmedAt = new Date().toISOString();

    const apt = db.appointments.find((a) => a.id === refund.appointmentId);
    if (apt) {
      apt.paymentStatus = decision === 'confirmed' ? 'refunded' : 'deposit_confirmed';
      if (decision === 'confirmed') apt.status = 'cancelled';
      apt.updatedAt = new Date().toISOString();
    }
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
    saveDb(db);
    res.status(201).json({ service });
  });

  app.put('/api/admin/services/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const service = db.services.find((s) => s.id === req.params.id);
    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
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
    saveDb(db);
    res.json({ service });
  });

  app.delete('/api/admin/services/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.services = db.services.filter((s) => s.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/catalog', requireAdmin, (req, res) => {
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
    saveDb(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/catalog/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const product = db.catalog.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const category = req.body?.category as CatalogCategory;
    product.name = sanitizeText(req.body?.name, 120) || product.name;
    if (CATALOG_CATEGORIES.includes(category)) product.category = category;
    product.description = sanitizeText(req.body?.description, 500) || product.description;
    product.price = Math.max(0, Math.round(Number(req.body?.price) || product.price));
    product.stock = Math.max(0, Math.round(Number(req.body?.stock) || 0));
    product.lengthOrSize = sanitizeText(req.body?.lengthOrSize, 60) || product.lengthOrSize;
    if (isSafeImageUrl(req.body?.imageUrl)) product.imageUrl = req.body.imageUrl;
    saveDb(db);
    res.json({ product });
  });

  app.delete('/api/admin/catalog/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.catalog = db.catalog.filter((p) => p.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/stylists', requireAdmin, (req, res) => {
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
    saveDb(db);
    res.status(201).json({ stylist });
  });

  app.put('/api/admin/stylists/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const stylist = db.stylists.find((st) => st.id === req.params.id);
    if (!stylist) {
      res.status(404).json({ error: 'Stylist not found.' });
      return;
    }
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
    saveDb(db);
    res.json({ stylist });
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const inq = db.inquiries.find((i) => i.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    inq.status = 'resolved';
    inq.adminReply = sanitizeText(req.body?.reply, 400) || 'Resolved by studio team.';
    saveDb(db);
    res.json({ inquiry: inq });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  // Fallback 404 for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware vs static production serving
  if (!IS_PROD) {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jane's World server running at http://localhost:${PORT}`);
  });
}

createApp();
