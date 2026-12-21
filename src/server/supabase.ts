import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const EXPECTED_SUPABASE_TABLES = [
  'profiles',
  'website_activities',
  'orders',
  'order_items',
  'order_bills',
  'transaction_receipts',
  'refund_requests',
  'referrals',
  'services',
  'catalog_products',
  'stylists',
  'bookings',
  'payments',
  'service_reviews',
  'inquiries',
] as const;

export type SupabaseTableName = (typeof EXPECTED_SUPABASE_TABLES)[number];

/**
 * Normalizes a Supabase project URL by stripping any trailing `/rest/v1`.
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(trimmed) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function getSupabaseEnvConfig() {
  const url = normalizeSupabaseUrl(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  );
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  return {
    url,
    secretKey,
    publishableKey,
    activeKey: secretKey || publishableKey,
    hasPrivilegedWriteKey: Boolean(secretKey),
    configured: Boolean(url && (secretKey || publishableKey)),
  };
}

let cachedClient: { key: string; url: string; client: SupabaseClient } | null = null;

/**
 * Returns a server-side Supabase client configured from environment variables.
 * Uses SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY when set for privileged backend writes,
 * otherwise falls back to SUPABASE_PUBLISHABLE_KEY for RLS-scoped reads and health checks.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const cfg = getSupabaseEnvConfig();
  if (!cfg.configured) return null;

  if (cachedClient && cachedClient.url === cfg.url && cachedClient.key === cfg.activeKey) {
    return cachedClient.client;
  }

  const client = createClient(cfg.url, cfg.activeKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  cachedClient = { url: cfg.url, key: cfg.activeKey, client };
  return client;
}

export interface SupabaseStatusReport {
  configured: boolean;
  projectUrl: string | null;
  keyMode: 'secret_server_key' | 'publishable_read_only' | 'none';
  canWriteBypassingRls: boolean;
  reachable: boolean;
  tables: Record<SupabaseTableName, 'ready' | 'missing' | 'error'>;
  readyCount: number;
  missingTables: SupabaseTableName[];
  checkedAt: string;
}

/**
 * Checks connectivity and verifies which expected tables exist in Supabase
 * without returning any credentials, keys, or customer rows.
 */
export async function checkSupabaseStatus(): Promise<SupabaseStatusReport> {
  const cfg = getSupabaseEnvConfig();
  const tables = {} as Record<SupabaseTableName, 'ready' | 'missing' | 'error'>;
  for (const name of EXPECTED_SUPABASE_TABLES) {
    tables[name] = 'missing';
  }

  if (!cfg.configured) {
    return {
      configured: false,
      projectUrl: null,
      keyMode: 'none',
      canWriteBypassingRls: false,
      reachable: false,
      tables,
      readyCount: 0,
      missingTables: [...EXPECTED_SUPABASE_TABLES],
      checkedAt: new Date().toISOString(),
    };
  }

  let reachable = false;
  const missingTables: SupabaseTableName[] = [];
  let readyCount = 0;

  await Promise.all(
    EXPECTED_SUPABASE_TABLES.map(async (tableName) => {
      try {
        const res = await fetch(
          `${cfg.url}/rest/v1/${encodeURIComponent(tableName)}?select=*&limit=0`,
          {
            method: 'GET',
            headers: {
              apikey: cfg.activeKey,
              Authorization: `Bearer ${cfg.activeKey}`,
            },
            signal: AbortSignal.timeout(5000),
          },
        );
        if (res.ok) {
          reachable = true;
          tables[tableName] = 'ready';
          readyCount += 1;
        } else if (res.status === 404) {
          reachable = true;
          tables[tableName] = 'missing';
          missingTables.push(tableName);
        } else {
          tables[tableName] = 'error';
          missingTables.push(tableName);
        }
      } catch {
        tables[tableName] = 'error';
        missingTables.push(tableName);
      }
    }),
  );

  return {
    configured: true,
    projectUrl: cfg.url,
    keyMode: cfg.hasPrivilegedWriteKey ? 'secret_server_key' : 'publishable_read_only',
    canWriteBypassingRls: cfg.hasPrivilegedWriteKey,
    reachable,
    tables,
    readyCount,
    missingTables,
    checkedAt: new Date().toISOString(),
  };
}
