-- ============================================================================
-- MyLife OS — Migration 001: Initial Schema, Indexes, Triggers & Strict RLS
-- ============================================================================
-- Run this migration in your Supabase SQL Editor or via Supabase CLI.
-- Every personal table has:
--   - UUID primary key
--   - user_id referencing auth.users(id) ON DELETE CASCADE
--   - created_at & updated_at timestamps with auto-update trigger
--   - Strict Row Level Security (RLS) isolating every user's data
--   - Check constraints & foreign-key integrity
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Auto-update updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Helper macro note: all user-owned tables enforce auth.uid() = user_id

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
  email TEXT NOT NULL DEFAULT '' CHECK (char_length(email) <= 255),
  college_name TEXT DEFAULT '' CHECK (char_length(college_name) <= 160),
  degree TEXT DEFAULT 'B.Tech Final Year' CHECK (char_length(degree) <= 120),
  avatar_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. TASKS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
  category TEXT NOT NULL DEFAULT 'Personal'
    CHECK (category IN ('College', 'Internship', 'Personal', 'Learning', 'Projects', 'Family', 'Other')),
  priority TEXT NOT NULL DEFAULT 'Medium'
    CHECK (priority IN ('High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed')),
  due_date DATE,
  due_time TIME,
  reminder_at TIMESTAMPTZ,
  repeat_rule TEXT NOT NULL DEFAULT 'none'
    CHECK (repeat_rule IN ('none', 'daily', 'weekly', 'monthly')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. SUBTASKS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subtasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 240),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. NOTES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Untitled Note' CHECK (char_length(title) <= 240),
  content TEXT NOT NULL DEFAULT '' CHECK (char_length(content) <= 100000),
  category TEXT NOT NULL DEFAULT 'Personal Ideas'
    CHECK (category IN ('Programming', 'College', 'Internship', 'Interview Preparation', 'Personal Ideas', 'Projects', 'Other')),
  color TEXT NOT NULL DEFAULT '#FFFFFF',
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. DIARY ENTRIES (Supports client-side AES-256-GCM encrypted payload)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.diary_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  title TEXT NOT NULL DEFAULT '' CHECK (char_length(title) <= 240),
  mood TEXT NOT NULL DEFAULT 'calm'
    CHECK (mood IN ('happy', 'calm', 'grateful', 'productive', 'tired', 'stressed', 'sad', 'anxious')),
  is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
  encrypted_payload TEXT,
  content TEXT NOT NULL DEFAULT '' CHECK (char_length(content) <= 100000),
  highlights TEXT NOT NULL DEFAULT '',
  learned TEXT NOT NULL DEFAULT '',
  achievements TEXT NOT NULL DEFAULT '',
  mistakes TEXT NOT NULL DEFAULT '',
  challenges TEXT NOT NULL DEFAULT '',
  gratitude TEXT NOT NULL DEFAULT '',
  tomorrow_plan TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  image_paths TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. HABITS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
  target_per_week INTEGER NOT NULL DEFAULT 7 CHECK (target_per_week BETWEEN 1 AND 7),
  color TEXT NOT NULL DEFAULT '#7C8CF8',
  reminder_time TIME,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. HABIT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT DEFAULT '' CHECK (char_length(note) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (habit_id, log_date)
);

-- ============================================================================
-- 8. SUBJECTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  code TEXT DEFAULT '' CHECK (char_length(code) <= 32),
  faculty_name TEXT DEFAULT '' CHECK (char_length(faculty_name) <= 120),
  target_percentage NUMERIC(5,2) NOT NULL DEFAULT 75.00 CHECK (target_percentage BETWEEN 1 AND 100),
  initial_conducted INTEGER NOT NULL DEFAULT 0 CHECK (initial_conducted >= 0),
  initial_attended INTEGER NOT NULL DEFAULT 0 CHECK (initial_attended >= 0),
  color TEXT NOT NULL DEFAULT '#7C8CF8',
  exam_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (initial_attended <= initial_conducted)
);

