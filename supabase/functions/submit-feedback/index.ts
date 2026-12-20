import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_CATEGORIES = new Set([
  'Bug Report',
  'Feature Request',
  'UI/Design Suggestion',
  'Performance Issue',
  'General Feedback',
]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return json({ error: 'Server misconfigured' }, 500);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. STRICT backend enforcement of Admin ON/OFF Feedback setting!
  const { data: cfg } = await admin
    .from('app_settings')
    .select('feedback_enabled')
    .eq('id', 1)
    .single();

  if (!cfg || !cfg.feedback_enabled) {
    return json({ error: 'Feedback submissions are currently disabled by the administrator.' }, 403);
  }

  const body = await req.json().catch(() => ({}));

  // 2. Honeypot spam protection (must stay empty)
  if (body?.website && String(body.website).trim().length > 0) {
    return json({ ok: true }); // Silently drop bots
  }

  // 3. Per-client rate limiting (hashed IP, max 5 submissions per 10 minutes)
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip') ||
    'unknown';
  const clientHash = await sha256Hex(`mylife-feedback:${ip}`);
  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const { count } = await admin
    .from('feedback_rate_limits')
    .select('id', { count: 'exact', head: true })
    .eq('client_hash', clientHash)
    .gte('created_at', tenMinAgo);

  if ((count ?? 0) >= 5) {
    return json({ error: 'Too many feedback submissions. Please try again in a few minutes.' }, 429);
  }

  // 4. Validate inputs
  const name = String(body?.name ?? '').trim().slice(0, 120);
  const email = String(body?.email ?? '').trim().slice(0, 255);
  const category = String(body?.category ?? 'General Feedback').trim();
  const message = String(body?.message ?? '').trim();

  if (!VALID_CATEGORIES.has(category)) {
    return json({ error: 'Please select a valid feedback category.' }, 400);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Please enter a valid email address.' }, 400);
  }
  if (!message || message.length < 3 || message.length > 4000) {
    return json({ error: 'Feedback message must be between 3 and 4000 characters.' }, 400);
  }

  // 5. Optional screenshot attachment (validated base64 image -> PRIVATE bucket)
  let attachmentPath: string | null = null;
  if (body?.attachment_base64 && body?.attachment_mime) {
    const mime = String(body.attachment_mime);
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(mime)) {
      return json({ error: 'Only PNG, JPG, or WEBP screenshots are allowed.' }, 400);
    }
    const rawB64 = String(body.attachment_base64).replace(/^data:image\/\w+;base64,/, '');
    const binary = Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0));
    if (binary.byteLength > 3 * 1024 * 1024) {
      return json({ error: 'Screenshot must be under 3 MB.' }, 400);
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage
      .from('feedback-attachments')
      .upload(path, binary, { contentType: mime, upsert: false });
    if (!upErr) attachmentPath = path;
  }

  // 6. Store feedback + rate-limit record
  const { error: insErr } = await admin.from('feedback_submissions').insert({
    name,
    email,
    category,
    message,
    attachment_path: attachmentPath,
    status: 'New',
  });
  if (insErr) {
    return json({ error: 'Could not save feedback. Please try again.' }, 500);
  }

  await admin.from('feedback_rate_limits').insert({ client_hash: clientHash });
  // Best-effort cleanup of old rate-limit rows older than 1 day
  await admin
    .from('feedback_rate_limits')
    .delete()
    .lt('created_at', new Date(Date.now() - 86_400_000).toISOString());

  return json({
    ok: true,
    message: 'Thank you for your feedback! Your response has been submitted successfully.',
  });
});
