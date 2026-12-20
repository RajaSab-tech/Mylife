CREATE INDEX IF NOT EXISTS idx_attendance_records_subject_id ON public.attendance_records (subject_id);
CREATE INDEX IF NOT EXISTS idx_goal_milestones_user_id ON public.goal_milestones (user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_subject_id ON public.study_sessions (subject_id);
CREATE INDEX IF NOT EXISTS idx_study_topics_user_id ON public.study_topics (user_id);
CREATE INDEX IF NOT EXISTS idx_subtasks_user_id ON public.subtasks (user_id);