-- ============================================================================
-- 9. ATTENDANCE RECORDS (College subjects & optional internship workday)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL DEFAULT 'college' CHECK (record_type IN ('college', 'internship')),
  record_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'leave')),
  note TEXT DEFAULT '' CHECK (char_length(note) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 10. STUDY SESSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic_title TEXT DEFAULT '' CHECK (char_length(topic_title) <= 200),
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
  notes TEXT DEFAULT '' CHECK (char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 11. STUDY TOPICS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  chapter TEXT DEFAULT '' CHECK (char_length(chapter) <= 160),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  kind TEXT NOT NULL DEFAULT 'topic' CHECK (kind IN ('topic', 'assignment', 'exam')),
  due_date DATE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 12. INTERNSHIP DETAILS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.internship_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  company_name TEXT NOT NULL DEFAULT '' CHECK (char_length(company_name) <= 160),
  role TEXT NOT NULL DEFAULT '' CHECK (char_length(role) <= 160),
  mentor_name TEXT DEFAULT '' CHECK (char_length(mentor_name) <= 120),
  mentor_contact TEXT DEFAULT '' CHECK (char_length(mentor_contact) <= 160),
  start_date DATE,
  end_date DATE,
  target_hours_per_day NUMERIC(4,2) NOT NULL DEFAULT 8.00 CHECK (target_hours_per_day BETWEEN 1 AND 24),
  stipend TEXT DEFAULT '' CHECK (char_length(stipend) <= 60),
  notes TEXT DEFAULT '' CHECK (char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 13. INTERNSHIP LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.internship_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  work_completed TEXT NOT NULL DEFAULT '' CHECK (char_length(work_completed) <= 5000),
  tasks_assigned TEXT DEFAULT '' CHECK (char_length(tasks_assigned) <= 2000),
  technologies_used TEXT[] NOT NULL DEFAULT '{}',
  hours_worked NUMERIC(4,2) NOT NULL DEFAULT 0 CHECK (hours_worked BETWEEN 0 AND 24),
  challenges TEXT DEFAULT '' CHECK (char_length(challenges) <= 2000),
  solutions TEXT DEFAULT '' CHECK (char_length(solutions) <= 2000),
  learning_outcomes TEXT DEFAULT '' CHECK (char_length(learning_outcomes) <= 2000),
  next_day_plan TEXT DEFAULT '' CHECK (char_length(next_day_plan) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 14. EVENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT DEFAULT '' CHECK (char_length(description) <= 2000),
  category TEXT NOT NULL DEFAULT 'Personal'
    CHECK (category IN ('College', 'Internship', 'Exams', 'Meetings', 'Personal', 'Birthdays', 'Deadlines')),
  event_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  repeat_rule TEXT NOT NULL DEFAULT 'none'
    CHECK (repeat_rule IN ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  reminder_minutes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 15. EXPENSES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tx_type TEXT NOT NULL CHECK (tx_type IN ('income', 'expense')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  category TEXT NOT NULL DEFAULT 'Other'
    CHECK (category IN ('Food', 'Travel', 'Education', 'Shopping', 'Entertainment', 'Bills', 'Stipend', 'Allowance', 'Freelance', 'Other')),
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 180),
  note TEXT DEFAULT '' CHECK (char_length(note) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 16. GOALS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT DEFAULT '' CHECK (char_length(description) <= 2000),
  category TEXT NOT NULL DEFAULT 'Personal Development'
    CHECK (category IN ('Academic', 'Career', 'Technical Skills', 'Personal Development', 'Financial', 'Health and Fitness')),
  target_date DATE,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 17. GOAL MILESTONES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.goal_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 18. DOCUMENTS (Metadata only — files stored in PRIVATE storage bucket)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  safe_filename TEXT NOT NULL CHECK (char_length(safe_filename) BETWEEN 1 AND 200),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 15728640),
  category TEXT NOT NULL DEFAULT 'Other'
    CHECK (category IN ('Certificates', 'Offer Letters', 'Resumes', 'College Documents', 'IDs & Records', 'Other')),
  description TEXT DEFAULT '' CHECK (char_length(description) <= 1000),
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 19. NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) <= 200),
  body TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 500),
  kind TEXT NOT NULL DEFAULT 'reminder'
    CHECK (kind IN ('task', 'habit', 'event', 'exam', 'study', 'internship', 'security', 'reminder')),
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link_path TEXT DEFAULT '/',
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 20. USER SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) <= 8),
  monthly_budget NUMERIC(12,2) NOT NULL DEFAULT 15000.00 CHECK (monthly_budget >= 0),
  category_budgets JSONB NOT NULL DEFAULT '{}'::jsonb,
  pin_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  pin_hash TEXT,
  pin_salt TEXT,
  auto_lock_minutes INTEGER NOT NULL DEFAULT 10 CHECK (auto_lock_minutes BETWEEN 1 AND 120),
  diary_lock_required BOOLEAN NOT NULL DEFAULT TRUE,
  notification_privacy_mode BOOLEAN NOT NULL DEFAULT TRUE,
  notification_prefs JSONB NOT NULL DEFAULT '{"tasks":true,"habits":true,"events":true,"exams":true,"study":true,"internship":true}'::jsonb,
  dashboard_widgets JSONB NOT NULL DEFAULT '{"quote":true,"tasks":true,"habits":true,"study":true,"attendance":true,"internship":true,"events":true,"notes":true}'::jsonb,
  last_backup_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 21. SECURITY EVENTS AUDIT LOG (Never stores sensitive content)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (char_length(event_type) <= 80),
  summary TEXT NOT NULL CHECK (char_length(summary) <= 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles','tasks','subtasks','notes','diary_entries','habits','habit_logs',
    'subjects','attendance_records','study_sessions','study_topics',
    'internship_details','internship_logs','events','expenses','goals',
    'goal_milestones','documents','notifications','user_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I;', t);
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();',
      t
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- INDEXES FOR FAST USER-SCOPED QUERIES & UNIVERSAL SEARCH
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_tasks_user_due ON public.tasks (user_id, due_date, status);
CREATE INDEX IF NOT EXISTS idx_tasks_tags_gin ON public.tasks USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_tasks_search_fts ON public.tasks USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'')));
CREATE INDEX IF NOT EXISTS idx_subtasks_task ON public.subtasks (task_id, user_id);

CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON public.notes (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_tags_gin ON public.notes USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_notes_search_fts ON public.notes USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content,'')));

CREATE INDEX IF NOT EXISTS idx_diary_user_date ON public.diary_entries (user_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_habits_user ON public.habits (user_id);
CREATE INDEX IF NOT EXISTS idx_habit_logs_user_date ON public.habit_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_subjects_user ON public.subjects (user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON public.attendance_records (user_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date ON public.study_sessions (user_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_study_topics_subject ON public.study_topics (subject_id, user_id);
CREATE INDEX IF NOT EXISTS idx_internship_logs_user_date ON public.internship_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_user_date ON public.events (user_id, event_date);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON public.expenses (user_id, tx_date DESC);
CREATE INDEX IF NOT EXISTS idx_goals_user ON public.goals (user_id);
CREATE INDEX IF NOT EXISTS idx_goal_milestones_goal ON public.goal_milestones (goal_id, user_id);
CREATE INDEX IF NOT EXISTS idx_documents_user ON public.documents (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_tags_gin ON public.documents USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications (user_id, is_read, scheduled_for DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_user ON public.security_events (user_id, created_at DESC);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

-- Revoke direct RPC execution from PUBLIC/anon/authenticated on trigger functions
REVOKE EXECUTE ON FUNCTION public.handle_updated_at() FROM PUBLIC, anon, authenticated;

-- Profiles RLS (uses id = (select auth.uid()), TO authenticated)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);
DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE TO authenticated USING ((select auth.uid()) = id);

-- Standard strict user_id = (select auth.uid()) policies for all personal tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tasks','subtasks','notes','diary_entries','habits','habit_logs',
    'subjects','attendance_records','study_sessions','study_topics',
    'internship_details','internship_logs','events','expenses','goals',
    'goal_milestones','documents','notifications','user_settings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_select_own" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_insert_own" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_update_own" ON public.%I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_delete_own" ON public.%I;', t, t);

    EXECUTE format('CREATE POLICY "%s_select_own" ON public.%I FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);', t, t);
    EXECUTE format('CREATE POLICY "%s_insert_own" ON public.%I FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);', t, t);
    EXECUTE format('CREATE POLICY "%s_update_own" ON public.%I FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);', t, t);
    EXECUTE format('CREATE POLICY "%s_delete_own" ON public.%I FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);', t, t);
  END LOOP;
END;
$$;

-- Security events: append-only + read/delete own (cannot tamper via UPDATE)
DROP POLICY IF EXISTS "security_events_select_own" ON public.security_events;
CREATE POLICY "security_events_select_own" ON public.security_events FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "security_events_insert_own" ON public.security_events;
CREATE POLICY "security_events_insert_own" ON public.security_events FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
DROP POLICY IF EXISTS "security_events_delete_own" ON public.security_events;
CREATE POLICY "security_events_delete_own" ON public.security_events FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- Auto-create profile & settings when a new user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Force RLS even for table owners as defense in depth (service_role bypasses as normal)
ALTER TABLE public.diary_entries FORCE ROW LEVEL SECURITY;
ALTER TABLE public.documents FORCE ROW LEVEL SECURITY;
