import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getSecretKey, getPublishableKey } from "./supabase-keys.ts";

export interface AuthResult {
  success: boolean;
  userId?: string;
  email?: string;
  role?: string;
  error?: string;
}

export interface AdminAuthResult extends AuthResult {
  isAdmin?: boolean;
}

/**
 * Validate JWT using getUser() for reliable token verification
 * 
 * @param req - The incoming request with Authorization header
 * @returns AuthResult with user information or error
 */
export async function validateJWT(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get('Authorization');
  
  if (!authHeader?.startsWith('Bearer ')) {
    return { success: false, error: 'Missing or invalid authorization header' };
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    getPublishableKey(),
    { global: { headers: { Authorization: authHeader } } }
  );

  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error || !user) {
      return { success: false, error: error?.message || 'Invalid token' };
    }

    return {
      success: true,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Token validation failed' };
  }
}

/**
 * Validate JWT and verify admin role
 * Uses getClaims() for fast token verification, then checks admin role via RPC
 * 
 * @param req - The incoming request with Authorization header
 * @returns AdminAuthResult with admin status
 */
export async function validateAdminJWT(req: Request): Promise<AdminAuthResult> {
  const authResult = await validateJWT(req);
  
  if (!authResult.success || !authResult.userId) {
    return { ...authResult, isAdmin: false };
  }

  // Check admin role using service client
  const serviceClient = getServiceClient();
  const { data: isAdmin, error: roleError } = await serviceClient
    .rpc('check_admin_role_secure', { p_user_id: authResult.userId });

  if (roleError) {
    return { 
      success: false, 
      error: 'Failed to verify admin role',
      userId: authResult.userId,
      isAdmin: false 
    };
  }

  return {
    ...authResult,
    isAdmin: !!isAdmin,
  };
}

/**
 * Get a service role client for admin operations (bypasses RLS)
 * Use with caution - only for operations that require elevated privileges
 */
export function getServiceClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    getSecretKey()
  );
}

/**
 * Get a user-scoped client that respects RLS
 * Uses the provided auth header to scope queries to the authenticated user
 */
export function getUserClient(authHeader: string): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    getPublishableKey(),
    { global: { headers: { Authorization: authHeader } } }
  );
}

/**
 * Create a standard unauthorized response
 */
export function createUnauthorizedResponse(
  error: string,
  corsHeaders: Record<string, string>
): Response {
  return new Response(
    JSON.stringify({ error }),
    { 
      status: 401, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    }
  );
}

/**
 * Create a standard forbidden response
 */
export function createForbiddenResponse(
  error: string,
  corsHeaders: Record<string, string>
): Response {
  return new Response(
    JSON.stringify({ error }),
    { 
      status: 403, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    }
  );
}
