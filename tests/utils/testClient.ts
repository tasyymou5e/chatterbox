import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

// Use environment variables with fallback for backwards compatibility
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://lxuqfgbukrrickanmmic.supabase.co";
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_u8IZC50r5OU-Ws2Pu_arqQ_cz-nWogs";

// Service role key should be set in environment variables for tests
// Secret key (sb_secret_...). SUPABASE_SERVICE_ROLE_KEY is still read for a local stack.
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

/**
 * Create an anonymous Supabase client (no authentication)
 */
export function getAnonClient(): SupabaseClient<Database> {
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
}

/**
 * Create a Supabase client with service role privileges
 * WARNING: This bypasses RLS - only use for test setup/cleanup
 */
export function getServiceRoleClient(): SupabaseClient<Database> {
  if (!SUPABASE_SECRET_KEY) {
    throw new Error('SUPABASE_SECRET_KEY not set in environment');
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Create an authenticated Supabase client for a specific user
 * This simulates a logged-in user and will respect RLS policies
 */
export function getClientForUser(accessToken: string): SupabaseClient<Database> {
  const client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  // Set the session manually
  client.auth.setSession({
    access_token: accessToken,
    refresh_token: 'test-refresh-token',
  });
  
  return client;
}

/**
 * Sign in a test user and return authenticated client
 */
export async function signInTestUser(
  email: string,
  password: string
): Promise<{ client: SupabaseClient<Database>; userId: string; accessToken: string }> {
  const client = getAnonClient();
  
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  
  if (error || !data.session) {
    throw new Error(`Failed to sign in test user: ${error?.message}`);
  }
  
  return {
    client: getClientForUser(data.session.access_token),
    userId: data.user.id,
    accessToken: data.session.access_token,
  };
}
