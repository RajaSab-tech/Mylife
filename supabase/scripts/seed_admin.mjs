/**
 * MyLife OS — Secure Server-Side Initial Admin Setup Script
 *
 * Creates the initial administrator account strictly server-side using Supabase Auth Admin API.
 * NEVER hardcode credentials in frontend code or commit them to git!
 *
 * Usage (PowerShell):
 *   $env:VITE_SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
 *   $env:ADMIN_USERNAME="AdminRaja"
 *   $env:ADMIN_EMAIL="admin@yourdomain.com"
 *   $env:ADMIN_TEMP_PASSWORD="<your-temporary-password>"
 *   node supabase/scripts/seed_admin.mjs
 *
 * Security behavior:
 *   - Stores password strictly hashed inside Supabase Auth (never plaintext in DB)
 *   - Sets role = 'admin' in both auth.app_metadata and public.profiles
 *   - Forces must_change_password = TRUE so admin must change temp password on first login
 */

import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const username = process.env.ADMIN_USERNAME;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_TEMP_PASSWORD;

if (!url || !serviceKey || !username || !email || !password) {
  console.error('Missing required env vars: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_TEMP_PASSWORD');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'admin' },
    user_metadata: { full_name: username, username },
  });

  if (error) {
    console.error('Failed to create admin user:', error.message);
    process.exit(1);
  }

  const userId = created.user.id;
  const { error: profErr } = await admin
    .from('profiles')
    .upsert({
      id: userId,
      email,
      full_name: username,
      username,
      role: 'admin',
      account_status: 'active',
      must_change_password: true,
    });

  if (profErr) {
    console.error('Admin auth user created, but profile update failed:', profErr.message);
    process.exit(1);
  }

  console.log(`Initial admin "${username}" provisioned successfully.`);
  console.log('must_change_password = true -> Admin will be forced to change password on first login.');
}

main();
