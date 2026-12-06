/**
 * Supabase API keys for Edge Functions.
 *
 * The legacy JWT-based keys (SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY) are
 * disabled on the hosted project. The platform injects the new keys as JSON
 * maps in SUPABASE_PUBLISHABLE_KEYS and SUPABASE_SECRET_KEYS ({"default": "sb_..."}).
 *
 * Lookup order:
 *   1. The injected JSON map (hosted project).
 *   2. SB_PUBLISHABLE_KEY / SB_SECRET_KEY, for setting a key by hand
 *      (custom secrets may not start with SUPABASE_).
 *   3. The legacy variables, which `supabase start` still provides locally.
 */

function env(name: string): string | undefined {
  const value = Deno.env.get(name)?.trim();
  return value ? value : undefined;
}

function fromKeyset(name: string, prefix: string): string | undefined {
  const raw = env(name);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const values = [parsed.default, ...Object.values(parsed)];
      const key = values.find((v) => typeof v === 'string' && v.trim().startsWith(prefix));
      if (typeof key === 'string') return key.trim();
    }
  } catch {
    // Not JSON: ignore and fall through.
  }
  return undefined;
}

/** Key that respects Row Level Security. Use with a user's Authorization header. */
export function getPublishableKey(): string {
  const key =
    fromKeyset('SUPABASE_PUBLISHABLE_KEYS', 'sb_publishable_') ??
    env('SB_PUBLISHABLE_KEY') ??
    env('SUPABASE_ANON_KEY');
  if (!key) {
    throw new Error('No Supabase publishable key: set SUPABASE_PUBLISHABLE_KEYS or SB_PUBLISHABLE_KEY');
  }
  return key;
}

/** Key that bypasses Row Level Security. Server-side only. */
export function getSecretKey(): string {
  const key =
    fromKeyset('SUPABASE_SECRET_KEYS', 'sb_secret_') ??
    env('SB_SECRET_KEY') ??
    env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) {
    throw new Error('No Supabase secret key: set SUPABASE_SECRET_KEYS or SB_SECRET_KEY');
  }
  return key;
}
