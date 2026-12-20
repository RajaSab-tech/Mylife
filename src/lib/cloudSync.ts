/**
 * MyLife OS — Table-Level Supabase Cloud Sync Engine
 * Syncs all user-owned entities with PostgreSQL under strict Row Level Security (RLS).
 * Safe offline behavior: never crashes offline; queues sync flag and retries on reconnect.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AppDataState,
  AttendanceRecord,
  CalendarEvent,
  DiaryEntry,
  Expense,
  Goal,
  Habit,
  HabitLog,
  Note,
  StudySession,
  StudyTopic,
  Subject,
  Task,
  VaultDocument,
} from '@/types';

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastSyncedAt: string | null;
  message?: string;
}

/** Pull all user-owned records from Supabase (RLS automatically scopes to auth.uid()). */
export async function pullCloudState(
  supabase: SupabaseClient,
  userId: string,
): Promise<Partial<AppDataState>> {
  const [
    profileRes,
    settingsRes,
    tasksRes,
    subtasksRes,
    notesRes,
    diaryRes,
    habitsRes,
    habitLogsRes,
    subjectsRes,
    attendanceRes,
    studySessionsRes,
    studyTopicsRes,
    internDetailsRes,
    internLogsRes,
    eventsRes,
    expensesRes,
    goalsRes,
    milestonesRes,
    docsRes,
    notifsRes,
    secEventsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('tasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('subtasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
    supabase.from('notes').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    supabase.from('diary_entries').select('*').eq('user_id', userId).order('entry_date', { ascending: false }),
    supabase.from('habits').select('*').eq('user_id', userId),
    supabase.from('habit_logs').select('*').eq('user_id', userId),
    supabase.from('subjects').select('*').eq('user_id', userId),
    supabase.from('attendance_records').select('*').eq('user_id', userId),
    supabase.from('study_sessions').select('*').eq('user_id', userId).order('session_date', { ascending: false }),
    supabase.from('study_topics').select('*').eq('user_id', userId),
    supabase.from('internship_details').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('internship_logs').select('*').eq('user_id', userId).order('log_date', { ascending: false }),
    supabase.from('events').select('*').eq('user_id', userId).order('event_date', { ascending: true }),
    supabase.from('expenses').select('*').eq('user_id', userId).order('tx_date', { ascending: false }),
    supabase.from('goals').select('*').eq('user_id', userId),
    supabase.from('goal_milestones').select('*').eq('user_id', userId),
    supabase.from('documents').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('notifications').select('*').eq('user_id', userId).order('scheduled_for', { ascending: false }),
    supabase.from('security_events').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(80),
  ]);

  const firstError =
    profileRes.error ||
    tasksRes.error ||
    notesRes.error ||
    diaryRes.error ||
    habitsRes.error ||
    subjectsRes.error ||
    eventsRes.error ||
    expensesRes.error ||
    goalsRes.error ||
    docsRes.error;
  if (firstError) {
    throw new Error(firstError.message);
  }

  const subtasksByTask = new Map<string, Task['subtasks']>();
  for (const st of subtasksRes.data ?? []) {
    const arr = subtasksByTask.get(st.task_id) ?? [];
    arr.push({
      id: st.id,
      task_id: st.task_id,
      title: st.title,
      is_completed: st.is_completed,
      sort_order: st.sort_order,
    });
    subtasksByTask.set(st.task_id, arr);
  }

  const milestonesByGoal = new Map<string, Goal['milestones']>();
  for (const m of milestonesRes.data ?? []) {
    const arr = milestonesByGoal.get(m.goal_id) ?? [];
    arr.push({
      id: m.id,
      goal_id: m.goal_id,
      title: m.title,
      is_completed: m.is_completed,
      due_date: m.due_date,
    });
    milestonesByGoal.set(m.goal_id, arr);
  }

  const patch: Partial<AppDataState> = {};

  if (profileRes.data) {
    patch.profile = {
      id: profileRes.data.id,
      full_name: profileRes.data.full_name ?? '',
      username: profileRes.data.username ?? '',
      email: profileRes.data.email ?? '',
      college_name: profileRes.data.college_name ?? '',
      degree: profileRes.data.degree ?? 'B.Tech Final Year',
      role: profileRes.data.role === 'admin' ? 'admin' : 'candidate',
      account_status:
        profileRes.data.account_status === 'disabled' || profileRes.data.account_status === 'suspended'
          ? profileRes.data.account_status
          : 'active',
      must_change_password: Boolean(profileRes.data.must_change_password),
      phone: profileRes.data.phone ?? '',
      date_of_birth: profileRes.data.date_of_birth ?? null,
    };
  }

  if (settingsRes.data) {
    patch.settings = {
      theme: settingsRes.data.theme,
      currency: settingsRes.data.currency,
      monthly_budget: Number(settingsRes.data.monthly_budget ?? 15000),
      category_budgets: settingsRes.data.category_budgets ?? {},
      pin_enabled: Boolean(settingsRes.data.pin_enabled),
      pin_hash: settingsRes.data.pin_hash ?? null,
      pin_salt: settingsRes.data.pin_salt ?? null,
      biometric_enabled: false,
      auto_lock_minutes: Number(settingsRes.data.auto_lock_minutes ?? 10),
      diary_lock_required: Boolean(settingsRes.data.diary_lock_required ?? true),
      notification_privacy_mode: Boolean(settingsRes.data.notification_privacy_mode ?? true),
      notification_prefs: settingsRes.data.notification_prefs,
      dashboard_widgets: settingsRes.data.dashboard_widgets,
      last_backup_at: settingsRes.data.last_backup_at ?? null,
      has_demo_data: false,
    };
  }

  patch.tasks = (tasksRes.data ?? []).map((t): Task => ({
    id: t.id,
    title: t.title,
    description: t.description ?? '',
    category: t.category,
    priority: t.priority,
    status: t.status,
    due_date: t.due_date,
    due_time: t.due_time,
    reminder_at: t.reminder_at,
    repeat_rule: t.repeat_rule,
    tags: t.tags ?? [],
    is_favorite: Boolean(t.is_favorite),
    sort_order: t.sort_order ?? 0,
    subtasks: subtasksByTask.get(t.id) ?? [],
    completed_at: t.completed_at,
    created_at: t.created_at,
    updated_at: t.updated_at,
  }));

  patch.notes = (notesRes.data ?? []).map((n): Note => ({
    id: n.id,
    title: n.title,
    content: n.content ?? '',
    category: n.category,
    color: n.color ?? '#FFFFFF',
    tags: n.tags ?? [],
    is_pinned: Boolean(n.is_pinned),
    is_favorite: Boolean(n.is_favorite),
    is_archived: Boolean(n.is_archived),
    attachments: Array.isArray(n.attachments) ? n.attachments : [],
    created_at: n.created_at,
    updated_at: n.updated_at,
  }));

  patch.diary_entries = (diaryRes.data ?? []).map((d): DiaryEntry => ({
    id: d.id,
    entry_date: d.entry_date,
    title: d.title ?? '',
    mood: d.mood,
    content: d.content ?? '',
    highlights: d.highlights ?? '',
    learned: d.learned ?? '',
    achievements: d.achievements ?? '',
    mistakes: d.mistakes ?? '',
    challenges: d.challenges ?? '',
    gratitude: d.gratitude ?? '',
    tomorrow_plan: d.tomorrow_plan ?? '',
    tags: d.tags ?? [],
    images: [],
    is_favorite: Boolean(d.is_favorite),
    is_encrypted: Boolean(d.is_encrypted),
    encrypted_payload: d.encrypted_payload ?? null,
    created_at: d.created_at,
    updated_at: d.updated_at,
  }));

  patch.habits = (habitsRes.data ?? []).map((h): Habit => ({
    id: h.id,
    name: h.name,
    description: h.description ?? '',
    frequency: h.frequency,
    target_per_week: h.target_per_week ?? 7,
    color: h.color ?? '#7C8CF8',
    reminder_time: h.reminder_time,
    is_archived: Boolean(h.is_archived),
    created_at: h.created_at,
    updated_at: h.updated_at,
  }));

  patch.habit_logs = (habitLogsRes.data ?? []).map((l): HabitLog => ({
    id: l.id,
    habit_id: l.habit_id,
    log_date: l.log_date,
    completed: Boolean(l.completed),
    note: l.note ?? '',
    created_at: l.created_at,
  }));

  patch.subjects = (subjectsRes.data ?? []).map((s): Subject => ({
    id: s.id,
    name: s.name,
    code: s.code ?? '',
    faculty_name: s.faculty_name ?? '',
    target_percentage: Number(s.target_percentage ?? 75),
    initial_conducted: s.initial_conducted ?? 0,
    initial_attended: s.initial_attended ?? 0,
    color: s.color ?? '#7C8CF8',
    exam_date: s.exam_date,
    created_at: s.created_at,
    updated_at: s.updated_at,
  }));

  patch.attendance_records = (attendanceRes.data ?? []).map((r): AttendanceRecord => ({
    id: r.id,
    subject_id: r.subject_id,
    record_type: r.record_type,
    record_date: r.record_date,
    status: r.status,
    note: r.note ?? '',
    created_at: r.created_at,
    updated_at: r.updated_at,
  }));

  patch.study_sessions = (studySessionsRes.data ?? []).map((s): StudySession => ({
    id: s.id,
    subject_id: s.subject_id,
    topic_title: s.topic_title ?? '',
    session_date: s.session_date,
    duration_minutes: s.duration_minutes,
    notes: s.notes ?? '',
    created_at: s.created_at,
  }));

  patch.study_topics = (studyTopicsRes.data ?? []).map((t): StudyTopic => ({
    id: t.id,
    subject_id: t.subject_id,
    chapter: t.chapter ?? '',
    title: t.title,
    kind: t.kind,
    due_date: t.due_date,
    is_completed: Boolean(t.is_completed),
    created_at: t.created_at,
    updated_at: t.updated_at,
  }));

  if (internDetailsRes.data) {
    patch.internship_details = {
      company_name: internDetailsRes.data.company_name ?? '',
      role: internDetailsRes.data.role ?? '',
      mentor_name: internDetailsRes.data.mentor_name ?? '',
      mentor_contact: internDetailsRes.data.mentor_contact ?? '',
      start_date: internDetailsRes.data.start_date,
      end_date: internDetailsRes.data.end_date,
      target_hours_per_day: Number(internDetailsRes.data.target_hours_per_day ?? 8),
      stipend: internDetailsRes.data.stipend ?? '',
      notes: internDetailsRes.data.notes ?? '',
      updated_at: internDetailsRes.data.updated_at,
    };
  }

  patch.internship_logs = internLogsRes.data ?? [];
  patch.events = (eventsRes.data ?? []) as CalendarEvent[];
  patch.expenses = (expensesRes.data ?? []).map((e): Expense => ({
    ...e,
    amount: Number(e.amount),
  }));

  patch.goals = (goalsRes.data ?? []).map((g): Goal => ({
    id: g.id,
    title: g.title,
    description: g.description ?? '',
    category: g.category,
    target_date: g.target_date,
    progress: g.progress ?? 0,
    is_completed: Boolean(g.is_completed),
    completed_at: g.completed_at,
    milestones: milestonesByGoal.get(g.id) ?? [],
    created_at: g.created_at,
    updated_at: g.updated_at,
  }));

  patch.documents = (docsRes.data ?? []).map((d): VaultDocument => ({
    id: d.id,
    name: d.name,
    safe_filename: d.safe_filename,
    storage_path: d.storage_path,
    mime_type: d.mime_type,
    file_size_bytes: Number(d.file_size_bytes),
    category: d.category,
    description: d.description ?? '',
    tags: d.tags ?? [],
    is_favorite: Boolean(d.is_favorite),
    created_at: d.created_at,
    updated_at: d.updated_at,
  }));

  patch.notifications = notifsRes.data ?? [];
  patch.security_events = secEventsRes.data ?? [];

  return patch;
}

