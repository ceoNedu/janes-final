import type { Request, Response, NextFunction } from 'express';
import type { UserAccount } from '../types.ts';
import { getDb } from './db.ts';
import { verifySessionToken } from './security.ts';
import type { SessionPayload } from './security.ts';

export interface AuthenticatedRequest extends Request {
  auth?: SessionPayload;
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return undefined;
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return undefined;
  return parts[1].trim() || undefined;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    return;
  }
  if (payload.role === 'user') {
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.uid);
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
      return;
    }
    if (user.authMethod === 'email' && user.emailVerified === false) {
      res.status(403).json({
        error: 'Please verify your email address before accessing Jane’s World.',
        requiresVerification: true,
        pendingEmail: user.email,
      });
      return;
    }
  }
  req.auth = payload;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'admin') {
      res.status(403).json({ error: 'Access denied. Administrator role is required.' });
      return;
    }
    next();
  });
}

export type PublicUser = Omit<
  UserAccount,
  | 'passwordHash'
  | 'emailVerificationTokenHash'
  | 'emailVerificationExpiresAt'
  | 'emailVerificationCodeHash'
  | 'emailVerificationCodeExpiresAt'
  | 'emailVerificationCodeAttempts'
>;

export function sanitizeUserForClient(user: UserAccount): PublicUser {
  const {
    passwordHash: _removedPw,
    emailVerificationTokenHash: _removedToken,
    emailVerificationExpiresAt: _removedExpiry,
    emailVerificationCodeHash: _removedCodeHash,
    emailVerificationCodeExpiresAt: _removedCodeExpiry,
    emailVerificationCodeAttempts: _removedCodeAttempts,
    ...safe
  } = user;
  return safe;
}

export type RlsResource =
  | 'users'
  | 'appointments'
  | 'payments'
  | 'receipts'
  | 'refunds'
  | 'referrals'
  | 'inquiries'
  | 'activityLogs';

/**
 * Row-Level Security (RLS) policy engine.
 * Strictly scopes every returned row to the authenticated owner unless the caller is a verified admin.
 */
export function scopeRowsForSession<T extends { id?: string; userId?: string; referrerUserId?: string }>(
  resource: RlsResource,
  rows: T[],
  session: SessionPayload,
): T[] {
  if (session.role === 'admin') {
    return rows;
  }
  switch (resource) {
    case 'users':
      return rows.filter((row) => row.id === session.uid);
    case 'referrals':
      return rows.filter((row) => row.referrerUserId === session.uid);
    case 'appointments':
    case 'payments':
    case 'receipts':
    case 'refunds':
    case 'inquiries':
    case 'activityLogs':
      return rows.filter((row) => row.userId === session.uid);
    default:
      return [];
  }
}

export function canAccessOwnedRecord(
  session: SessionPayload,
  ownerId: string | undefined,
): boolean {
  if (session.role === 'admin') return true;
  return Boolean(ownerId && ownerId === session.uid);
}
