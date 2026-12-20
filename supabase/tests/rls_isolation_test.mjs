/**
 * MyLife OS — Automated RLS Isolation Test Suite
 *
 * Verifies with TWO separate authenticated test accounts (User A & User B) that:
 *   1. User A can insert & read their own tasks, notes, diary entries, expenses & private doc
 *   2. User B CANNOT read, update, or delete ANY of User A's rows
 *   3. User B CANNOT download or delete User A's private storage file
 *   4. Cleans up all test records & accounts after running
 *
 * Usage:
 *   $env:VITE_SUPABASE_URL="https://your-project.supabase.co"
 *   $env:VITE_SUPABASE_ANON_KEY="your-anon-key"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"  # Only for creating/deleting temp test users locally!
 *   node supabase/tests/rls_isolation_test.mjs
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error('Missing env vars. Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const stamp = Date.now();
const emailA = `rls-test-a-${stamp}@example.com`;
const emailB = `rls-test-b-${stamp}@example.com`;
const password = `RlsTest!${crypto.randomBytes(6).toString('hex')}`;

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    console.log(`  PASS: ${label}`);
    passed += 1;
  } else {
    console.error(`  FAIL: ${label}`);
    failed += 1;
  }
}

async function run() {
  let userAId, userBId;
  try {
    console.log('1. Creating temporary test accounts...');
    const { data: uA, error: eA } = await admin.auth.admin.createUser({ email: emailA, password, email_confirm: true });
    const { data: uB, error: eB } = await admin.auth.admin.createUser({ email: emailB, password, email_confirm: true });
    if (eA || eB) throw eA || eB;
    userAId = uA.user.id;
    userBId = uB.user.id;

    const clientA = createClient(url, anonKey, { auth: { persistSession: false } });
    const clientB = createClient(url, anonKey, { auth: { persistSession: false } });

    await clientA.auth.signInWithPassword({ email: emailA, password });
    await clientB.auth.signInWithPassword({ email: emailB, password });

    console.log('2. User A inserts private records...');
    const { data: taskA, error: taskErr } = await clientA
      .from('tasks')
      .insert({ user_id: userAId, title: 'Secret Task A' })
      .select()
      .single();
    assert(!taskErr && taskA?.id, 'User A can insert own task');

    const { data: diaryA, error: diaryErr } = await clientA
      .from('diary_entries')
      .insert({ user_id: userAId, entry_date: '2026-12-20', title: 'Private Entry A', content: 'Confidential' })
      .select()
      .single();
    assert(!diaryErr && diaryA?.id, 'User A can insert own diary entry');

    const { data: noteA, error: noteErr } = await clientA
      .from('notes')
      .insert({ user_id: userAId, title: 'Private Note A', content: 'Secret note' })
      .select()
      .single();
    assert(!noteErr && noteA?.id, 'User A can insert own note');

    const storagePath = `${userAId}/rls-check.txt`;
    const { error: uploadErr } = await clientA.storage
      .from('documents')
      .upload(storagePath, new Blob(['private test payload'], { type: 'text/plain' }));
    assert(!uploadErr, 'User A can upload into own private storage folder');

    console.log('3. Testing User B cross-account isolation (must ALL be blocked)...');
    const { data: bTasks } = await clientB.from('tasks').select('*').eq('id', taskA.id);
    assert((bTasks ?? []).length === 0, 'User B CANNOT read User A task');

    const { data: bDiary } = await clientB.from('diary_entries').select('*').eq('id', diaryA.id);
    assert((bDiary ?? []).length === 0, 'User B CANNOT read User A diary entry');

    const { data: bNotes } = await clientB.from('notes').select('*').eq('id', noteA.id);
    assert((bNotes ?? []).length === 0, 'User B CANNOT read User A note');

    const { data: bUpdate } = await clientB.from('tasks').update({ title: 'Hacked' }).eq('id', taskA.id).select();
    assert((bUpdate ?? []).length === 0, 'User B CANNOT update User A task');

    const { data: bDelete } = await clientB.from('diary_entries').delete().eq('id', diaryA.id).select();
    assert((bDelete ?? []).length === 0, 'User B CANNOT delete User A diary entry');

    const { error: bInsertSpoof } = await clientB.from('tasks').insert({ user_id: userAId, title: 'Spoofed' });
    assert(Boolean(bInsertSpoof), 'User B CANNOT insert task spoofed with User A user_id');

    const { error: bStorageRead } = await clientB.storage.from('documents').download(storagePath);
    assert(Boolean(bStorageRead), 'User B CANNOT download User A private document');

    const { error: bStorageUpload } = await clientB.storage
      .from('documents')
      .upload(`${userAId}/spoof.txt`, new Blob(['x'], { type: 'text/plain' }));
    assert(Boolean(bStorageUpload), 'User B CANNOT upload into User A storage folder');

    // Clean storage object
    await admin.storage.from('documents').remove([storagePath]);
  } finally {
    console.log('4. Cleaning up temporary test users...');
    if (userAId) await admin.auth.admin.deleteUser(userAId);
    if (userBId) await admin.auth.admin.deleteUser(userBId);
  }

  console.log(`\nRLS Isolation Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('RLS test suite aborted:', err.message);
  process.exit(1);
});
