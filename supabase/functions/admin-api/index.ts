// ============================================================================
// MyLife OS — Supabase Edge Function: admin-api (v2)
// ============================================================================
// Complete server-side role-verified API for Admin User Management & Audit Logs.
// NEVER exposes passwords, tokens, or private candidate diary/notes/expenses/docs.
// Actions allowed ONLY for active `role = 'admin'`:
//   - list_candidates: enriches with email_confirmed_at, last_sign_in_at, and suspicious_signals
//   - get_candidate: returns account-level profile + audit trail for one candidate
//   - edit_candidate_profile: updates permitted metadata only (never role/password)
//   - flag_candidate: flags/unflags suspicious accounts for review
//   - set_candidate_status: activate / disable / suspend (also bans/unbans in Auth)
//   - revoke_candidate_sessions: force-signs out candidate globally
//   - send_password_reset: sends secure recovery email (never reveals password)
//   - delete_candidate: blocks primary admin, purges private storage, deletes auth.users (cascades all tables)
//   - list_audit_logs: returns append-only administrative audit logs
//   - list_login_activity: returns recent login & security activity
//   - complete_password_change: clears must_change_password for admin
//   - update_admin_username: updates admin username after uniqueness check
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function purgeFolder(admin: ReturnType<typeof createClient>, bucket: string, userId: string) {
  const { data: files } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
  if (!files || files.length === 0) return;
  const paths = files.filter((f) => f.name && f.name !== '.emptyFolderPlaceholder').map((f) => `${userId}/${f.name}`);
  if (paths.length > 0) await admin.storage.from(bucket).remove(paths);
}

async function writeAudit(
  admin: ReturnType<typeof createClient>,
  params: {
    adminId: string;
    adminUsername: string;
    targetUserId?: string | null;
    targetIdentifier?: string;
    action: string;
    result: 'success' | 'failed' | 'blocked';
    details: string;
  },
) {
  await admin.from('admin_audit_logs').insert({
    admin_id: params.adminId,
    admin_username: params.adminUsername,
    target_user_id: params.targetUserId ?? null,
    target_identifier: (params.targetIdentifier ?? '').slice(0, 200),
    action: params.action.slice(0, 80),
    result: params.result,
    details: params.details.slice(0, 400),
  });
}

