-- ============================================================================
-- MyLife OS — Migration 005: Advanced Admin User Management & Audit Trail
-- ============================================================================
-- Adds:
--   1. Suspicious-account flagging columns on public.profiles
--   2. is_primary_admin flag + deletion protection trigger (prevents deleting primary admin)
--   3. Append-only public.admin_audit_logs table (NEVER stores passwords, tokens, or private content)
--   4. Zero relaxation of privacy boundary: admin STILL has NO RLS access to
--      diary_entries, notes, expenses, documents, tasks, habits, or internship_logs.
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_flagged_suspicious BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS flag_reason TEXT DEFAULT '' CHECK (char_length(flag_reason) <= 300),
  ADD COLUMN IF NOT EXISTS is_primary_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- Protect primary admin account (AdminRaja) from accidental deletion/demotion
UPDATE public.profiles
SET is_primary_admin = TRUE
WHERE LOWER(username) = 'adminraja' AND role = 'admin';

CREATE OR REPLACE FUNCTION public.protect_primary_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.is_primary_admin THEN
    RAISE EXCEPTION 'Protected: Primary administrator account cannot be deleted.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.is_primary_admin THEN
    IF NEW.role <> 'admin' OR NEW.account_status <> 'active' OR NEW.is_primary_admin = FALSE THEN
      RAISE EXCEPTION 'Protected: Primary administrator cannot be demoted or disabled.';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.protect_primary_admin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_primary_admin ON public.profiles;
CREATE TRIGGER trg_protect_primary_admin
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_primary_admin();

-- Block ordinary users from clearing their own suspicious flag
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', TRUE) = 'service_role' OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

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
    IF NEW.is_flagged_suspicious IS DISTINCT FROM OLD.is_flagged_suspicious
       OR NEW.flag_reason IS DISTINCT FROM OLD.flag_reason
       OR NEW.is_primary_admin IS DISTINCT FROM OLD.is_primary_admin THEN
      RAISE EXCEPTION 'Unauthorized: administrative flag columns cannot be modified by user.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;

-- Append-only Administrative Audit Log
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_username TEXT NOT NULL DEFAULT '',
  target_user_id UUID,
  target_identifier TEXT NOT NULL DEFAULT '' CHECK (char_length(target_identifier) <= 200),
  action TEXT NOT NULL CHECK (char_length(action) <= 80),
  result TEXT NOT NULL CHECK (result IN ('success', 'failed', 'blocked')),
  details TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 400),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON public.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_target ON public.admin_audit_logs (target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_admin_id ON public.admin_audit_logs (admin_id);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_select_admin" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_select_admin" ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (app_private.is_admin());

DROP POLICY IF EXISTS "admin_audit_insert_admin" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_insert_admin" ON public.admin_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (app_private.is_admin());

COMMENT ON TABLE public.admin_audit_logs IS 'Append-only audit trail for administrative actions. Never stores passwords, tokens, or private user content.';