/**
 * Push non-demo user-owned state to Supabase using safe RLS-scoped upserts.
 * Note: Deletes should be performed explicitly via table-specific delete helpers
 * or synced with tombstones for multi-device deletions.
 */
export async function pushCloudState(
  supabase: SupabaseClient,
  userId: string,
  state: AppDataState,
): Promise<void> {
  // Profile & Settings
  await supabase.from('profiles').upsert({
    id: userId,
    full_name: state.profile.full_name,
    email: state.profile.email,
    college_name: state.profile.college_name,
    degree: state.profile.degree,
  });

  await supabase.from('user_settings').upsert({
    user_id: userId,
    theme: state.settings.theme,
    currency: state.settings.currency,
    monthly_budget: state.settings.monthly_budget,
    category_budgets: state.settings.category_budgets,
    pin_enabled: state.settings.pin_enabled,
    pin_hash: state.settings.pin_hash,
    pin_salt: state.settings.pin_salt,
    auto_lock_minutes: state.settings.auto_lock_minutes,
    diary_lock_required: state.settings.diary_lock_required,
    notification_privacy_mode: state.settings.notification_privacy_mode,
    notification_prefs: state.settings.notification_prefs,
    dashboard_widgets: state.settings.dashboard_widgets,
    last_backup_at: state.settings.last_backup_at,
  });

  const nonDemo = <T extends { is_demo?: boolean }>(arr: T[]) => arr.filter((x) => !x.is_demo);

  const tasks = nonDemo(state.tasks);
  if (tasks.length > 0) {
    const { error } = await supabase.from('tasks').upsert(
      tasks.map(({ subtasks: _s, is_demo: _d, ...t }) => ({ ...t, user_id: userId })),
    );
    if (error) throw new Error(error.message);

    const subtasks = tasks.flatMap((t) =>
      t.subtasks.map((st) => ({
        id: st.id,
        task_id: t.id,
        user_id: userId,
        title: st.title,
        is_completed: st.is_completed,
        sort_order: st.sort_order,
      })),
    );
    if (subtasks.length > 0) {
      await supabase.from('subtasks').upsert(subtasks);
    }
  }

  const notes = nonDemo(state.notes);
  if (notes.length > 0) {
    await supabase.from('notes').upsert(
      notes.map(({ is_demo: _d, ...n }) => ({ ...n, user_id: userId })),
    );
  }

  const diary = nonDemo(state.diary_entries);
  if (diary.length > 0) {
    await supabase.from('diary_entries').upsert(
      diary.map(({ images: _img, is_demo: _d, ...d }) => ({ ...d, user_id: userId })),
    );
  }

  const habits = nonDemo(state.habits);
  if (habits.length > 0) {
    await supabase.from('habits').upsert(
      habits.map(({ is_demo: _d, ...h }) => ({ ...h, user_id: userId })),
    );
    const validHabitIds = new Set(habits.map((h) => h.id));
    const logs = state.habit_logs.filter((l) => validHabitIds.has(l.habit_id));
    if (logs.length > 0) {
      await supabase.from('habit_logs').upsert(
        logs.map((l) => ({ ...l, user_id: userId })),
        { onConflict: 'habit_id,log_date' },
      );
    }
  }

  const subjects = nonDemo(state.subjects);
  if (subjects.length > 0) {
    await supabase.from('subjects').upsert(
      subjects.map(({ is_demo: _d, ...s }) => ({ ...s, user_id: userId })),
    );
  }

  const attendance = nonDemo(state.attendance_records);
  if (attendance.length > 0) {
    await supabase.from('attendance_records').upsert(
      attendance.map(({ is_demo: _d, ...r }) => ({ ...r, user_id: userId })),
    );
  }

  const sessions = nonDemo(state.study_sessions);
  if (sessions.length > 0) {
    await supabase.from('study_sessions').upsert(
      sessions.map(({ is_demo: _d, ...s }) => ({ ...s, user_id: userId })),
    );
  }

  const topics = nonDemo(state.study_topics);
  if (topics.length > 0) {
    await supabase.from('study_topics').upsert(
      topics.map(({ is_demo: _d, ...t }) => ({ ...t, user_id: userId })),
    );
  }

  if (state.internship_details.company_name && !state.internship_details.company_name.includes('(Demo)')) {
    await supabase.from('internship_details').upsert(
      { ...state.internship_details, user_id: userId },
      { onConflict: 'user_id' },
    );
  }

  const logs = nonDemo(state.internship_logs);
  if (logs.length > 0) {
    await supabase.from('internship_logs').upsert(
      logs.map(({ is_demo: _d, ...l }) => ({ ...l, user_id: userId })),
    );
  }

  const events = nonDemo(state.events);
  if (events.length > 0) {
    await supabase.from('events').upsert(
      events.map(({ is_demo: _d, ...e }) => ({ ...e, user_id: userId })),
    );
  }

  const expenses = nonDemo(state.expenses);
  if (expenses.length > 0) {
    await supabase.from('expenses').upsert(
      expenses.map(({ is_demo: _d, ...e }) => ({ ...e, user_id: userId })),
    );
  }

  const goals = nonDemo(state.goals);
  if (goals.length > 0) {
    await supabase.from('goals').upsert(
      goals.map(({ milestones: _m, is_demo: _d, ...g }) => ({ ...g, user_id: userId })),
    );
    const milestones = goals.flatMap((g) =>
      g.milestones.map((m) => ({
        id: m.id,
        goal_id: g.id,
        user_id: userId,
        title: m.title,
        is_completed: m.is_completed,
        due_date: m.due_date,
      })),
    );
    if (milestones.length > 0) {
      await supabase.from('goal_milestones').upsert(milestones);
    }
  }

  const docs = nonDemo(state.documents).filter((d) => Boolean(d.storage_path));
  if (docs.length > 0) {
    await supabase.from('documents').upsert(
      docs.map(({ is_demo: _d, ...d }) => ({ ...d, user_id: userId })),
    );
  }
}

