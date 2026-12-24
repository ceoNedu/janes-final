import type { Request, Response, NextFunction } from 'express';

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const failedAttempts = new Map<string, { count: number; lockedUntil: number; lastAttemptAt: number }>();

const PRUNE_INTERVAL_MS = 60_000;
const FAILED_IDLE_MS = 60 * 60_000;
const MAX_MAP_SIZE = 10_000;
let lastPrune = Date.now();

function pruneOldEntries(now: number, maxWindowMs: number): void {
  if (now - lastPrune < PRUNE_INTERVAL_MS) return;
  lastPrune = now;
  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) buckets.delete(key);
    else bucket.timestamps = active;
  }
  for (const [key, entry] of failedAttempts.entries()) {
    if (entry.lockedUntil < now && now - entry.lastAttemptAt > FAILED_IDLE_MS) {
      failedAttempts.delete(key);
    }
  }
}

export function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress || 'unknown';
  return ip.slice(0, 64);
}

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  keyFn?: (req: Request) => string;
  message?: string;
}) {
  const { name, windowMs, maxRequests, keyFn, message } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    pruneOldEntries(now, Math.max(windowMs, 15 * 60_000));

    const identity = keyFn ? keyFn(req) : getClientKey(req);
    const key = `${name}:${identity}`;
    const existing = buckets.get(key) ?? { timestamps: [] };
    const recent = existing.timestamps.filter((ts) => now - ts < windowMs);

    if (recent.length >= maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({
        error:
          message ||
          `Too many requests. Please wait ${retryAfterSec} seconds before trying again.`,
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    recent.push(now);
    if (!buckets.has(key) && buckets.size >= MAX_MAP_SIZE) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }
    buckets.set(key, { timestamps: recent });
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - recent.length)));
    next();
  };
}

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 10 * 60_000; // 10 minutes

export function checkLoginLockout(identifier: string): { locked: boolean; retryAfterSec: number } {
  const entry = failedAttempts.get(identifier.toLowerCase());
  if (!entry) return { locked: false, retryAfterSec: 0 };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)) };
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordFailedLogin(identifier: string): void {
  const key = identifier.toLowerCase();
  const now = Date.now();
  const prev = failedAttempts.get(key) ?? { count: 0, lockedUntil: 0, lastAttemptAt: now };
  const nextCount = prev.count + 1;
  if (!failedAttempts.has(key) && failedAttempts.size >= MAX_MAP_SIZE) {
    const oldestKey = failedAttempts.keys().next().value;
    if (oldestKey) failedAttempts.delete(oldestKey);
  }
  failedAttempts.set(key, {
    count: nextCount >= MAX_FAILED_LOGINS ? 0 : nextCount,
    lockedUntil: nextCount >= MAX_FAILED_LOGINS ? now + LOCKOUT_MS : 0,
    lastAttemptAt: now,
  });
}

export function clearFailedLogins(identifier: string): void {
  failedAttempts.delete(identifier.toLowerCase());
}
