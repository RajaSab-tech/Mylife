// ============================================================================
// MyLife OS — Supabase Edge Function: resolve-username
// ============================================================================
// Allows signing in with either a username (e.g. "AdminRaja" or "friend1")
// OR an email address without exposing the full profiles table publicly.
// Returns generic errors and supports optional role scoping ('admin' | 'candidate').
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => ({}));
  const identifier = String(body?.identifier ?? '').trim();
  const expectedRole = body?.role === 'admin' ? 'admin' : body?.role === 'candidate' ? 'candidate' : null;

  if (!identifier) {
    return new Response(JSON.stringify({ error: 'Invalid credentials.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let query = admin.from('profiles').select('email, role, account_status').ilike('username', identifier);
  if (expectedRole) query = query.eq('role', expectedRole);

  const { data } = await query.maybeSingle();
  if (!data || !data.email) {
    // Generic message prevents username enumeration
    return new Response(JSON.stringify({ error: 'Invalid credentials.' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (data.account_status !== 'active') {
    return new Response(JSON.stringify({ error: 'This account is currently inactive. Contact the administrator.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ email: data.email }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
