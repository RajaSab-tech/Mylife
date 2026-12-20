export type ThemeMode = 'light' | 'dark' | 'system';

export type TaskCategory =
  | 'College'
  | 'Internship'
  | 'Personal'
  | 'Learning'
  | 'Projects'
  | 'Family'
  | 'Other';

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type RepeatRule = 'none' | 'daily' | 'weekly' | 'monthly';
export type EventRepeatRule = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  is_completed: boolean;
  sort_order: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: TaskPriority;
  status: 'pending' | 'completed';
  due_date: string | null; // YYYY-MM-DD
  due_time: string | null; // HH:MM
  reminder_at: string | null;
  repeat_rule: RepeatRule;
  tags: string[];
  is_favorite: boolean;
  sort_order: number;
  subtasks: Subtask[];
  completed_at: string | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type NoteCategory =
  | 'Programming'
  | 'College'
  | 'Internship'
  | 'Interview Preparation'
  | 'Personal Ideas'
  | 'Projects'
  | 'Other';

export interface NoteAttachment {
  id: string;
  name: string;
  mime_type: string;
  size: number;
  data_url?: string; // Local vault compressed data URL
  storage_path?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  color: string;
  tags: string[];
  is_pinned: boolean;
  is_favorite: boolean;
  is_archived: boolean;
  attachments: NoteAttachment[];
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type DiaryMood =
  | 'happy'
  | 'calm'
  | 'grateful'
  | 'productive'
  | 'tired'
  | 'stressed'
  | 'sad'
  | 'anxious';

export interface DiaryEntry {
  id: string;
  entry_date: string; // YYYY-MM-DD
  title: string;
  mood: DiaryMood;
  content: string;
  highlights: string;
  learned: string;
  achievements: string;
  mistakes: string;
  challenges: string;
  gratitude: string;
  tomorrow_plan: string;
  tags: string[];
  images: string[]; // Validated data URLs (local) or short-lived refs
  is_favorite: boolean;
  is_encrypted?: boolean;
  encrypted_payload?: string | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  frequency: 'daily' | 'weekly';
  target_per_week: number;
  color: string;
  reminder_time: string | null;
  is_archived: boolean;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  completed: boolean;
  note?: string;
  created_at: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  faculty_name: string;
  target_percentage: number;
  initial_conducted: number;
  initial_attended: number;
  color: string;
  exam_date: string | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'leave';

export interface AttendanceRecord {
  id: string;
  subject_id: string | null;
  record_type: 'college' | 'internship';
  record_date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note: string;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudySession {
  id: string;
  subject_id: string | null;
  topic_title: string;
  session_date: string; // YYYY-MM-DD
  duration_minutes: number;
  notes: string;
  is_demo?: boolean;
  created_at: string;
}

export interface StudyTopic {
  id: string;
  subject_id: string;
  chapter: string;
  title: string;
  kind: 'topic' | 'assignment' | 'exam';
  due_date: string | null;
  is_completed: boolean;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface InternshipDetails {
  company_name: string;
  role: string;
  mentor_name: string;
  mentor_contact: string;
  start_date: string | null;
  end_date: string | null;
  target_hours_per_day: number;
  stipend: string;
  notes: string;
  updated_at: string;
}

export interface InternshipLog {
  id: string;
  log_date: string; // YYYY-MM-DD
  work_completed: string;
  tasks_assigned: string;
  technologies_used: string[];
  hours_worked: number;
  challenges: string;
  solutions: string;
  learning_outcomes: string;
  next_day_plan: string;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type EventCategory =
  | 'College'
  | 'Internship'
  | 'Exams'
  | 'Meetings'
  | 'Personal'
  | 'Birthdays'
  | 'Deadlines';

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  event_date: string; // YYYY-MM-DD
  start_time: string | null;
  end_time: string | null;
  repeat_rule: EventRepeatRule;
  reminder_minutes: number | null;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type ExpenseCategory =
  | 'Food'
  | 'Travel'
  | 'Education'
  | 'Shopping'
  | 'Entertainment'
  | 'Bills'
  | 'Stipend'
  | 'Allowance'
  | 'Freelance'
  | 'Other';

export interface Expense {
  id: string;
  tx_type: 'income' | 'expense';
  amount: number;
  category: ExpenseCategory;
  tx_date: string; // YYYY-MM-DD
  title: string;
  note: string;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type GoalCategory =
  | 'Academic'
  | 'Career'
  | 'Technical Skills'
  | 'Personal Development'
  | 'Financial'
  | 'Health and Fitness';

export interface GoalMilestone {
  id: string;
  goal_id: string;
  title: string;
  is_completed: boolean;
  due_date: string | null;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  target_date: string | null;
  progress: number;
  is_completed: boolean;
  completed_at: string | null;
  milestones: GoalMilestone[];
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export type DocumentCategory =
  | 'Certificates'
  | 'Offer Letters'
  | 'Resumes'
  | 'College Documents'
  | 'IDs & Records'
  | 'Other';

export interface VaultDocument {
  id: string;
  name: string;
  safe_filename: string;
  storage_path?: string;
  mime_type: string;
  file_size_bytes: number;
  category: DocumentCategory;
  description: string;
  tags: string[];
  is_favorite: boolean;
  is_demo?: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  kind: 'task' | 'habit' | 'event' | 'exam' | 'study' | 'internship' | 'security' | 'reminder';
  is_sensitive: boolean;
  is_read: boolean;
  link_path: string;
  scheduled_for: string;
  created_at: string;
}

export interface SecurityEvent {
  id: string;
  event_type: string;
  summary: string;
  created_at: string;
}

export type UserRole = 'admin' | 'candidate';
export type AccountStatus = 'active' | 'disabled' | 'suspended';

export interface UserProfile {
  id: string;
  full_name: string;
  username?: string;
  email: string;
  college_name: string;
  degree: string;
  role: UserRole;
  account_status: AccountStatus;
  must_change_password: boolean;
  phone?: string;
  date_of_birth?: string | null;
  avatar_data_url?: string | null;
}

export interface CandidateRecord {
  id: string;
  full_name: string;
  username: string | null;
  email: string;
  role: UserRole;
  account_status: AccountStatus;
  college_name: string;
  degree: string;
  phone: string;
  date_of_birth: string | null;
  created_at: string;
  last_login_at: string | null;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  email_verified?: boolean;
  is_flagged_suspicious?: boolean;
  flag_reason?: string;
  is_primary_admin?: boolean;
  suspicious_signals?: string[];
}

export interface AdminAuditLogRecord {
  id: string;
  admin_id: string | null;
  admin_username: string;
  target_user_id: string | null;
  target_identifier: string;
  action: string;
  result: 'success' | 'failed' | 'blocked';
  details: string;
  created_at: string;
}

export interface LoginActivityRecord {
  id: string;
  user_id: string | null;
  identifier: string;
  role: 'admin' | 'candidate' | 'unknown';
  outcome: 'success' | 'failed' | 'logout' | 'password_changed' | 'status_changed';
  note: string;
  created_at: string;
}

export interface DashboardWidgets {
  quote: boolean;
  tasks: boolean;
  habits: boolean;
  study: boolean;
  attendance: boolean;
  internship: boolean;
  events: boolean;
  notes: boolean;
}

export interface NotificationPrefs {
  tasks: boolean;
  habits: boolean;
  events: boolean;
  exams: boolean;
  study: boolean;
  internship: boolean;
}

export interface UserSettings {
  theme: ThemeMode;
  currency: string;
  monthly_budget: number;
  category_budgets: Record<string, number>;
  pin_enabled: boolean;
  pin_hash: string | null;
  pin_salt: string | null;
  biometric_enabled: boolean;
  auto_lock_minutes: number;
  diary_lock_required: boolean;
  notification_privacy_mode: boolean;
  notification_prefs: NotificationPrefs;
  dashboard_widgets: DashboardWidgets;
  last_backup_at: string | null;
  has_demo_data: boolean;
}

export interface AppDataState {
  profile: UserProfile;
  settings: UserSettings;
  tasks: Task[];
  notes: Note[];
  diary_entries: DiaryEntry[];
  habits: Habit[];
  habit_logs: HabitLog[];
  subjects: Subject[];
  attendance_records: AttendanceRecord[];
  study_sessions: StudySession[];
  study_topics: StudyTopic[];
  internship_details: InternshipDetails;
  internship_logs: InternshipLog[];
  events: CalendarEvent[];
  expenses: Expense[];
  goals: Goal[];
  documents: VaultDocument[];
  notifications: AppNotification[];
  security_events: SecurityEvent[];
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type SearchModule =
  | 'all'
  | 'tasks'
  | 'notes'
  | 'diary'
  | 'events'
  | 'documents'
  | 'goals'
  | 'internship'
  | 'study'
  | 'expenses';

export type DateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'prevMonth'
  | 'thisYear'
  | 'custom';
