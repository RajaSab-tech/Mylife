import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type {
  AppDataState,
  AppNotification,
  AttendanceRecord,
  CalendarEvent,
  DashboardWidgets,
  DiaryEntry,
  Expense,
  Goal,
  Habit,
  HabitLog,
  InternshipDetails,
  InternshipLog,
  Note,
  NotificationPrefs,
  StudySession,
  StudyTopic,
  Subject,
  Task,
  ThemeMode,
  UserProfile,
  UserSettings,
  VaultDocument,
} from '@/types';
import {
  decryptWithPassphrase,
  encryptWithPassphrase,
  generateUuid,
  hashPin,
  verifyPin,
  type EncryptedEnvelope,
} from '@/lib/crypto';
import { idbClearAll, idbDeleteBlob, idbGet, idbGetBlob, idbSaveBlob, idbSet } from '@/lib/storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  callAdminApi,
  checkUsernameAvailable,
  invokeDeleteAccount,
  pullCloudState,
  pushCloudState,
  resolveUsernameToEmail,
  type SyncStatus,
} from '@/lib/cloudSync';
import { buildDemoData } from '@/lib/demoData';
import { INITIAL_BACKEND_HEALTH, probeSupabaseHealth, type BackendHealth } from '@/lib/healthMonitor';
import { sanitizeFilename, triggerBlobDownload } from '@/lib/security';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

const DEFAULT_WIDGETS: DashboardWidgets = {
  quote: true,
  tasks: true,
  habits: true,
  study: true,
  attendance: true,
  internship: true,
  events: true,
  notes: true,
};

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  tasks: true,
  habits: true,
  events: true,
  exams: true,
  study: true,
  internship: true,
};

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  currency: 'INR',
  monthly_budget: 15000,
  category_budgets: {},
  pin_enabled: false,
  pin_hash: null,
  pin_salt: null,
  biometric_enabled: false,
  auto_lock_minutes: 10,
  diary_lock_required: true,
  notification_privacy_mode: true,
  notification_prefs: DEFAULT_NOTIF_PREFS,
  dashboard_widgets: DEFAULT_WIDGETS,
  last_backup_at: null,
  has_demo_data: false,
};

const DEFAULT_INTERNSHIP: InternshipDetails = {
  company_name: '',
  role: '',
  mentor_name: '',
  mentor_contact: '',
  start_date: null,
  end_date: null,
  target_hours_per_day: 8,
  stipend: '',
  notes: '',
  updated_at: new Date().toISOString(),
};

function createEmptyState(): AppDataState {
  return {
    profile: {
      id: 'local-user',
      full_name: 'Student',
      username: '',
      email: '',
      college_name: '',
      degree: 'B.Tech Final Year',
      role: 'candidate',
      account_status: 'active',
      must_change_password: false,
      phone: '',
      date_of_birth: null,
    },
    settings: { ...DEFAULT_SETTINGS },
    tasks: [],
    notes: [],
    diary_entries: [],
    habits: [],
    habit_logs: [],
    subjects: [],
    attendance_records: [],
    study_sessions: [],
    study_topics: [],
    internship_details: { ...DEFAULT_INTERNSHIP },
    internship_logs: [],
    events: [],
    expenses: [],
    goals: [],
    documents: [],
    notifications: [],
    security_events: [],
  };
}

const STATE_KEY = 'state_v1';
const LOCAL_SESSION_KEY = 'mylife_local_session_active';
function getStateKeyForUser(userId: string | null | undefined): string {
  return userId && userId !== 'local-user' ? `${STATE_KEY}_${userId}` : STATE_KEY;
}

