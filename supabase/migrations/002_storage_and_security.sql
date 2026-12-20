-- ============================================================================
-- MyLife OS — Migration 002: Private Storage Buckets & Strict Access Policies
-- ============================================================================
-- Creates private storage buckets (NEVER public) for documents and diary media.
-- All object paths MUST follow: <auth.uid()>/<uuid>-<sanitized-filename>
-- Downloads use short-lived signed URLs generated only for the authenticated owner.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents',
  'documents',
  FALSE,
  15728640, -- 15 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'diary-media',
  'diary-media',
  FALSE,
  5242880, -- 5 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Strict storage RLS policies: users can only read/write inside their own folder (<user_id>/...)
DROP POLICY IF EXISTS "documents_owner_select" ON storage.objects;
CREATE POLICY "documents_owner_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "documents_owner_insert" ON storage.objects;
CREATE POLICY "documents_owner_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "documents_owner_delete" ON storage.objects;
CREATE POLICY "documents_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "diary_media_owner_select" ON storage.objects;
CREATE POLICY "diary_media_owner_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'diary-media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "diary_media_owner_insert" ON storage.objects;
CREATE POLICY "diary_media_owner_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'diary-media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "diary_media_owner_delete" ON storage.objects;
CREATE POLICY "diary_media_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'diary-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Note on Account Deletion:
-- For full deletion of auth.users + storage objects, deploy a Supabase Edge Function
-- using the service role server-side (NEVER in the frontend) that:
--   1. Verifies the caller's JWT.
--   2. Lists & deletes storage objects under `<user_id>/` in `documents` and `diary-media`.
--   3. Calls `supabaseAdmin.auth.admin.deleteUser(user.id)` (cascading all RLS tables).
