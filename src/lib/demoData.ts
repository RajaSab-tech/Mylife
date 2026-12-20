import { format, subDays, addDays } from 'date-fns';
import { generateUuid } from './crypto';
import type { AppDataState } from '@/types';

/**
 * Generates clearly-labeled DEMO data (every record has `is_demo: true`).
 * Never loaded automatically as fake user data — only when the user explicitly
 * clicks "Load Demo Data", and removable in one click.
 */
export function buildDemoData(): Partial<AppDataState> {
  const now = new Date();
  const iso = (d: Date) => format(d, 'yyyy-MM-dd');
  const ts = now.toISOString();

  const subj1 = generateUuid();
  const subj2 = generateUuid();
  const subj3 = generateUuid();
  const subj4 = generateUuid();

  const habit1 = generateUuid();
  const habit2 = generateUuid();
  const habit3 = generateUuid();
  const habit4 = generateUuid();

  const habitLogs = [];
  for (let i = 0; i < 20; i++) {
    const d = iso(subDays(now, i));
    if (i !== 4 && i !== 11) {
      habitLogs.push({ id: generateUuid(), habit_id: habit1, log_date: d, completed: true, created_at: ts });
    }
    if (i % 2 === 0 || i < 5) {
      habitLogs.push({ id: generateUuid(), habit_id: habit2, log_date: d, completed: true, created_at: ts });
    }
    if (i < 9 || i === 12 || i === 14) {
      habitLogs.push({ id: generateUuid(), habit_id: habit3, log_date: d, completed: true, created_at: ts });
    }
    if (i !== 2 && i !== 7 && i !== 13) {
      habitLogs.push({ id: generateUuid(), habit_id: habit4, log_date: d, completed: true, created_at: ts });
    }
  }

  const attendanceRecords = [];
  for (let i = 1; i <= 14; i++) {
    const d = iso(subDays(now, i));
    attendanceRecords.push({
      id: generateUuid(),
      subject_id: subj1,
      record_type: 'college' as const,
      record_date: d,
      status: i === 5 ? ('absent' as const) : ('present' as const),
      note: 'Demo record',
      is_demo: true,
      created_at: ts,
      updated_at: ts,
    });
    if (i % 2 === 0) {
      attendanceRecords.push({
        id: generateUuid(),
        subject_id: subj2,
        record_type: 'college' as const,
        record_date: d,
        status: i === 4 || i === 10 ? ('absent' as const) : ('present' as const),
        note: 'Demo record',
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      });
    }
    if (i % 3 === 0) {
      attendanceRecords.push({
        id: generateUuid(),
        subject_id: subj3,
        record_type: 'college' as const,
        record_date: d,
        status: i === 6 || i === 12 ? ('absent' as const) : ('present' as const),
        note: 'Demo record',
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      });
    }
    if (i <= 7) {
      attendanceRecords.push({
        id: generateUuid(),
        subject_id: null,
        record_type: 'internship' as const,
        record_date: d,
        status: i === 6 ? ('leave' as const) : ('present' as const),
        note: 'Demo workday',
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      });
    }
  }

  const task1 = generateUuid();
  const goal1 = generateUuid();
  const goal2 = generateUuid();

  return {
    tasks: [
      {
        id: task1,
        title: 'Finish Final-Year Project literature review',
        description: 'Summarize 6 recent IEEE papers and update the methodology comparison table.',
        category: 'Projects',
        priority: 'High',
        status: 'pending',
        due_date: iso(now),
        due_time: '18:00',
        reminder_at: null,
        repeat_rule: 'none',
        tags: ['demo', 'btech', 'capstone'],
        is_favorite: true,
        sort_order: 0,
        subtasks: [
          { id: generateUuid(), task_id: task1, title: 'Download latest 3 papers', is_completed: true, sort_order: 0 },
          { id: generateUuid(), task_id: task1, title: 'Draft comparison matrix', is_completed: false, sort_order: 1 },
          { id: generateUuid(), task_id: task1, title: 'Share draft with guide', is_completed: false, sort_order: 2 },
        ],
        completed_at: null,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        title: 'Push PR for dashboard performance fix',
        description: 'Memoize table filtering and add unit tests for date range presets.',
        category: 'Internship',
        priority: 'High',
        status: 'pending',
        due_date: iso(now),
        due_time: '15:30',
        reminder_at: null,
        repeat_rule: 'none',
        tags: ['demo', 'react', 'pr'],
        is_favorite: false,
        sort_order: 1,
        subtasks: [],
        completed_at: null,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        title: 'Solve 2 medium Graph DSA problems',
        description: 'Focus on Dijkstra and topological sort patterns.',
        category: 'Learning',
        priority: 'Medium',
        status: 'completed',
        due_date: iso(now),
        due_time: null,
        reminder_at: null,
        repeat_rule: 'daily',
        tags: ['demo', 'dsa'],
        is_favorite: false,
        sort_order: 2,
        subtasks: [],
        completed_at: ts,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        title: 'Submit Operating Systems Lab Record',
        description: 'Print cover page and get faculty signature before Friday.',
        category: 'College',
        priority: 'Medium',
        status: 'pending',
        due_date: iso(addDays(now, 2)),
        due_time: '10:00',
        reminder_at: null,
        repeat_rule: 'none',
        tags: ['demo', 'lab'],
        is_favorite: false,
        sort_order: 3,
        subtasks: [],
        completed_at: null,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    notes: [
      {
        id: generateUuid(),
        title: 'React Performance Checklist (Demo)',
        content:
          'Key optimizations for interviews & internship:\n- Keep state localized before lifting.\n- Use memoization only when profiling shows real cost.\n- Virtualize large tables (>200 rows).\n- Lazy-load secondary routes with React.lazy + Suspense.\n- Debounce universal search queries (250ms).',
        category: 'Programming',
        color: '#EEF0FF',
        tags: ['demo', 'react', 'frontend'],
        is_pinned: true,
        is_favorite: true,
        is_archived: false,
        attachments: [],
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        title: 'System Design Quick Revision',
        content:
          'Remember: Load balancer -> Stateless API -> Cache (Redis) -> Read Replicas.\nAlways clarify read/write ratio, latency SLO, and storage growth before sketching boxes.',
        category: 'Interview Preparation',
        color: '#F3EFFE',
        tags: ['demo', 'interviews'],
        is_pinned: false,
        is_favorite: false,
        is_archived: false,
        attachments: [],
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        title: 'Internship Standup Questions',
        content:
          '- Confirm API pagination limits with backend lead.\n- Ask mentor for feedback on database indexing strategy.\n- Share weekly summary on Friday at 4 PM.',
        category: 'Internship',
        color: '#E8F7EF',
        tags: ['demo', 'internship'],
        is_pinned: false,
        is_favorite: false,
        is_archived: false,
        attachments: [],
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    diary_entries: [
      {
        id: generateUuid(),
        entry_date: iso(now),
        title: 'A calm and focused day (Demo)',
        mood: 'productive',
        content:
          'Wrapped up my morning revision without distractions and got great feedback from my mentor on code readability.',
        highlights: 'Clear standup update and smooth debugging session.',
        learned: 'How PostgreSQL GIN indexes speed up full-text search queries.',
        achievements: 'Completed 2 graph problems and organized final-year references.',
        mistakes: 'Checked my phone too often during the afternoon block.',
        challenges: 'Balancing lab record formatting with PR review changes.',
        gratitude: 'Supportive teammates and a quiet workspace.',
        tomorrow_plan: 'Start early with the literature review table before standup.',
        tags: ['demo', 'reflection'],
        images: [],
        is_favorite: true,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    habits: [
      {
        id: habit1,
        name: 'Coding practice',
        description: '45 mins of DSA or building projects',
        frequency: 'daily',
        target_per_week: 7,
        color: '#7C8CF8',
        reminder_time: '07:30',
        is_archived: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: habit2,
        name: 'Exercise',
        description: '30 mins walk, gym, or mobility',
        frequency: 'daily',
        target_per_week: 5,
        color: '#86CFA7',
        reminder_time: '06:30',
        is_archived: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: habit3,
        name: 'Reading',
        description: '20 pages of technical or non-fiction book',
        frequency: 'daily',
        target_per_week: 7,
        color: '#A78BFA',
        reminder_time: '21:30',
        is_archived: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: habit4,
        name: 'Drinking water',
        description: 'At least 2.5L throughout the day',
        frequency: 'daily',
        target_per_week: 7,
        color: '#F5C77E',
        reminder_time: '11:00',
        is_archived: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    habit_logs: habitLogs,
    subjects: [
      {
        id: subj1,
        name: 'Machine Learning',
        code: 'CS401',
        faculty_name: 'Dr. Nair',
        target_percentage: 75,
        initial_conducted: 14,
        initial_attended: 12,
        color: '#7C8CF8',
        exam_date: iso(addDays(now, 18)),
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: subj2,
        name: 'Cloud Computing',
        code: 'CS402',
        faculty_name: 'Prof. Kulkarni',
        target_percentage: 75,
        initial_conducted: 12,
        initial_attended: 8,
        color: '#A78BFA',
        exam_date: iso(addDays(now, 22)),
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: subj3,
        name: 'Information Security',
        code: 'CS403',
        faculty_name: 'Dr. Verma',
        target_percentage: 75,
        initial_conducted: 10,
        initial_attended: 9,
        color: '#86CFA7',
        exam_date: iso(addDays(now, 26)),
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: subj4,
        name: 'Distributed Systems',
        code: 'CS404',
        faculty_name: 'Prof. Rao',
        target_percentage: 75,
        initial_conducted: 8,
        initial_attended: 7,
        color: '#F5C77E',
        exam_date: iso(addDays(now, 30)),
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    attendance_records: attendanceRecords,
    study_sessions: [
      { id: generateUuid(), subject_id: subj1, topic_title: 'SVM & Kernel Trick', session_date: iso(now), duration_minutes: 95, notes: 'Practiced margin derivation', is_demo: true, created_at: ts },
      { id: generateUuid(), subject_id: subj3, topic_title: 'AES-GCM & TLS 1.3', session_date: iso(subDays(now, 1)), duration_minutes: 70, notes: 'Reviewed handshake flow', is_demo: true, created_at: ts },
      { id: generateUuid(), subject_id: subj2, topic_title: 'Kubernetes Pods & Services', session_date: iso(subDays(now, 2)), duration_minutes: 110, notes: 'Demo cluster walkthrough', is_demo: true, created_at: ts },
      { id: generateUuid(), subject_id: subj4, topic_title: 'Raft Consensus', session_date: iso(subDays(now, 3)), duration_minutes: 60, notes: 'Leader election notes', is_demo: true, created_at: ts },
      { id: generateUuid(), subject_id: subj1, topic_title: 'Decision Trees & Boosting', session_date: iso(subDays(now, 4)), duration_minutes: 85, notes: 'XGBoost intuition', is_demo: true, created_at: ts },
    ],
    study_topics: [
      { id: generateUuid(), subject_id: subj1, chapter: 'Unit 3', title: 'Random Forests & Gradient Boosting', kind: 'topic', due_date: null, is_completed: true, is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), subject_id: subj1, chapter: 'Unit 4', title: 'Neural Networks Backpropagation', kind: 'topic', due_date: iso(addDays(now, 5)), is_completed: false, is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), subject_id: subj2, chapter: 'Assignment 2', title: 'Containerized Microservice Report', kind: 'assignment', due_date: iso(addDays(now, 4)), is_completed: false, is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), subject_id: subj3, chapter: 'Mid-Sem', title: 'Cryptography & Auth Review', kind: 'exam', due_date: iso(addDays(now, 9)), is_completed: false, is_demo: true, created_at: ts, updated_at: ts },
    ],
    internship_details: {
      company_name: 'NovaStack Labs (Demo)',
      role: 'Software Engineering Intern',
      mentor_name: 'Ananya Sharma',
      mentor_contact: 'mentor@example.com',
      start_date: iso(subDays(now, 45)),
      end_date: iso(addDays(now, 75)),
      target_hours_per_day: 8,
      stipend: 'Demo Entry',
      notes: 'Frontend & API performance engineering internship.',
      updated_at: ts,
    },
    internship_logs: [
      {
        id: generateUuid(),
        log_date: iso(now),
        work_completed: 'Optimized analytics chart rendering and wrote Zod schemas for form inputs.',
        tasks_assigned: 'Fix re-render lag on filter change',
        technologies_used: ['React', 'TypeScript', 'Zod', 'Recharts'],
        hours_worked: 7.5,
        challenges: 'Avoiding unnecessary state updates during debounced typing.',
        solutions: 'Memoized derived dataset and isolated search input state.',
        learning_outcomes: 'Clean separation between query state and display transforms.',
        next_day_plan: 'Address PR feedback and test mobile layouts.',
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: generateUuid(),
        log_date: iso(subDays(now, 1)),
        work_completed: 'Reviewed Supabase RLS policies and added automated test checklist.',
        tasks_assigned: 'Audit document bucket access policies',
        technologies_used: ['PostgreSQL', 'Supabase', 'RLS'],
        hours_worked: 8,
        challenges: 'Ensuring storage folder prefixes matched authenticated UID.',
        solutions: 'Used storage.foldername(name)[1] = auth.uid()::text.',
        learning_outcomes: 'Defense-in-depth authorization at the database layer.',
        next_day_plan: 'Profile frontend analytics view.',
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    events: [
      { id: generateUuid(), title: 'Weekly Internship Sync', description: 'Demo sprint updates with mentor', category: 'Internship', event_date: iso(addDays(now, 1)), start_time: '11:00', end_time: '11:45', repeat_rule: 'weekly', reminder_minutes: 15, is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), title: 'Capstone Review I', description: 'Present architecture & prototype', category: 'College', event_date: iso(addDays(now, 3)), start_time: '14:00', end_time: '15:30', repeat_rule: 'none', reminder_minutes: 60, is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), title: 'InfoSec Internal Test', description: 'Units 1 and 2 syllabus', category: 'Exams', event_date: iso(addDays(now, 7)), start_time: '09:30', end_time: '11:00', repeat_rule: 'none', reminder_minutes: 120, is_demo: true, created_at: ts, updated_at: ts },
    ],
    expenses: [
      { id: generateUuid(), tx_type: 'income', amount: 18000, category: 'Stipend', tx_date: iso(subDays(now, 12)), title: 'Monthly Internship Stipend (Demo)', note: '', is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), tx_type: 'expense', amount: 420, category: 'Food', tx_date: iso(now), title: 'Campus lunch & coffee', note: '', is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), tx_type: 'expense', amount: 650, category: 'Travel', tx_date: iso(subDays(now, 2)), title: 'Metro pass recharge', note: '', is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), tx_type: 'expense', amount: 1299, category: 'Education', tx_date: iso(subDays(now, 5)), title: 'Technical book & course notes', note: '', is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), tx_type: 'expense', amount: 890, category: 'Bills', tx_date: iso(subDays(now, 7)), title: 'Mobile & fiber internet bill', note: '', is_demo: true, created_at: ts, updated_at: ts },
      { id: generateUuid(), tx_type: 'expense', amount: 1450, category: 'Shopping', tx_date: iso(subDays(now, 9)), title: 'USB-C hub for laptop', note: '', is_demo: true, created_at: ts, updated_at: ts },
    ],
    goals: [
      {
        id: goal1,
        title: 'Secure a Full-Time Software Engineer Role (Demo)',
        description: 'Prepare DSA, core CS subjects, and ship polished final-year project portfolio.',
        category: 'Career',
        target_date: iso(addDays(now, 120)),
        progress: 50,
        is_completed: false,
        completed_at: null,
        milestones: [
          { id: generateUuid(), goal_id: goal1, title: 'Revise Top 100 DSA patterns', is_completed: true, due_date: iso(addDays(now, 15)) },
          { id: generateUuid(), goal_id: goal1, title: 'Polish resume & LinkedIn', is_completed: true, due_date: iso(addDays(now, 25)) },
          { id: generateUuid(), goal_id: goal1, title: 'Complete 5 mock interviews', is_completed: false, due_date: iso(addDays(now, 60)) },
          { id: generateUuid(), goal_id: goal1, title: 'Publish Capstone demo', is_completed: false, due_date: iso(addDays(now, 80)) },
        ],
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: goal2,
        title: 'Maintain 8.8+ CGPA in Final Year',
        description: 'Stay above 80% attendance and revise weekly instead of cramming.',
        category: 'Academic',
        target_date: iso(addDays(now, 95)),
        progress: 33,
        is_completed: false,
        completed_at: null,
        milestones: [
          { id: generateUuid(), goal_id: goal2, title: 'Finish Unit 1-2 notes for all subjects', is_completed: true, due_date: null },
          { id: generateUuid(), goal_id: goal2, title: 'Score 85%+ in Mid-Sem', is_completed: false, due_date: null },
          { id: generateUuid(), goal_id: goal2, title: 'Submit project thesis on time', is_completed: false, due_date: null },
        ],
        is_demo: true,
        created_at: ts,
        updated_at: ts,
      },
    ],
    documents: [],
    notifications: [
      {
        id: generateUuid(),
        title: 'Demo Data Loaded',
        body: 'Sample items are marked with a demo badge. You can remove them anytime in Settings.',
        kind: 'reminder',
        is_sensitive: false,
        is_read: false,
        link_path: '/settings',
        scheduled_for: ts,
        created_at: ts,
      },
    ],
  };
}
