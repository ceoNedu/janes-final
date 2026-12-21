import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Strips trailing `/rest/v1` (if a user pastes the PostgREST URL instead of the project base URL)
 * and ensures only valid http(s) URLs are accepted.
 */
export function normalizeSupabaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
  if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?(\/.*)?$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const supabasePublishableKey = String(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
).trim();

export const isSupabaseClientConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient | null = isSupabaseClientConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
