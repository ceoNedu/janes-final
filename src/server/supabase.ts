import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserAccount } from '../types.ts';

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

function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseEnvConfig();
  if (!cfg.configured || !cfg.hasPrivilegedWriteKey) return null;
  return getSupabaseServerClient();
}

function sanitizeDbUsername(raw: string, fallbackSeed: string): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 30);
  if (cleaned.length >= 3) return cleaned;
  const suffix = crypto.createHash('sha256').update(fallbackSeed).digest('hex').slice(0, 6);
  return `user_${suffix}`;
}

export interface SupabaseSyncResult {
  synced: boolean;
  profileId?: string;
  activityId?: string;
  reason?: string;
}

/**
 * Mirrors user sign-ups, email verifications, and sign-in events into Supabase
 * (`public.profiles` and `public.website_activities`) whenever `SUPABASE_URL` /
 * `VITE_SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`)
 * are configured. Never throws and never sends passwords, hashes, or tokens.
 */
export async function syncUserEventToSupabase(params: {
  user: UserAccount;
  action:
    | 'auth.register'
    | 'auth.email_verified'
    | 'auth.login'
    | 'auth.otp_register'
    | 'auth.otp_login'
    | 'auth.google_register'
    | 'auth.google_login';
  description: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<SupabaseSyncResult> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { synced: false, reason: 'supabase_secret_key_missing' };
  }

  const { user, action, description, ip, userAgent, metadata } = params;
  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const hasValidEmail = normalizedEmail.includes('@');
  const safeUsername = sanitizeDbUsername(user.username || '', user.id || normalizedEmail || user.phone);
  const nowIso = new Date().toISOString();

  let profileId: string | undefined;

  try {
    if (hasValidEmail) {
      const profilePayload = {
        username: safeUsername,
        email: normalizedEmail,
        full_name: (user.name || safeUsername).slice(0, 100),
        phone: user.phone ? user.phone.slice(0, 24) : null,
        role: user.role === 'admin' ? 'admin' : 'user',
        auth_method: user.authMethod,
        referral_code: (user.referralCode || `JW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 32),
        referred_by_code: user.referredByCode ? user.referredByCode.slice(0, 32) : null,
        avatar_url: user.avatarUrl || null,
        email_verified: user.authMethod === 'email' ? Boolean(user.emailVerified) : true,
        login_count: Math.max(0, Number(user.loginCount) || 0),
        last_login_at: user.lastLoginAt || null,
        last_active_at: user.lastActiveAt || nowIso,
      };

      const { data: existing, error: lookupError } = await client
        .from('profiles')
        .select('id')
        .ilike('email', normalizedEmail)
        .maybeSingle();

      if (!lookupError && existing?.id) {
        profileId = existing.id as string;
        await client
          .from('profiles')
          .update({
            full_name: profilePayload.full_name,
            phone: profilePayload.phone,
            email_verified: profilePayload.email_verified,
            login_count: profilePayload.login_count,
            last_login_at: profilePayload.last_login_at,
            last_active_at: profilePayload.last_active_at,
          })
          .eq('id', profileId);
      } else {
        const { data: inserted, error: insertError } = await client
          .from('profiles')
          .insert(profilePayload)
          .select('id')
          .single();

        if (!insertError && inserted?.id) {
          profileId = inserted.id as string;
        } else if (insertError?.code === '23505') {
          // Retry with a unique username suffix if the handle is already taken in Supabase.
          const uniqueSuffix = crypto.randomBytes(2).toString('hex');
          const { data: retryRow } = await client
            .from('profiles')
            .insert({
              ...profilePayload,
              username: `${safeUsername.slice(0, 25)}_${uniqueSuffix}`,
            })
            .select('id')
            .maybeSingle();
          if (retryRow?.id) {
            profileId = retryRow.id as string;
          }
        }
      }
    }

    const ipHash = ip
      ? crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16)
      : null;

    const { data: activity, error: activityError } = await client
      .from('website_activities')
      .insert({
        user_id: profileId || null,
        username: safeUsername,
        email: hasValidEmail ? normalizedEmail : null,
        user_role: user.role === 'admin' ? 'admin' : 'user',
        action,
        entity_type: 'user',
        entity_id: user.id,
        page_path: '/auth',
        description: description.slice(0, 300),
        metadata: {
          authMethod: user.authMethod,
          emailVerified: user.authMethod === 'email' ? Boolean(user.emailVerified) : true,
          referralCode: user.referralCode || null,
          referredByCode: user.referredByCode || null,
          ...(user.phone ? { phone: user.phone.slice(0, 24) } : {}),
          ...(metadata || {}),
        },
        ip_hash: ipHash,
        user_agent: userAgent ? userAgent.slice(0, 200) : null,
      })
      .select('id')
      .maybeSingle();

    if (activityError) {
      return { synced: false, profileId, reason: activityError.code || 'activity_insert_failed' };
    }

    return {
      synced: true,
      profileId,
      activityId: activity?.id as string | undefined,
    };
  } catch {
    return { synced: false, reason: 'supabase_request_failed' };
  }
}