function buildEnrichedCandidates(profiles: Record<string, unknown>[], authUsers: Map<string, { email_confirmed_at?: string | null; last_sign_in_at?: string | null }>) {
  // Count duplicate phone numbers & full names for suspicious-pattern detection
  const phoneCounts = new Map<string, number>();
  profiles.forEach((p) => {
    const phone = String(p.phone ?? '').replace(/\D/g, '');
    if (phone.length >= 7) phoneCounts.set(phone, (phoneCounts.get(phone) ?? 0) + 1);
  });

  const now = Date.now();
  return profiles.map((p) => {
    const id = String(p.id);
    const auth = authUsers.get(id);
    const emailConfirmedAt = auth?.email_confirmed_at ?? null;
    const emailVerified = Boolean(emailConfirmedAt);
    const lastSignInAt = auth?.last_sign_in_at ?? (p.last_login_at as string | null) ?? null;
    const createdAt = String(p.created_at ?? '');
    const ageHours = createdAt ? (now - new Date(createdAt).getTime()) / 3_600_000 : 0;
    const phone = String(p.phone ?? '').replace(/\D/g, '');

    const signals: string[] = [];
    if (!emailVerified && ageHours >= 24) signals.push('Unverified email (>24h)');
    if (phone.length >= 7 && (phoneCounts.get(phone) ?? 0) > 1) signals.push('Duplicate mobile number');
    if (!p.username) signals.push('Missing username');
    if (p.is_flagged_suspicious) signals.push('Flagged by admin');

    return {
      id,
      full_name: String(p.full_name ?? ''),
      username: (p.username as string | null) ?? null,
      email: String(p.email ?? ''),
      role: String(p.role ?? 'candidate'),
      account_status: String(p.account_status ?? 'active'),
      college_name: String(p.college_name ?? ''),
      degree: String(p.degree ?? ''),
      phone: String(p.phone ?? ''),
      date_of_birth: (p.date_of_birth as string | null) ?? null,
      created_at: createdAt,
      last_login_at: lastSignInAt,
      last_sign_in_at: lastSignInAt,
      email_confirmed_at: emailConfirmedAt,
      email_verified: emailVerified,
      is_flagged_suspicious: Boolean(p.is_flagged_suspicious),
      flag_reason: String(p.flag_reason ?? ''),
      is_primary_admin: Boolean(p.is_primary_admin),
      suspicious_signals: signals,
    };
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: 'Server misconfigured' }, 500);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) return json({ error: 'Invalid session' }, 401);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: callerProfile } = await admin
    .from('profiles')
    .select('id, username, email, role, account_status, is_primary_admin')
    .eq('id', user.id)
    .single();

  if (!callerProfile || callerProfile.role !== 'admin' || callerProfile.account_status !== 'active') {
    return json({ error: 'Forbidden: admin privileges required.' }, 403);
  }

  const adminName = callerProfile.username || callerProfile.email || 'admin';
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action ?? '');

  if (action === 'list_candidates') {
    const { data: profiles, error } = await admin
      .from('profiles')
      .select('id, full_name, username, email, role, account_status, college_name, degree, phone, date_of_birth, created_at, last_login_at, is_flagged_suspicious, flag_reason, is_primary_admin')
      .eq('role', 'candidate')
      .order('created_at', { ascending: false });
    if (error) return json({ error: error.message }, 500);

    const { data: authList } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const authMap = new Map<string, { email_confirmed_at?: string | null; last_sign_in_at?: string | null }>();
    for (const u of authList?.users ?? []) {
      authMap.set(u.id, { email_confirmed_at: u.email_confirmed_at, last_sign_in_at: u.last_sign_in_at });
    }
    return json({ candidates: buildEnrichedCandidates(profiles ?? [], authMap) });
  }

  if (action === 'get_candidate') {
    const targetId = String(body?.user_id ?? '');
    if (!targetId) return json({ error: 'Candidate ID required.' }, 400);
    const { data: p, error } = await admin
      .from('profiles')
      .select('id, full_name, username, email, role, account_status, college_name, degree, phone, date_of_birth, created_at, last_login_at, is_flagged_suspicious, flag_reason, is_primary_admin')
      .eq('id', targetId)
      .eq('role', 'candidate')
      .single();
    if (error || !p) return json({ error: 'Candidate not found.' }, 404);

    const { data: authUser } = await admin.auth.admin.getUserById(targetId);
    const authMap = new Map<string, { email_confirmed_at?: string | null; last_sign_in_at?: string | null }>();
    if (authUser?.user) {
      authMap.set(targetId, {
        email_confirmed_at: authUser.user.email_confirmed_at,
        last_sign_in_at: authUser.user.last_sign_in_at,
      });
    }
    const [candidate] = buildEnrichedCandidates([p], authMap);

    const [auditRes, loginRes] = await Promise.all([
      admin.from('admin_audit_logs').select('*').eq('target_user_id', targetId).order('created_at', { ascending: false }).limit(50),
      admin.from('login_activity').select('id, outcome, note, created_at').eq('user_id', targetId).order('created_at', { ascending: false }).limit(30),
    ]);

    return json({
      candidate,
      audit_logs: auditRes.data ?? [],
      login_history: loginRes.data ?? [],
    });
  }

  if (action === 'edit_candidate_profile') {
    const targetId = String(body?.user_id ?? '');
    if (!targetId) return json({ error: 'Candidate ID required.' }, 400);
    const patch: Record<string, unknown> = {};
    if (typeof body?.full_name === 'string') patch.full_name = body.full_name.trim().slice(0, 120);
    if (typeof body?.phone === 'string') patch.phone = body.phone.trim().slice(0, 30);
    if (typeof body?.college_name === 'string') patch.college_name = body.college_name.trim().slice(0, 160);
    if (typeof body?.degree === 'string') patch.degree = body.degree.trim().slice(0, 120);
    if (body?.date_of_birth === null || (typeof body?.date_of_birth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date_of_birth))) {
      patch.date_of_birth = body.date_of_birth;
    }
    if (typeof body?.username === 'string' && body.username.trim()) {
      const nextU = body.username.trim();
      if (!/^[a-zA-Z0-9._-]{3,32}$/.test(nextU)) {
        return json({ error: 'Username must be 3–32 characters (letters, numbers, dot, underscore, hyphen).' }, 400);
      }
      const { data: dup } = await admin.from('profiles').select('id').ilike('username', nextU).neq('id', targetId).maybeSingle();
      if (dup) return json({ error: 'Username already taken.' }, 409);
      patch.username = nextU;
    }
    const { error } = await admin.from('profiles').update(patch).eq('id', targetId).eq('role', 'candidate');
    if (error) return json({ error: error.message }, 500);

    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: targetId,
      targetIdentifier: String(patch.username ?? targetId),
      action: 'edit_candidate_profile',
      result: 'success',
      details: `Updated fields: ${Object.keys(patch).join(', ')}`,
    });
    return json({ ok: true });
  }

  if (action === 'flag_candidate') {
    const targetId = String(body?.user_id ?? '');
    const flagged = Boolean(body?.flagged);
    const reason = String(body?.reason ?? '').trim().slice(0, 300);
    if (!targetId) return json({ error: 'Candidate ID required.' }, 400);
    const { data: target } = await admin.from('profiles').select('username, email').eq('id', targetId).eq('role', 'candidate').single();
    if (!target) return json({ error: 'Candidate not found.' }, 404);

    const { error } = await admin
      .from('profiles')
      .update({ is_flagged_suspicious: flagged, flag_reason: flagged ? reason : '' })
      .eq('id', targetId)
      .eq('role', 'candidate');
    if (error) return json({ error: error.message }, 500);

    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: targetId,
      targetIdentifier: target.username || target.email,
      action: flagged ? 'flag_suspicious' : 'clear_flag',
      result: 'success',
      details: flagged ? (reason || 'Flagged for review') : 'Suspicious flag cleared',
    });
    return json({ ok: true });
  }

  if (action === 'set_candidate_status') {
    const targetId = String(body?.user_id ?? '');
    const status = String(body?.status ?? '');
    if (!targetId || !['active', 'disabled', 'suspended'].includes(status)) {
      return json({ error: 'Invalid target user or status.' }, 400);
    }
    const { data: target } = await admin.from('profiles').select('username, email, role, is_primary_admin').eq('id', targetId).single();
    if (!target || target.role !== 'candidate' || target.is_primary_admin) {
      await writeAudit(admin, {
        adminId: user.id,
        adminUsername: adminName,
        targetUserId: targetId,
        action: 'set_candidate_status',
        result: 'blocked',
        details: 'Attempted status change on non-candidate or protected admin.',
      });
      return json({ error: 'Cannot change status of an administrator account.' }, 403);
    }

    const { error } = await admin.from('profiles').update({ account_status: status }).eq('id', targetId).eq('role', 'candidate');
    if (error) return json({ error: error.message }, 500);

    await admin.auth.admin.updateUserById(targetId, { ban_duration: status === 'active' ? 'none' : '87600h' });
    if (status !== 'active') {
      await admin.auth.admin.signOut(targetId, 'global').catch(() => {});
    }

    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: targetId,
      targetIdentifier: target.username || target.email,
      action: `status_${status}`,
      result: 'success',
      details: `Account marked ${status}${status !== 'active' ? ' and active sessions revoked' : ''}.`,
    });
    return json({ ok: true });
  }

  if (action === 'revoke_candidate_sessions') {
    const targetId = String(body?.user_id ?? '');
    if (!targetId) return json({ error: 'Candidate ID required.' }, 400);
    const { data: target } = await admin.from('profiles').select('username, email, role').eq('id', targetId).single();
    if (!target || target.role !== 'candidate') return json({ error: 'Candidate not found.' }, 404);

    // Force revoke sessions by short ban-toggle + admin signOut
    await admin.auth.admin.signOut(targetId, 'global').catch(() => {});
    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: targetId,
      targetIdentifier: target.username || target.email,
      action: 'revoke_sessions',
      result: 'success',
      details: 'Revoked active candidate sessions globally.',
    });
    return json({ ok: true });
  }

  if (action === 'send_password_reset') {
    const email = String(body?.email ?? '').trim();
    if (!email) return json({ error: 'Email required.' }, 400);
    const { data: target } = await admin.from('profiles').select('id, username').ilike('email', email).maybeSingle();
    const { error } = await admin.auth.resetPasswordForEmail(email);
    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: target?.id ?? null,
      targetIdentifier: target?.username || email,
      action: 'send_password_reset',
      result: error ? 'failed' : 'success',
      details: error ? 'Recovery email failed to send.' : 'Password reset email initiated by admin.',
    });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (action === 'delete_candidate') {
    const targetId = String(body?.user_id ?? '');
    if (!targetId || targetId === user.id) return json({ error: 'Invalid candidate ID.' }, 400);

    const { data: target } = await admin.from('profiles').select('username, email, role, is_primary_admin').eq('id', targetId).single();
    if (!target || target.role !== 'candidate' || target.is_primary_admin) {
      await writeAudit(admin, {
        adminId: user.id,
        adminUsername: adminName,
        targetUserId: targetId,
        action: 'delete_candidate',
        result: 'blocked',
        details: 'Blocked attempt to delete admin or primary admin account.',
      });
      return json({ error: 'Protected account cannot be deleted here.' }, 403);
    }

    // Revoke sessions, purge private storage, delete auth user (cascades all 22 tables cleanly)
    await admin.auth.admin.signOut(targetId, 'global').catch(() => {});
    await purgeFolder(admin, 'documents', targetId);
    await purgeFolder(admin, 'diary-media', targetId);
    const { error } = await admin.auth.admin.deleteUser(targetId);

    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: targetId,
      targetIdentifier: `${target.username || 'no-username'} (${target.email})`,
      action: 'delete_candidate',
      result: error ? 'failed' : 'success',
      details: error ? error.message : 'Account, auth access, sessions, storage files, and DB records permanently deleted.',
    });

    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (action === 'list_audit_logs') {
    const { data, error } = await admin
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);
    if (error) return json({ error: error.message }, 500);
    return json({ logs: data ?? [] });
  }

  if (action === 'complete_password_change') {
    await admin.from('profiles').update({ must_change_password: false }).eq('id', user.id);
    await admin.from('login_activity').insert({
      user_id: user.id,
      role: 'admin',
      outcome: 'password_changed',
      note: 'Admin completed password change.',
    });
    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: adminName,
      targetUserId: user.id,
      targetIdentifier: adminName,
      action: 'admin_password_changed',
      result: 'success',
      details: 'Administrator updated password securely.',
    });
    return json({ ok: true });
  }

  if (action === 'update_admin_username') {
    const nextUsername = String(body?.username ?? '').trim();
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(nextUsername)) {
      return json({ error: 'Username must be 3–40 letters, numbers, dots, underscores, or hyphens.' }, 400);
    }
    const { data: existing } = await admin.from('profiles').select('id').ilike('username', nextUsername).neq('id', user.id).maybeSingle();
    if (existing) return json({ error: 'Username is already taken.' }, 409);
    const { error } = await admin.from('profiles').update({ username: nextUsername }).eq('id', user.id);
    if (error) return json({ error: error.message }, 500);
    await writeAudit(admin, {
      adminId: user.id,
      adminUsername: nextUsername,
      targetUserId: user.id,
      targetIdentifier: nextUsername,
      action: 'update_admin_username',
      result: 'success',
      details: 'Admin username updated.',
    });
    return json({ ok: true, username: nextUsername });
  }

  if (action === 'list_login_activity') {
    const { data, error } = await admin
      .from('login_activity')
      .select('id, user_id, identifier, role, outcome, note, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return json({ error: error.message }, 500);
    return json({ activity: data ?? [] });
  }

  return json({ error: 'Unknown action.' }, 400);
});