/** Invoke the server-side Edge Function to permanently delete auth.users + private storage objects. */
export async function invokeDeleteAccount(supabase: SupabaseClient): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  if (data?.error) {
    return { ok: false, error: String(data.error) };
  }
  return { ok: true };
}

/** Resolve a username to its email strictly via server-side Edge Function (no public table exposure). */
export async function resolveUsernameToEmail(
  supabase: SupabaseClient,
  identifier: string,
  role?: 'admin' | 'candidate',
): Promise<{ email?: string; error?: string }> {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return { email: trimmed };
  }
  const { data, error } = await supabase.functions.invoke('resolve-username', {
    body: { identifier: trimmed, role },
  });
  if (error || !data?.email) {
    return { error: data?.error ?? error?.message ?? 'Invalid credentials.' };
  }
  return { email: String(data.email) };
}

/** Safe boolean-only RPC check for username uniqueness during candidate registration. */
export async function checkUsernameAvailable(
  supabase: SupabaseClient,
  username: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_username_available', {
    candidate_username: username.trim(),
  });
  if (error) return true; // Final constraint enforced server-side on signup
  return Boolean(data);
}

/** Call the server-verified admin-api Edge Function (admin role checked strictly server-side). */
export async function callAdminApi<T = Record<string, unknown>>(
  supabase: SupabaseClient,
  payload: Record<string, unknown>,
): Promise<{ data?: T; error?: string }> {
  const { data, error } = await supabase.functions.invoke('admin-api', {
    body: payload,
  });
  if (error) return { error: error.message };
  if (data?.error) return { error: String(data.error) };
  return { data: data as T };
}
