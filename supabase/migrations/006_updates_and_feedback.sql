-- ============================================================================
-- MyLife OS — Migration 006: App Updates & Controlled Feedback System
-- ============================================================================
-- 1. public.app_settings: persistent global config (feedback ON/OFF, version metadata)
-- 2. public.app_releases: admin-managed release history & notes
-- 3. public.feedback_submissions: private feedback storage (Admin read/write ONLY)
-- 4. public.feedback_rate_limits: anonymous rate-limiting buckets (hashed IP only, never raw IP)
-- 5. storage bucket 'feedback-attachments': private, 5 MB max, image MIME allowlist
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  feedback_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  current_version TEXT NOT NULL DEFAULT '1.1.0' CHECK (char_length(current_version) <= 32),
  latest_version TEXT NOT NULL DEFAULT '1.1.0' CHECK (char_length(latest_version) <= 32),
  min_supported_version TEXT NOT NULL DEFAULT '1.0.0' CHECK (char_length(min_supported_version) <= 32),
  release_notes TEXT NOT NULL DEFAULT 'Added automatic safe app updates and Admin-controlled feedback portal.' CHECK (char_length(release_notes) <= 3000),
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id, feedback_enabled, current_version, latest_version, min_supported_version, release_notes)
VALUES (
  1,
  TRUE,
  '1.1.0',
  '1.1.0',
  '1.0.0',
  'Added automatic safe PWA updates (Update Now / Later) and Admin-controlled feedback portal on the welcome screen.'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_settings_public_read" ON public.app_settings;
CREATE POLICY "app_settings_public_read" ON public.app_settings
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "app_settings_admin_update" ON public.app_settings;
CREATE POLICY "app_settings_admin_update" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (app_private.is_admin())
  WITH CHECK (app_private.is_admin());

-- Release History Table
CREATE TABLE IF NOT EXISTS public.app_releases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL CHECK (char_length(version) BETWEEN 1 AND 32),
  release_notes TEXT NOT NULL CHECK (char_length(release_notes) BETWEEN 1 AND 3000),
  min_supported_version TEXT NOT NULL DEFAULT '1.0.0' CHECK (char_length(min_supported_version) <= 32),
  is_latest BOOLEAN NOT NULL DEFAULT TRUE,
  published_by TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_releases (version, release_notes, min_supported_version, is_latest, published_by)
SELECT
  '1.1.0',
  'Automatic safe PWA updates (Update Now / Later), version management, and Admin-controlled Feedback portal on the welcome screen.',
  '1.0.0',
  TRUE,
  'AdminRaja'
WHERE NOT EXISTS (SELECT 1 FROM public.app_releases WHERE version = '1.1.0');

ALTER TABLE public.app_releases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_releases_public_read" ON public.app_releases;
CREATE POLICY "app_releases_public_read" ON public.app_releases
  FOR SELECT TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "app_releases_admin_write" ON public.app_releases;
CREATE POLICY "app_releases_admin_write" ON public.app_releases
  FOR ALL TO authenticated
  USING (app_private.is_admin())
  WITH CHECK (app_private.is_admin());

-- Feedback Submissions Table (STRICT: Admin SELECT/UPDATE/DELETE only; inserts via Edge Function)
CREATE TABLE IF NOT EXISTS public.feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT DEFAULT '' CHECK (char_length(name) <= 120),
  email TEXT DEFAULT '' CHECK (char_length(email) <= 255),
  category TEXT NOT NULL DEFAULT 'General Feedback'
    CHECK (category IN ('Bug Report', 'Feature Request', 'UI/Design Suggestion', 'Performance Issue', 'General Feedback')),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  attachment_path TEXT,
  status TEXT NOT NULL DEFAULT 'New'
    CHECK (status IN ('New', 'Reviewed', 'In Progress', 'Resolved', 'Rejected')),
  admin_notes TEXT NOT NULL DEFAULT '' CHECK (char_length(admin_notes) <= 2000),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_submitted_at ON public.feedback_submissions (submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON public.feedback_submissions (status);
CREATE INDEX IF NOT EXISTS idx_feedback_category ON public.feedback_submissions (category);

ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_submissions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "feedback_admin_select" ON public.feedback_submissions;
CREATE POLICY "feedback_admin_select" ON public.feedback_submissions
  FOR SELECT TO authenticated
  USING (app_private.is_admin());

DROP POLICY IF EXISTS "feedback_admin_update" ON public.feedback_submissions;
CREATE POLICY "feedback_admin_update" ON public.feedback_submissions
  FOR UPDATE TO authenticated
  USING (app_private.is_admin())
  WITH CHECK (app_private.is_admin());

DROP POLICY IF EXISTS "feedback_admin_delete" ON public.feedback_submissions;
CREATE POLICY "feedback_admin_delete" ON public.feedback_submissions
  FOR DELETE TO authenticated
  USING (app_private.is_admin());

-- Hashed IP rate-limit table (server-side service_role only; zero public access!)
CREATE TABLE IF NOT EXISTS public.feedback_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_feedback_rl_hash_time ON public.feedback_rate_limits (client_hash, created_at DESC);
ALTER TABLE public.feedback_rate_limits ENABLE ROW LEVEL SECURITY;
-- Intentionally NO policies for anon/authenticated -> only service_role Edge Function accesses this table.

-- Auto-update updated_at triggers
DROP TRIGGER IF EXISTS set_updated_at ON public.app_settings;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON public.feedback_submissions;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.feedback_submissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Private storage bucket for optional feedback screenshots
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'feedback-attachments',
  'feedback-attachments',
  FALSE,
  5242880, -- 5 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "feedback_attachments_admin_select" ON storage.objects;
CREATE POLICY "feedback_attachments_admin_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'feedback-attachments' AND app_private.is_admin());

DROP POLICY IF EXISTS "feedback_attachments_admin_delete" ON storage.objects;
CREATE POLICY "feedback_attachments_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'feedback-attachments' AND app_private.is_admin());