interface AppContextValue {
  data: AppDataState;
  loading: boolean;
  isOnline: boolean;
  isCloudMode: boolean;
  syncStatus: SyncStatus;
  backendHealth: BackendHealth;
  checkBackendHealth: () => Promise<BackendHealth>;
  syncNow: () => Promise<void>;
  deleteCloudAccount: () => Promise<{ ok: boolean; error?: string }>;
  authUser: User | null;
  authSession: Session | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  diaryUnlocked: boolean;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  quickAddType: 'task' | 'note' | 'diary' | 'expense' | 'event' | 'habit' | null;
  setQuickAddType: (t: 'task' | 'note' | 'diary' | 'expense' | 'event' | 'habit' | null) => void;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Auth & Lock
  signInLocal: (name?: string) => void;
  signInCloud: (email: string, password: string) => Promise<{ error?: string }>;
  signInWithRole: (
    identifier: string,
    password: string,
    expectedRole: 'admin' | 'candidate',
  ) => Promise<{ error?: string; role?: 'admin' | 'candidate'; mustChangePassword?: boolean }>;
  signUpCloud: (name: string, email: string, password: string) => Promise<{ error?: string; message?: string }>;
  signUpCandidate: (input: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    dateOfBirth?: string;
  }) => Promise<{ error?: string; message?: string }>;
  changeAccountPassword: (currentPassword: string, newPassword: string) => Promise<{ error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  signOut: (allDevices?: boolean) => Promise<void>;
  lockApp: () => void;
  unlockAppWithPin: (pin: string) => Promise<boolean>;
  unlockDiaryWithPin: (pin: string) => Promise<boolean>;
  lockDiary: () => void;
  enablePin: (pin: string) => Promise<void>;
  disablePin: () => void;

  // Profile & Settings
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  setTheme: (theme: ThemeMode) => void;
  logSecurityEvent: (eventType: string, summary: string) => void;

  // Demo Data
  loadDemoData: () => void;
  removeDemoData: () => void;

  // Tasks
  addTask: (task: Omit<Task, 'id' | 'created_at' | 'updated_at' | 'sort_order'>) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  reorderTasks: (orderedIds: string[]) => void;

  // Notes
  addNote: (note: Omit<Note, 'id' | 'created_at' | 'updated_at'>) => Note;
  updateNote: (id: string, patch: Partial<Note>) => void;
  deleteNote: (id: string) => void;

  // Diary
  addDiaryEntry: (entry: Omit<DiaryEntry, 'id' | 'created_at' | 'updated_at'>) => DiaryEntry;
  updateDiaryEntry: (id: string, patch: Partial<DiaryEntry>) => void;
  deleteDiaryEntry: (id: string) => void;

  // Habits
  addHabit: (habit: Omit<Habit, 'id' | 'created_at' | 'updated_at'>) => Habit;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleHabitLog: (habitId: string, logDate: string) => void;

  // Subjects & Attendance
  addSubject: (subject: Omit<Subject, 'id' | 'created_at' | 'updated_at'>) => Subject;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  upsertAttendance: (record: Omit<AttendanceRecord, 'id' | 'created_at' | 'updated_at'>) => void;
  deleteAttendance: (id: string) => void;

  // Study
  addStudySession: (s: Omit<StudySession, 'id' | 'created_at'>) => void;
  deleteStudySession: (id: string) => void;
  addStudyTopic: (t: Omit<StudyTopic, 'id' | 'created_at' | 'updated_at'>) => void;
  updateStudyTopic: (id: string, patch: Partial<StudyTopic>) => void;
  deleteStudyTopic: (id: string) => void;

  // Internship
  updateInternshipDetails: (patch: Partial<InternshipDetails>) => void;
  addInternshipLog: (log: Omit<InternshipLog, 'id' | 'created_at' | 'updated_at'>) => InternshipLog;
  updateInternshipLog: (id: string, patch: Partial<InternshipLog>) => void;
  deleteInternshipLog: (id: string) => void;

  // Events
  addEvent: (ev: Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // Expenses
  addExpense: (ex: Omit<Expense, 'id' | 'created_at' | 'updated_at'>) => Expense;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Goals
  addGoal: (g: Omit<Goal, 'id' | 'created_at' | 'updated_at'>) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;

  // Documents
  uploadDocument: (file: File, meta: Pick<VaultDocument, 'name' | 'category' | 'description' | 'tags'>) => Promise<VaultDocument>;
  updateDocument: (id: string, patch: Partial<VaultDocument>) => void;
  deleteDocument: (id: string) => Promise<void>;
  getDocumentDownloadUrl: (doc: VaultDocument) => Promise<string | null>;

  // Notifications
  addNotification: (n: Omit<AppNotification, 'id' | 'created_at' | 'is_read'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  // Backup & Danger Zone
  exportEncryptedBackup: (passphrase: string) => Promise<void>;
  exportPlainJsonBackup: () => void;
  restoreBackupFile: (file: File, passphrase?: string) => Promise<{ ok: boolean; message: string }>;
  wipeAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppDataState>(() => createEmptyState());
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [localSessionActive, setLocalSessionActive] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isLocked, setIsLocked] = useState(false);
  const [diaryUnlocked, setDiaryUnlocked] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ state: 'idle', lastSyncedAt: null });
  const [backendHealth, setBackendHealth] = useState<BackendHealth>(INITIAL_BACKEND_HEALTH);
  const healthRef = useRef<BackendHealth>(INITIAL_BACKEND_HEALTH);
  const pendingRetryRef = useRef(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<AppContextValue['quickAddType']>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const hydratedRef = useRef(false);
  const lastActivityRef = useRef(Date.now());

  const notify = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = generateUuid();
    setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logSecurityEvent = useCallback((eventType: string, summary: string) => {
    const ev = { id: generateUuid(), event_type: eventType, summary, created_at: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      security_events: [ev, ...prev.security_events].slice(0, 80),
    }));
  }, []);

  // Load state from user-partitioned IndexedDB key on boot / user switch
  useEffect(() => {
    let active = true;
    const key = getStateKeyForUser(authUser?.id);
    (async () => {
      const saved = await idbGet<Partial<AppDataState>>(key);
      if (active && saved) {
        setData((prev) => ({
          ...prev,
          ...saved,
          profile: { ...prev.profile, ...(saved.profile ?? {}) },
          settings: {
            ...DEFAULT_SETTINGS,
            ...(saved.settings ?? {}),
            notification_prefs: { ...DEFAULT_NOTIF_PREFS, ...(saved.settings?.notification_prefs ?? {}) },
            dashboard_widgets: { ...DEFAULT_WIDGETS, ...(saved.settings?.dashboard_widgets ?? {}) },
          },
          internship_details: { ...DEFAULT_INTERNSHIP, ...(saved.internship_details ?? {}) },
        }));
        if (saved.settings?.pin_enabled && saved.settings?.pin_hash) {
          setIsLocked(true);
        }
      } else if (active && authUser?.id) {
        // Fresh isolated state when switching to a brand new account
        setData(createEmptyState());
      }
      if (active) {
        hydratedRef.current = true;
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authUser?.id]);

  // Persist state to user-partitioned IndexedDB whenever data changes (debounced)
  useEffect(() => {
    if (!hydratedRef.current) return;
    const key = getStateKeyForUser(authUser?.id);
    const timer = setTimeout(() => {
      idbSet(key, data).catch(() => {
        // Silent failure to avoid leaking sensitive info in logs
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [data, authUser?.id]);

  // Listen to Supabase auth state if configured
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      setAuthSession(session);
      setAuthUser(session?.user ?? null);
      if (session?.user) {
        setData((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            id: session.user.id,
            email: session.user.email ?? prev.profile.email,
            full_name: (session.user.user_metadata?.full_name as string) || prev.profile.full_name,
          },
        }));
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthSession(session);
      setAuthUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      notify('Back online — changes stay synced safely.', 'info');
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('You are offline — changes are saved locally.', 'info');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [notify]);

  // Apply theme cleanly
  useEffect(() => {
    const apply = () => {
      const root = document.documentElement;
      const mode = data.settings.theme;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark = mode === 'dark' || (mode === 'system' && prefersDark);
      root.classList.toggle('dark', shouldDark);
    };
    apply();
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', apply);
    return () => mql.removeEventListener('change', apply);
  }, [data.settings.theme]);

  // Inactivity auto-lock timer
  useEffect(() => {
    if (!data.settings.pin_enabled || !data.settings.pin_hash || isLocked) return;
    const mark = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('mousemove', mark, { passive: true });
    window.addEventListener('keydown', mark, { passive: true });
    window.addEventListener('click', mark, { passive: true });
    window.addEventListener('touchstart', mark, { passive: true });

    const interval = setInterval(() => {
      const elapsedMs = Date.now() - lastActivityRef.current;
      if (elapsedMs >= data.settings.auto_lock_minutes * 60_000) {
        setIsLocked(true);
        setDiaryUnlocked(false);
        logSecurityEvent('auto_lock', 'App locked automatically after inactivity.');
      }
    }, 15_000);

    return () => {
      window.removeEventListener('mousemove', mark);
      window.removeEventListener('keydown', mark);
      window.removeEventListener('click', mark);
      window.removeEventListener('touchstart', mark);
      clearInterval(interval);
    };
  }, [data.settings.pin_enabled, data.settings.pin_hash, data.settings.auto_lock_minutes, isLocked, logSecurityEvent]);

  // Global keyboard shortcuts (Ctrl/Cmd + K for search, Escape to close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setQuickAddType(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---------- Auth & Lock ----------
  const isAuthenticated = isSupabaseConfigured ? Boolean(authUser) || localSessionActive : localSessionActive;

  const signInLocal = useCallback(
    (name?: string) => {
      localStorage.setItem(LOCAL_SESSION_KEY, 'true');
      setLocalSessionActive(true);
      if (name?.trim()) {
        setData((prev) => ({
          ...prev,
          profile: { ...prev.profile, full_name: name.trim() },
        }));
      }
      logSecurityEvent('session_start', 'Unlocked Local Vault session.');
    },
    [logSecurityEvent],
  );

  const signInCloud = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!supabase) return { error: 'Supabase is not configured. Use Local Vault mode or set env variables.' };
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      logSecurityEvent('login_success', 'Signed in with email authentication.');
      return {};
    },
    [logSecurityEvent],
  );

  const signInWithRole: AppContextValue['signInWithRole'] = useCallback(
    async (identifier, password, expectedRole) => {
      if (!supabase) {
        return {
          error:
            'Supabase is not configured yet. Connect your Supabase project in .env.local to authenticate real Admin and Candidate accounts.',
        };
      }
      const resolved = await resolveUsernameToEmail(supabase, identifier, expectedRole);
      if (resolved.error || !resolved.email) {
        return { error: resolved.error || 'Invalid credentials.' };
      }

      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: resolved.email,
        password,
      });
      if (error || !authData.user) {
        return { error: 'Invalid credentials. Please check your details and try again.' };
      }

      // Strictly verify role & status from public.profiles (never trust client or user_metadata!)
      const { data: prof } = await supabase
        .from('profiles')
        .select('role, account_status, must_change_password, full_name, username, email')
        .eq('id', authData.user.id)
        .single();

      const actualRole = prof?.role === 'admin' ? 'admin' : 'candidate';
      if (actualRole !== expectedRole) {
        await supabase.auth.signOut();
        return {
          error:
            expectedRole === 'admin'
              ? 'This account does not have administrator privileges.'
              : 'Please use the Admin Login portal for administrator accounts.',
        };
      }

      if (prof?.account_status && prof.account_status !== 'active') {
        await supabase.auth.signOut();
        return { error: 'Your account is currently disabled or suspended. Contact the administrator.' };
      }

      await supabase.from('login_activity').insert({
        user_id: authData.user.id,
        identifier: prof?.username || authData.user.email || '',
        role: actualRole,
        outcome: 'success',
        note: `Signed in via ${expectedRole} portal`,
      });

      return {
        role: actualRole,
        mustChangePassword: Boolean(prof?.must_change_password),
      };
    },
    [],
  );

  const signUpCandidate: AppContextValue['signUpCandidate'] = useCallback(async (input) => {
    if (!supabase) {
      return { error: 'Supabase is not configured yet. Connect Supabase in .env.local to register accounts.' };
    }
    const available = await checkUsernameAvailable(supabase, input.username);
    if (!available) {
      return { error: 'That username is already taken. Please choose another.' };
    }
    const { error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          username: input.username.trim(),
          phone: input.phone?.trim() ?? '',
          date_of_birth: input.dateOfBirth || null,
        },
      },
    });
    if (error) return { error: error.message };
    return { message: 'Account created! Please check your email to verify your address before signing in.' };
  }, []);

  const changeAccountPassword: AppContextValue['changeAccountPassword'] = useCallback(
    async (currentPassword, newPassword) => {
      if (!supabase || !authUser?.email) {
        return { error: 'Changing account password requires an active Supabase session.' };
      }
      if (currentPassword === newPassword) {
        return { error: 'New password must be different from your current password.' };
      }
      // Verify current password by re-authenticating
      const { error: reauthErr } = await supabase.auth.signInWithPassword({
        email: authUser.email,
        password: currentPassword,
      });
      if (reauthErr) {
        return { error: 'Current password is incorrect.' };
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        return { error: updateErr.message };
      }

      // If admin had forced temp password flag, clear it server-side via admin-api
      if (data.profile.role === 'admin') {
        await callAdminApi(supabase, { action: 'complete_password_change' });
      }
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, must_change_password: false },
      }));
      logSecurityEvent('password_changed', 'Account password updated securely.');
      return {};
    },
    [authUser?.email, data.profile.role, logSecurityEvent],
  );

  const signUpCloud = useCallback(
    async (name: string, email: string, password: string): Promise<{ error?: string; message?: string }> => {
      if (!supabase) return { error: 'Supabase is not configured.' };
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (error) return { error: error.message };
      return { message: 'Check your email to verify your account before signing in.' };
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<{ error?: string }> => {
    if (!supabase) return { error: 'Password reset requires Supabase cloud mode.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/settings`,
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(
    async (allDevices = false) => {
      if (supabase && authSession) {
        await supabase.auth.signOut(allDevices ? { scope: 'global' } : undefined);
      }
      localStorage.removeItem(LOCAL_SESSION_KEY);
      localStorage.removeItem('mylife_recent_searches');
      setLocalSessionActive(false);
      setDiaryUnlocked(false);
      setData(createEmptyState());
      setIsLocked(false);
      logSecurityEvent('logout', allDevices ? 'Signed out from all devices.' : 'Signed out.');
    },
    [authSession, data.settings.pin_enabled, logSecurityEvent],
  );

  const lockApp = useCallback(() => {
    if (!data.settings.pin_enabled) {
      notify('Set an application PIN in Settings first.', 'info');
      return;
    }
    setIsLocked(true);
    setDiaryUnlocked(false);
    logSecurityEvent('manual_lock', 'App manually locked.');
  }, [data.settings.pin_enabled, logSecurityEvent, notify]);

  const unlockAppWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!data.settings.pin_hash || !data.settings.pin_salt) return false;
      const ok = await verifyPin(pin, data.settings.pin_hash, data.settings.pin_salt);
      if (ok) {
        setIsLocked(false);
        lastActivityRef.current = Date.now();
        logSecurityEvent('unlock_success', 'Vault unlocked with PIN.');
      } else {
        logSecurityEvent('unlock_failed', 'Failed PIN unlock attempt.');
      }
      return ok;
    },
    [data.settings.pin_hash, data.settings.pin_salt, logSecurityEvent],
  );

  const unlockDiaryWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!data.settings.pin_hash || !data.settings.pin_salt) {
        setDiaryUnlocked(true);
        return true;
      }
      const ok = await verifyPin(pin, data.settings.pin_hash, data.settings.pin_salt);
      if (ok) {
        setDiaryUnlocked(true);
        logSecurityEvent('diary_unlock', 'Private diary unlocked.');
      }
      return ok;
    },
    [data.settings.pin_hash, data.settings.pin_salt, logSecurityEvent],
  );

  const lockDiary = useCallback(() => setDiaryUnlocked(false), []);

  const enablePin = useCallback(
    async (pin: string) => {
      const { hash, salt } = await hashPin(pin);
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, pin_enabled: true, pin_hash: hash, pin_salt: salt },
      }));
      logSecurityEvent('pin_enabled', 'Application PIN lock enabled (PBKDF2-SHA256).');
      notify('Application PIN enabled securely.');
    },
    [logSecurityEvent, notify],
  );

  const disablePin = useCallback(() => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, pin_enabled: false, pin_hash: null, pin_salt: null, biometric_enabled: false },
    }));
    setIsLocked(false);
    logSecurityEvent('pin_disabled', 'Application PIN lock disabled.');
    notify('Application PIN disabled.', 'info');
  }, [logSecurityEvent, notify]);

  // ---------- Settings & Profile ----------
  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, theme } }));
  }, []);

  // ---------- Demo Data ----------
  const loadDemoData = useCallback(() => {
    const demo = buildDemoData();
    setData((prev) => ({
      ...prev,
      tasks: [...(demo.tasks ?? []), ...prev.tasks.filter((x) => !x.is_demo)],
      notes: [...(demo.notes ?? []), ...prev.notes.filter((x) => !x.is_demo)],
      diary_entries: [...(demo.diary_entries ?? []), ...prev.diary_entries.filter((x) => !x.is_demo)],
      habits: [...(demo.habits ?? []), ...prev.habits.filter((x) => !x.is_demo)],
      habit_logs: [...(demo.habit_logs ?? []), ...prev.habit_logs],
      subjects: [...(demo.subjects ?? []), ...prev.subjects.filter((x) => !x.is_demo)],
      attendance_records: [...(demo.attendance_records ?? []), ...prev.attendance_records.filter((x) => !x.is_demo)],
      study_sessions: [...(demo.study_sessions ?? []), ...prev.study_sessions.filter((x) => !x.is_demo)],
      study_topics: [...(demo.study_topics ?? []), ...prev.study_topics.filter((x) => !x.is_demo)],
      internship_details: prev.internship_details.company_name ? prev.internship_details : (demo.internship_details ?? prev.internship_details),
      internship_logs: [...(demo.internship_logs ?? []), ...prev.internship_logs.filter((x) => !x.is_demo)],
      events: [...(demo.events ?? []), ...prev.events.filter((x) => !x.is_demo)],
      expenses: [...(demo.expenses ?? []), ...prev.expenses.filter((x) => !x.is_demo)],
      goals: [...(demo.goals ?? []), ...prev.goals.filter((x) => !x.is_demo)],
      notifications: [...(demo.notifications ?? []), ...prev.notifications],
      settings: { ...prev.settings, has_demo_data: true },
    }));
    notify('Sample demo data loaded. Remove it anytime from Settings.');
  }, [notify]);

  const removeDemoData = useCallback(() => {
    setData((prev) => {
      const demoHabitIds = new Set(prev.habits.filter((h) => h.is_demo).map((h) => h.id));
      return {
        ...prev,
        tasks: prev.tasks.filter((x) => !x.is_demo),
        notes: prev.notes.filter((x) => !x.is_demo),
        diary_entries: prev.diary_entries.filter((x) => !x.is_demo),
        habits: prev.habits.filter((x) => !x.is_demo),
        habit_logs: prev.habit_logs.filter((l) => !demoHabitIds.has(l.habit_id)),
        subjects: prev.subjects.filter((x) => !x.is_demo),
        attendance_records: prev.attendance_records.filter((x) => !x.is_demo),
        study_sessions: prev.study_sessions.filter((x) => !x.is_demo),
        study_topics: prev.study_topics.filter((x) => !x.is_demo),
        internship_logs: prev.internship_logs.filter((x) => !x.is_demo),
        internship_details: prev.internship_details.company_name.includes('(Demo)') ? { ...DEFAULT_INTERNSHIP } : prev.internship_details,
        events: prev.events.filter((x) => !x.is_demo),
        expenses: prev.expenses.filter((x) => !x.is_demo),
        goals: prev.goals.filter((x) => !x.is_demo),
        settings: { ...prev.settings, has_demo_data: false },
      };
    });
    notify('All demo records removed.', 'info');
  }, [notify]);

  // ---------- Tasks ----------
  const addTask: AppContextValue['addTask'] = useCallback((input) => {
    const ts = new Date().toISOString();
    let created!: Task;
    setData((prev) => {
      created = {
        ...input,
        id: generateUuid(),
        sort_order: prev.tasks.length,
        created_at: ts,
        updated_at: ts,
      };
      return { ...prev, tasks: [created, ...prev.tasks] };
    });
    return created;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch, updated_at: ts } : t)),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  }, []);

  const reorderTasks = useCallback((orderedIds: string[]) => {
    setData((prev) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (orderMap.has(t.id) ? { ...t, sort_order: orderMap.get(t.id)! } : t)),
      };
    });
  }, []);

  // ---------- Notes ----------
  const addNote: AppContextValue['addNote'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: Note = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
    return created;
  }, []);

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, ...patch, updated_at: ts } : n)),
    }));
  }, []);

  const deleteNote = useCallback((id: string) => {
    setData((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }));
  }, []);

  // ---------- Diary ----------
  const addDiaryEntry: AppContextValue['addDiaryEntry'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: DiaryEntry = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, diary_entries: [created, ...prev.diary_entries] }));
    return created;
  }, []);

  const updateDiaryEntry = useCallback((id: string, patch: Partial<DiaryEntry>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      diary_entries: prev.diary_entries.map((d) => (d.id === id ? { ...d, ...patch, updated_at: ts } : d)),
    }));
  }, []);

  const deleteDiaryEntry = useCallback((id: string) => {
    setData((prev) => ({ ...prev, diary_entries: prev.diary_entries.filter((d) => d.id !== id) }));
  }, []);

  // ---------- Habits ----------
  const addHabit: AppContextValue['addHabit'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: Habit = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, habits: [...prev.habits, created] }));
    return created;
  }, []);

  const updateHabit = useCallback((id: string, patch: Partial<Habit>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch, updated_at: ts } : h)),
    }));
  }, []);

  const deleteHabit = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== id),
      habit_logs: prev.habit_logs.filter((l) => l.habit_id !== id),
    }));
  }, []);

  const toggleHabitLog = useCallback((habitId: string, logDate: string) => {
    setData((prev) => {
      const existing = prev.habit_logs.find((l) => l.habit_id === habitId && l.log_date === logDate);
      if (existing) {
        return {
          ...prev,
          habit_logs: prev.habit_logs.filter((l) => l.id !== existing.id),
        };
      }
      const log: HabitLog = {
        id: generateUuid(),
        habit_id: habitId,
        log_date: logDate,
        completed: true,
        created_at: new Date().toISOString(),
      };
      return { ...prev, habit_logs: [...prev.habit_logs, log] };
    });
  }, []);

  // ---------- Subjects & Attendance ----------
  const addSubject: AppContextValue['addSubject'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: Subject = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
    return created;
  }, []);

  const updateSubject = useCallback((id: string, patch: Partial<Subject>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...patch, updated_at: ts } : s)),
    }));
  }, []);

  const deleteSubject = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      attendance_records: prev.attendance_records.filter((r) => r.subject_id !== id),
      study_topics: prev.study_topics.filter((t) => t.subject_id !== id),
    }));
  }, []);

  const upsertAttendance: AppContextValue['upsertAttendance'] = useCallback((input) => {
    const ts = new Date().toISOString();
    setData((prev) => {
      const existing = prev.attendance_records.find(
        (r) =>
          r.record_type === input.record_type &&
          r.subject_id === input.subject_id &&
          r.record_date === input.record_date,
      );
      if (existing) {
        return {
          ...prev,
          attendance_records: prev.attendance_records.map((r) =>
            r.id === existing.id ? { ...r, status: input.status, note: input.note, updated_at: ts } : r,
          ),
        };
      }
      const created: AttendanceRecord = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
      return { ...prev, attendance_records: [created, ...prev.attendance_records] };
    });
  }, []);

  const deleteAttendance = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      attendance_records: prev.attendance_records.filter((r) => r.id !== id),
    }));
  }, []);

  // ---------- Study ----------
  const addStudySession: AppContextValue['addStudySession'] = useCallback((input) => {
    const created: StudySession = { ...input, id: generateUuid(), created_at: new Date().toISOString() };
    setData((prev) => ({ ...prev, study_sessions: [created, ...prev.study_sessions] }));
  }, []);

  const deleteStudySession = useCallback((id: string) => {
    setData((prev) => ({ ...prev, study_sessions: prev.study_sessions.filter((s) => s.id !== id) }));
  }, []);

  const addStudyTopic: AppContextValue['addStudyTopic'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: StudyTopic = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, study_topics: [created, ...prev.study_topics] }));
  }, []);

  const updateStudyTopic = useCallback((id: string, patch: Partial<StudyTopic>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      study_topics: prev.study_topics.map((t) => (t.id === id ? { ...t, ...patch, updated_at: ts } : t)),
    }));
  }, []);

  const deleteStudyTopic = useCallback((id: string) => {
    setData((prev) => ({ ...prev, study_topics: prev.study_topics.filter((t) => t.id !== id) }));
  }, []);

  // ---------- Internship ----------
  const updateInternshipDetails = useCallback((patch: Partial<InternshipDetails>) => {
    setData((prev) => ({
      ...prev,
      internship_details: { ...prev.internship_details, ...patch, updated_at: new Date().toISOString() },
    }));
  }, []);

  const addInternshipLog: AppContextValue['addInternshipLog'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: InternshipLog = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, internship_logs: [created, ...prev.internship_logs] }));
    return created;
  }, []);

  const updateInternshipLog = useCallback((id: string, patch: Partial<InternshipLog>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      internship_logs: prev.internship_logs.map((l) => (l.id === id ? { ...l, ...patch, updated_at: ts } : l)),
    }));
  }, []);

  const deleteInternshipLog = useCallback((id: string) => {
    setData((prev) => ({ ...prev, internship_logs: prev.internship_logs.filter((l) => l.id !== id) }));
  }, []);

  // ---------- Events ----------
  const addEvent: AppContextValue['addEvent'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: CalendarEvent = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, events: [created, ...prev.events] }));
    return created;
  }, []);

  const updateEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...patch, updated_at: ts } : e)),
    }));
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setData((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
  }, []);

  // ---------- Expenses ----------
  const addExpense: AppContextValue['addExpense'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: Expense = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, expenses: [created, ...prev.expenses] }));
    return created;
  }, []);

  const updateExpense = useCallback((id: string, patch: Partial<Expense>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...patch, updated_at: ts } : e)),
    }));
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setData((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
  }, []);

  // ---------- Goals ----------
  const addGoal: AppContextValue['addGoal'] = useCallback((input) => {
    const ts = new Date().toISOString();
    const created: Goal = { ...input, id: generateUuid(), created_at: ts, updated_at: ts };
    setData((prev) => ({ ...prev, goals: [created, ...prev.goals] }));
    return created;
  }, []);

  const updateGoal = useCallback((id: string, patch: Partial<Goal>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch, updated_at: ts } : g)),
    }));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setData((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
  }, []);

  // ---------- Documents ----------
  const uploadDocument: AppContextValue['uploadDocument'] = useCallback(
    async (file, meta) => {
      const id = generateUuid();
      const safeName = sanitizeFilename(file.name);
      const ts = new Date().toISOString();
      let storagePath: string | undefined;

      if (supabase && authUser) {
        storagePath = `${authUser.id}/${id}-${safeName}`;
        const { error } = await supabase.storage.from('documents').upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });
        if (error) throw new Error(error.message);
      } else {
        await idbSaveBlob(id, file);
      }

      const doc: VaultDocument = {
        id,
        name: meta.name.trim() || file.name,
        safe_filename: safeName,
        storage_path: storagePath,
        mime_type: file.type,
        file_size_bytes: file.size,
        category: meta.category,
        description: meta.description,
        tags: meta.tags,
        is_favorite: false,
        created_at: ts,
        updated_at: ts,
      };
      setData((prev) => ({ ...prev, documents: [doc, ...prev.documents] }));
      logSecurityEvent('document_upload', `Stored private document (${doc.category}).`);
      return doc;
    },
    [authUser, logSecurityEvent],
  );

  const updateDocument = useCallback((id: string, patch: Partial<VaultDocument>) => {
    const ts = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch, updated_at: ts } : d)),
    }));
  }, []);

  const deleteDocument = useCallback(
    async (id: string) => {
      const target = data.documents.find((d) => d.id === id);
      if (target?.storage_path && supabase && authUser) {
        await supabase.storage.from('documents').remove([target.storage_path]);
      } else {
        await idbDeleteBlob(id);
      }
      setData((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== id) }));
      logSecurityEvent('document_delete', 'Removed private document from vault.');
    },
    [authUser, data.documents, logSecurityEvent],
  );

  const getDocumentDownloadUrl = useCallback(
    async (doc: VaultDocument): Promise<string | null> => {
      if (doc.storage_path && supabase && authUser) {
        // Short-lived signed URL (60 seconds) — never a public URL
        const { data: signed, error } = await supabase.storage
          .from('documents')
          .createSignedUrl(doc.storage_path, 60);
        if (error) return null;
        return signed.signedUrl;
      }
      const blob = await idbGetBlob(doc.id);
      if (!blob) return null;
      return URL.createObjectURL(blob);
    },
    [authUser],
  );

  // ---------- Notifications ----------
  const addNotification: AppContextValue['addNotification'] = useCallback((input) => {
    const item: AppNotification = {
      ...input,
      id: generateUuid(),
      is_read: false,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, notifications: [item, ...prev.notifications].slice(0, 60) }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setData((prev) => ({ ...prev, notifications: [] }));
  }, []);

  // ---------- Backup & Recovery ----------
  const exportEncryptedBackup = useCallback(
    async (passphrase: string) => {
      const payload = JSON.stringify({
        app: 'MyLife OS',
        exported_at: new Date().toISOString(),
        schema_version: 1,
        data: { ...data, settings: { ...data.settings, pin_hash: null, pin_salt: null } },
      });
      const envelope = await encryptWithPassphrase(payload, passphrase);
      const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
      triggerBlobDownload(blob, `mylife-os-encrypted-backup-${new Date().toISOString().slice(0, 10)}.json`);
      const ts = new Date().toISOString();
      setData((prev) => ({ ...prev, settings: { ...prev.settings, last_backup_at: ts } }));
      logSecurityEvent('backup_export', 'Exported AES-256-GCM encrypted backup.');
      notify('Encrypted backup exported successfully.');
    },
    [data, logSecurityEvent, notify],
  );

  const exportPlainJsonBackup = useCallback(() => {
    const payload = JSON.stringify(
      {
        app: 'MyLife OS',
        exported_at: new Date().toISOString(),
        schema_version: 1,
        data: { ...data, settings: { ...data.settings, pin_hash: null, pin_salt: null } },
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    triggerBlobDownload(blob, `mylife-os-backup-${new Date().toISOString().slice(0, 10)}.json`);
    const ts = new Date().toISOString();
    setData((prev) => ({ ...prev, settings: { ...prev.settings, last_backup_at: ts } }));
    logSecurityEvent('backup_export', 'Exported JSON backup.');
    notify('JSON backup downloaded.');
  }, [data, logSecurityEvent, notify]);

  const restoreBackupFile = useCallback(
    async (file: File, passphrase?: string): Promise<{ ok: boolean; message: string }> => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        let restored: { app?: string; data?: Partial<AppDataState> };
        if (parsed?.alg === 'AES-256-GCM' && parsed?.ciphertext) {
          if (!passphrase) {
            return { ok: false, message: 'This backup is encrypted. Please enter your backup passphrase.' };
          }
          const decrypted = await decryptWithPassphrase(parsed as EncryptedEnvelope, passphrase);
          restored = JSON.parse(decrypted);
        } else {
          restored = parsed;
        }
        if (restored?.app !== 'MyLife OS' || !restored?.data) {
          return { ok: false, message: 'Invalid backup file format.' };
        }
        setData((prev) => ({
          ...prev,
          ...restored.data,
          // Preserve current PIN lock hash/salt unless intentionally reset
          settings: {
            ...prev.settings,
            ...(restored.data?.settings ?? {}),
            pin_enabled: prev.settings.pin_enabled,
            pin_hash: prev.settings.pin_hash,
            pin_salt: prev.settings.pin_salt,
          },
        }));
        logSecurityEvent('backup_restore', 'Restored backup after integrity verification.');
        return { ok: true, message: 'Backup restored successfully!' };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Failed to decrypt or parse backup file.',
        };
      }
    },
    [logSecurityEvent],
  );

  const wipeAllData = useCallback(async () => {
    await idbClearAll();
    setData(createEmptyState());
    localStorage.removeItem(LOCAL_SESSION_KEY);
    setLocalSessionActive(false);
    setDiaryUnlocked(false);
    setIsLocked(false);
    notify('All local vault data permanently deleted.', 'info');
  }, [notify]);

  const syncNow = useCallback(async () => {
    if (!supabase || !authUser) {
      notify('Connect Supabase and sign in to sync across devices.', 'info');
      return;
    }
    if (!navigator.onLine) {
      setSyncStatus((prev) => ({ ...prev, state: 'offline', message: 'Offline — changes queued locally.' }));
      return;
    }
    setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
    try {
      await pushCloudState(supabase, authUser.id, data);
      const pulled = await pullCloudState(supabase, authUser.id);
      setData((prev) => ({
        ...prev,
        ...pulled,
        profile: { ...prev.profile, ...(pulled.profile ?? {}) },
        settings: { ...prev.settings, ...(pulled.settings ?? {}) },
        internship_details: { ...prev.internship_details, ...(pulled.internship_details ?? {}) },
      }));
      const ts = new Date().toISOString();
      setSyncStatus({ state: 'synced', lastSyncedAt: ts });
      notify('Synced safely with Supabase cloud.');
    } catch (err) {
      setSyncStatus((prev) => ({
        ...prev,
        state: 'error',
        message: err instanceof Error ? err.message : 'Sync failed',
      }));
      notify('Cloud sync failed. Local data remains safe.', 'error');
    }
  }, [authUser, data, notify]);

  const deleteCloudAccount = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase || !authUser) return { ok: false, error: 'Not signed in to Supabase.' };
    const res = await invokeDeleteAccount(supabase);
    if (res.ok) {
      await wipeAllData();
      await supabase.auth.signOut();
    }
    return res;
  }, [authUser, wipeAllData]);

  // Auto-pull cloud state when a Supabase user authenticates
  useEffect(() => {
    if (!supabase || !authUser || !isOnline) return;
    let active = true;
    (async () => {
      setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
      try {
        const pulled = await pullCloudState(supabase, authUser.id);
        if (!active) return;
        setData((prev) => ({
          ...prev,
          ...pulled,
          profile: { ...prev.profile, ...(pulled.profile ?? {}) },
          settings: { ...prev.settings, ...(pulled.settings ?? {}) },
          internship_details: { ...prev.internship_details, ...(pulled.internship_details ?? {}) },
        }));
        setSyncStatus({ state: 'synced', lastSyncedAt: new Date().toISOString() });
      } catch {
        if (active) setSyncStatus((prev) => ({ ...prev, state: 'error', message: 'Initial cloud sync failed.' }));
      }
    })();
    return () => {
      active = false;
    };
  }, [authUser?.id, isOnline]);

  // Health monitoring: lightweight read-only probe + safe retry when backend recovers
  const checkBackendHealth = useCallback(async (): Promise<BackendHealth> => {
    const prev = healthRef.current;
    const next = await probeSupabaseHealth(prev);
    healthRef.current = next;
    setBackendHealth(next);

    if (
      prev.state === 'online' &&
      (next.state === 'unavailable' || next.state === 'error')
    ) {
      pendingRetryRef.current = true;
      const item: AppNotification = {
        id: generateUuid(),
        title: `Supabase Backend: ${next.label}`,
        body: `${next.detail} Your local changes are preserved safely and will sync once online.`,
        kind: 'security',
        is_sensitive: false,
        is_read: false,
        link_path: '/admin',
        scheduled_for: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      setData((d) => ({ ...d, notifications: [item, ...d.notifications].slice(0, 60) }));
    }

    if (
      prev.state !== 'online' &&
      next.state === 'online' &&
      pendingRetryRef.current &&
      supabase &&
      authUser
    ) {
      pendingRetryRef.current = false;
      try {
        await pushCloudState(supabase, authUser.id, data);
        setSyncStatus({ state: 'synced', lastSyncedAt: new Date().toISOString() });
        notify('Backend is back online — pending changes synced safely.');
      } catch {
        pendingRetryRef.current = true;
      }
    }

    return next;
  }, [authUser, data, notify]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    checkBackendHealth();
    const intervalMs = backendHealth.state === 'online' ? 60_000 : 20_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkBackendHealth();
      }
    }, intervalMs);
    const onFocus = () => checkBackendHealth();
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
    };
  }, [backendHealth.state, checkBackendHealth]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      loading,
      isOnline,
      isCloudMode: isSupabaseConfigured,
      syncStatus,
      backendHealth,
      checkBackendHealth,
      syncNow,
      deleteCloudAccount,
      authUser,
      authSession,
      isAuthenticated,
      isLocked,
      diaryUnlocked,
      searchOpen,
      setSearchOpen,
      quickAddType,
      setQuickAddType,
      toasts,
      notify,
      dismissToast,
      signInLocal,
      signInCloud,
      signInWithRole,
      signUpCloud,
      signUpCandidate,
      changeAccountPassword,
      sendPasswordReset,
      signOut,
      lockApp,
      unlockAppWithPin,
      unlockDiaryWithPin,
      lockDiary,
      enablePin,
      disablePin,
      updateProfile,
      updateSettings,
      setTheme,
      logSecurityEvent,
      loadDemoData,
      removeDemoData,
      addTask,
      updateTask,
      deleteTask,
      reorderTasks,
      addNote,
      updateNote,
      deleteNote,
      addDiaryEntry,
      updateDiaryEntry,
      deleteDiaryEntry,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitLog,
      addSubject,
      updateSubject,
      deleteSubject,
      upsertAttendance,
      deleteAttendance,
      addStudySession,
      deleteStudySession,
      addStudyTopic,
      updateStudyTopic,
      deleteStudyTopic,
      updateInternshipDetails,
      addInternshipLog,
      updateInternshipLog,
      deleteInternshipLog,
      addEvent,
      updateEvent,
      deleteEvent,
      addExpense,
      updateExpense,
      deleteExpense,
      addGoal,
      updateGoal,
      deleteGoal,
      uploadDocument,
      updateDocument,
      deleteDocument,
      getDocumentDownloadUrl,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      exportEncryptedBackup,
      exportPlainJsonBackup,
      restoreBackupFile,
      wipeAllData,
    }),
    [
      data,
      loading,
      isOnline,
      syncStatus,
      backendHealth,
      checkBackendHealth,
      syncNow,
      deleteCloudAccount,
      authUser,
      authSession,
      isAuthenticated,
      isLocked,
      diaryUnlocked,
      searchOpen,
      quickAddType,
      toasts,
      notify,
      dismissToast,
      signInLocal,
      signInCloud,
      signInWithRole,
      signUpCloud,
      signUpCandidate,
      changeAccountPassword,
      sendPasswordReset,
      signOut,
      lockApp,
      unlockAppWithPin,
      unlockDiaryWithPin,
      lockDiary,
      enablePin,
      disablePin,
      updateProfile,
      updateSettings,
      setTheme,
      logSecurityEvent,
      loadDemoData,
      removeDemoData,
      addTask,
      updateTask,
      deleteTask,
      reorderTasks,
      addNote,
      updateNote,
      deleteNote,
      addDiaryEntry,
      updateDiaryEntry,
      deleteDiaryEntry,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitLog,
      addSubject,
      updateSubject,
      deleteSubject,
      upsertAttendance,
      deleteAttendance,
      addStudySession,
      deleteStudySession,
      addStudyTopic,
      updateStudyTopic,
      deleteStudyTopic,
      updateInternshipDetails,
      addInternshipLog,
      updateInternshipLog,
      deleteInternshipLog,
      addEvent,
      updateEvent,
      deleteEvent,
      addExpense,
      updateExpense,
      deleteExpense,
      addGoal,
      updateGoal,
      deleteGoal,
      uploadDocument,
      updateDocument,
      deleteDocument,
      getDocumentDownloadUrl,
      addNotification,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      exportEncryptedBackup,
      exportPlainJsonBackup,
      restoreBackupFile,
      wipeAllData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
