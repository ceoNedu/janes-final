import fs from 'node:fs';
import path from 'node:path';
import {
  SEED_CATALOG,
  SEED_INQUIRIES,
  SEED_REVIEWS,
  SEED_SERVICES,
  SEED_STYLISTS,
} from '../data/seedData.ts';
import type {
  ActivityLog,
  Appointment,
  CatalogProduct,
  Inquiry,
  PaymentRecord,
  ReferralRecord,
  RefundRequest,
  ServiceItem,
  ServiceReview,
  Stylist,
  TransactionReceipt,
  UserAccount,
} from '../types.ts';

export interface StudioDatabase {
  users: UserAccount[];
  services: ServiceItem[];
  catalog: CatalogProduct[];
  stylists: Stylist[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  receipts: TransactionReceipt[];
  refunds: RefundRequest[];
  reviews: ServiceReview[];
  referrals: ReferralRecord[];
  inquiries: Inquiry[];
  activityLogs: ActivityLog[];
  adminClaimed: boolean;
}

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT,
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', 'janes-world-data')
  : path.resolve(process.cwd(), '.runtime-data');
const STORE_PATH = path.resolve(DATA_DIR, 'studio-store.json');

function ensureConfinedPath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Refused access outside confined data directory.');
  }
  return resolved;
}

function defaultState(): StudioDatabase {
  return {
    users: [],
    services: SEED_SERVICES,
    catalog: SEED_CATALOG,
    stylists: SEED_STYLISTS,
    appointments: [],
    payments: [],
    receipts: [],
    refunds: [],
    reviews: SEED_REVIEWS,
    referrals: [],
    inquiries: SEED_INQUIRIES,
    activityLogs: [],
    adminClaimed: false,
  };
}

let dbCache: StudioDatabase | null = null;

export function getDb(): StudioDatabase {
  if (dbCache) return dbCache;
  try {
    const safePath = ensureConfinedPath(STORE_PATH);
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StudioDatabase>;
      dbCache = {
        ...defaultState(),
        ...parsed,
        users: Array.isArray(parsed.users)
          ? parsed.users.map((u) => ({
              ...u,
              username:
                typeof u.username === 'string' && u.username.trim()
                  ? u.username.trim().toLowerCase()
                  : '',
              loginCount: typeof u.loginCount === 'number' ? u.loginCount : 0,
            }))
          : [],
        services:
          Array.isArray(parsed.services) && parsed.services.length > 0
            ? parsed.services
            : SEED_SERVICES,
        catalog:
          Array.isArray(parsed.catalog) && parsed.catalog.length > 0
            ? parsed.catalog
            : SEED_CATALOG,
        stylists:
          Array.isArray(parsed.stylists) && parsed.stylists.length > 0
            ? parsed.stylists
            : SEED_STYLISTS,
        appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
        refunds: Array.isArray(parsed.refunds) ? parsed.refunds : [],
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : SEED_REVIEWS,
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : SEED_INQUIRIES,
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        adminClaimed: Boolean(parsed.adminClaimed),
      };
      return dbCache;
    }
  } catch {
    // Fall back cleanly to fresh defaults if file is missing or malformed.
  }
  dbCache = defaultState();
  return dbCache;
}

export function saveDb(next: StudioDatabase): void {
  dbCache = next;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    }
    const safeTarget = ensureConfinedPath(STORE_PATH);
    const tmpPath = ensureConfinedPath(path.join(DATA_DIR, `studio-store.${process.pid}.tmp`));
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, safeTarget);
  } catch {
    // Keep in-memory state consistent even if disk write fails in read-only runtimes.
  }
}

export function getConfiguredAdminEmail(): string {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return configured || 'admin@janesworld.ng';
}

export function hasEnvAdminPassword(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 8);
}
