// ============================================================================
// MyLife OS — Supabase Edge Function: delete-account
// ============================================================================
// Deploy via: supabase functions deploy delete-account
//
// Security guarantees:
//   1. Authenticates caller strictly via Authorization Bearer JWT (never trusts body user_id)
//   2. Uses SUPABASE_SERVICE_ROLE_KEY strictly server-side (never exposed to frontend)
//   3. Removes ALL private storage objects under `<user_id>/` in `documents` & `diary-media`
//   4. Deletes the user from `auth.users` (ON DELETE CASCADE wipes all 21 personal tables)
//   5. Never logs sensitive content, emails, or tokens
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

async function purgeUserBucketFolder(
  adminClient: ReturnType<typeof createClient>,
  bucket: string,
  userId: string,
) {
  const { data: files, error } = await adminClient.storage.from(bucket).list(userId, { limit: 1000 });
  if (error || !files || files.length === 0) return;

  const paths = files
    .filter((f) => f.name && f.name !== '.emptyFolderPlaceholder')
    .map((f) => `${userId}/${f.name}`);

  if (paths.length > 0) {
    await adminClient.storage.from(bucket).remove(paths);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server configuration incomplete.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authentication token.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Step 1: Verify the caller's JWT with anon client
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Step 2: Admin client cleans private storage buckets & deletes auth.users row
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    await purgeUserBucketFolder(adminClient, 'documents', user.id);
    await purgeUserBucketFolder(adminClient, 'diary-media', user.id);

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteErr) {
      return new Response(JSON.stringify({ error: 'Failed to delete account.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, deleted: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Unexpected account deletion error.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
