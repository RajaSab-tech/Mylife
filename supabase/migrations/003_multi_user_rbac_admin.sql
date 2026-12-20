-- ============================================================================
-- MyLife OS — Migration 003: Multi-User RBAC, Admin Management & Login Audit
-- ============================================================================
-- Security Architecture:
--   1. Roles ('admin' | 'candidate') stored in public.profiles & auth app_metadata.
--      NEVER stored in user_metadata (which users can edit!).
--   2. Trigger prevents any user from escalating their own role, status,
--      or bypassing must_change_password via the REST API.
--   3. Admin gets SELECT access to account-level metadata in profiles & login_activity ONLY.
--      Admin has ZERO RLS access to candidates' diary_entries, notes, expenses,
--      tasks, attendance, internship_logs, goals, or private documents.
--   4. No plaintext passwords are ever stored in any application table.
-- ============================================================================

-- 1. Extend profiles table with RBAC & candidate account fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'candidate'
    CHECK (role IN ('admin', 'candidate')),
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'disabled', 'suspended')),
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '' CHECK (char_length(phone) <= 30),
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- Unique case-insensitive index on username (allows NULL for legacy profiles until filled)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (LOWER(username))
  WHERE username IS NOT NULL AND username <> '';

-- 2. Private schema helper to check admin role safely (avoids RLS recursion & keeps helper unexposed)
CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
      AND account_status = 'active'
  );
$$;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;
REVOKE EXECUTE ON FUNCTION app_private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO authenticated;

-- 3. Prevent self-escalation of role, account_status, or must_change_password
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / server-side admin operations
  IF current_setting('role', TRUE) = 'service_role' OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  -- Block ordinary users from altering protected RBAC columns
  IF NOT app_private.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified by user.';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
      RAISE EXCEPTION 'Unauthorized: account_status cannot be modified by user.';
    END IF;
    IF NEW.must_change_password IS DISTINCT FROM OLD.must_change_password THEN
      RAISE EXCEPTION 'Unauthorized: must_change_password must be cleared by password change flow.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 4. Update handle_new_user() so ALL self-registered accounts are ALWAYS 'candidate'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  raw_username TEXT;
BEGIN
  raw_username := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data ->> 'username', '')), '');

  -- Force role = 'candidate' on public signup; admin must be provisioned server-side!
  INSERT INTO public.profiles (id, email, full_name, username, role, account_status, phone, date_of_birth, terms_accepted_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    raw_username,
    'candidate',
    'active',
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    CASE
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'date_of_birth', '') ~ '^\d{4}-\d{2}-\d{2}$'
        THEN (NEW.raw_user_meta_data ->> 'date_of_birth')::date
      ELSE NULL
    END,
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 5. Profiles RLS — Users see own profile; Admins can list/manage account metadata ONLY
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR app_private.is_admin());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR app_private.is_admin())
  WITH CHECK ((SELECT auth.uid()) = id OR app_private.is_admin());

-- 6. Safe public username availability check (returns boolean only — zero PII leak!)
CREATE OR REPLACE FUNCTION public.is_username_available(candidate_username TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE LOWER(username) = LOWER(TRIM(candidate_username))
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_username_available(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(TEXT) TO anon, authenticated;

-- 7. Login & Security Activity Audit Table (No passwords, tokens, or diary content!)
CREATE TABLE IF NOT EXISTS public.login_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  identifier TEXT DEFAULT '' CHECK (char_length(identifier) <= 120),
  role TEXT DEFAULT 'candidate' CHECK (role IN ('admin', 'candidate', 'unknown')),
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failed', 'logout', 'password_changed', 'status_changed')),
  note TEXT DEFAULT '' CHECK (char_length(note) <= 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_activity_created ON public.login_activity (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_activity_user ON public.login_activity (user_id, created_at DESC);

ALTER TABLE public.login_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "login_activity_select_own_or_admin" ON public.login_activity;
CREATE POLICY "login_activity_select_own_or_admin" ON public.login_activity
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id OR app_private.is_admin());

DROP POLICY IF EXISTS "login_activity_insert_own" ON public.login_activity;
CREATE POLICY "login_activity_insert_own" ON public.login_activity
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 8. Explicit comment documenting privacy boundary
COMMENT ON TABLE public.diary_entries IS 'PRIVATE: Accessible strictly by owner auth.uid(). Admin role intentionally has NO policy access.';
COMMENT ON TABLE public.notes IS 'PRIVATE: Accessible strictly by owner auth.uid(). Admin role intentionally has NO policy access.';
COMMENT ON TABLE public.expenses IS 'PRIVATE: Accessible strictly by owner auth.uid(). Admin role intentionally has NO policy access.';
COMMENT ON TABLE public.documents IS 'PRIVATE: Accessible strictly by owner auth.uid(). Admin role intentionally has NO policy access.';
