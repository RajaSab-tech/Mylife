import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import {
  CheckCircle2,
  Circle,
  Flame,
  GraduationCap,
  CalendarCheck,
  Briefcase,
  Calendar,
  FileText,
  Plus,
  Sparkles,
  ArrowRight,
  SlidersHorizontal,
  Quote,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '@/context/AppContext';
import { Badge, Button, Card, ProgressBar, Toggle } from '@/components/ui';
import { computeSubjectAttendance, getDailyQuote, getGreeting, todayIso } from '@/lib/calculations';

export const DashboardPage: React.FC = () => {
  const { data, updateTask, updateSettings, setQuickAddType, loadDemoData, removeDemoData } = useApp();
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const today = todayIso();
  const quote = getDailyQuote();
  const widgets = data.settings.dashboard_widgets;

  const isCompletelyEmpty =
    data.tasks.length === 0 &&
    data.notes.length === 0 &&
    data.habits.length === 0 &&
    data.subjects.length === 0;

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.due_date === today),
    [data.tasks, today],
  );
  const completedCount = data.tasks.filter((t) => t.status === 'completed').length;
  const pendingCount = data.tasks.filter((t) => t.status === 'pending').length;

  const activeHabits = data.habits.filter((h) => !h.is_archived);
  const habitsDoneToday = activeHabits.filter((h) =>
    data.habit_logs.some((l) => l.habit_id === h.id && l.log_date === today && l.completed),
  ).length;
  const habitPct = activeHabits.length > 0 ? Math.round((habitsDoneToday / activeHabits.length) * 100) : 0;

  const todayStudyMinutes = data.study_sessions
    .filter((s) => s.session_date === today)
    .reduce((sum, s) => sum + s.duration_minutes, 0);
  const todayStudyHours = (todayStudyMinutes / 60).toFixed(1);

  const attendanceSummary = useMemo(() => {
    if (data.subjects.length === 0) return { overall: 0, belowTarget: 0 };
    let attended = 0;
    let conducted = 0;
    let below = 0;
    data.subjects.forEach((s) => {
      const st = computeSubjectAttendance(s, data.attendance_records);
      attended += st.attended;
      conducted += st.conducted;
      if (st.belowTarget) below += 1;
    });
    return {
      overall: conducted > 0 ? Number(((attended / conducted) * 100).toFixed(1)) : 0,
      belowTarget: below,
    };
  }, [data.subjects, data.attendance_records]);

  const weeklyStudyChart = useMemo(() => {
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = subDays(new Date(), 6 - idx);
      const iso = format(d, 'yyyy-MM-dd');
      const mins = data.study_sessions
        .filter((s) => s.session_date === iso)
        .reduce((acc, s) => acc + s.duration_minutes, 0);
      const workHrs = data.internship_logs
        .filter((l) => l.log_date === iso)
        .reduce((acc, l) => acc + l.hours_worked, 0);
      return {
        day: format(d, 'EEE'),
        study: Number((mins / 60).toFixed(1)),
        internship: Number(workHrs.toFixed(1)),
      };
    });
  }, [data.study_sessions, data.internship_logs]);

  const totalInternshipHours = useMemo(
    () => data.internship_logs.reduce((sum, l) => sum + l.hours_worked, 0),
    [data.internship_logs],
  );

  const upcomingEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.event_date >= today)
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .slice(0, 4),
    [data.events, today],
  );

  const recentNotes = useMemo(
    () => [...data.notes].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 3),
    [data.notes],
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink">
            {getGreeting()}, {data.profile.full_name || 'Student'}
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {data.settings.has_demo_data && (
            <Button variant="danger" size="sm" onClick={removeDemoData}>
              <Trash2 className="w-3.5 h-3.5" /> Remove Demo Data
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen((v) => !v)}>
            <SlidersHorizontal className="w-3.5 h-3.5" /> Customize
          </Button>
        </div>
      </div>

      {/* Customize Widgets Drawer */}
      {customizeOpen && (
        <Card className="p-4 animate-fade-in">
          <p className="text-xs font-semibold text-ink mb-3">Dashboard Widgets</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['quote', 'Daily Quote'],
                ['tasks', 'Tasks'],
                ['habits', 'Habits'],
                ['study', 'Study Chart'],
                ['attendance', 'Attendance'],
                ['internship', 'Internship'],
                ['events', 'Upcoming Events'],
                ['notes', 'Recent Notes'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="p-2.5 rounded-xl bg-bg-subtle border border-line">
                <Toggle
                  checked={widgets[key]}
                  label={label}
                  onChange={(val) =>
                    updateSettings({
                      dashboard_widgets: { ...widgets, [key]: val },
                    })
                  }
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Honest Empty Onboarding Banner */}
      {isCompletelyEmpty && (
        <Card className="p-5 bg-primary-soft/55 border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink">Your fresh MyLife OS vault is ready</h2>
              <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                No fake sample statistics are shown. Start adding your real tasks, notes, and subjects — or optionally load clearly-labeled demo data to preview every chart.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={loadDemoData}>
              Load Demo Data
            </Button>
            <Button size="sm" onClick={() => setQuickAddType('task')}>
              <Plus className="w-4 h-4" /> First Task
            </Button>
          </div>
        </Card>
      )}

      {/* Quote Strip */}
      {widgets.quote && (
        <Card className="px-5 py-3.5 flex items-center justify-between gap-4 bg-gradient-to-r from-primary-soft/50 via-surface to-secondary-soft/40">
          <div className="flex items-start gap-3 min-w-0">
            <Quote className="w-4 h-4 text-primary-text shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-ink leading-relaxed">
              &ldquo;{quote.text}&rdquo;{' '}
              <span className="text-ink-tertiary text-xs ml-1">— {quote.author}</span>
            </p>
          </div>
        </Card>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-ink-secondary">Tasks</span>
            <div className="w-8 h-8 rounded-lg bg-primary-soft text-primary-text flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-ink">{completedCount}</p>
          <p className="text-[11px] text-ink-secondary mt-0.5">
            Completed • {pendingCount} pending
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-ink-secondary">Habits Today</span>
            <div className="w-8 h-8 rounded-lg bg-secondary-soft text-secondary flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-ink">{habitPct}%</p>
          <ProgressBar value={habitPct} colorClass="bg-secondary" className="mt-2 h-1.5" />
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-ink-secondary">Study Today</span>
            <div className="w-8 h-8 rounded-lg bg-success-soft text-success-text flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-ink">{todayStudyHours}h</p>
          <p className="text-[11px] text-ink-secondary mt-0.5">{todayStudyMinutes} minutes focused</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-ink-secondary">Attendance</span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                attendanceSummary.belowTarget > 0
                  ? 'bg-warning-soft text-warning-text'
                  : 'bg-success-soft text-success-text'
              }`}
            >
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-ink">
            {data.subjects.length > 0 ? `${attendanceSummary.overall}%` : '—'}
          </p>
          <p className="text-[11px] text-ink-secondary mt-0.5">
            {data.subjects.length === 0
              ? 'No subjects added yet'
              : attendanceSummary.belowTarget > 0
                ? `${attendanceSummary.belowTarget} subject below target`
                : 'All subjects on track'}
          </p>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-5">
          {/* Today's Tasks */}
          {widgets.tasks && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Today&apos;s Tasks</h2>
                  <p className="text-[11px] text-ink-secondary">
                    {todayTasks.filter((t) => t.status === 'completed').length} of {todayTasks.length} done today
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="soft" size="sm" onClick={() => setQuickAddType('task')}>
                    <Plus className="w-3.5 h-3.5" /> Add
                  </Button>
                  <Link to="/tasks" className="text-xs font-medium text-primary-text hover:underline flex items-center gap-1">
                    All <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {todayTasks.length === 0 ? (
                <div className="py-7 text-center text-xs text-ink-secondary rounded-xl bg-bg-subtle border border-dashed border-line">
                  No tasks scheduled for today. Enjoy the calm or add a priority task.
                </div>
              ) : (
                <div className="space-y-2">
                  {todayTasks.slice(0, 6).map((task) => {
                    const done = task.status === 'completed';
                    return (
                      <div
                        key={task.id}
                        className="flex items-center gap-3 p-3 rounded-xl bg-bg-subtle hover:bg-surface-muted transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateTask(task.id, {
                              status: done ? 'pending' : 'completed',
                              completed_at: done ? null : new Date().toISOString(),
                            })
                          }
                          className="text-primary-text shrink-0"
                          aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5 text-success-text" />
                          ) : (
                            <Circle className="w-5 h-5 text-ink-tertiary hover:text-primary" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-medium truncate ${done ? 'line-through text-ink-tertiary' : 'text-ink'}`}>
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-ink-secondary">
                            <span>{task.category}</span>
                            {task.due_time && <span>• {task.due_time}</span>}
                          </div>
                        </div>
                        <Badge
                          tone={
                            task.priority === 'High'
                              ? 'danger'
                              : task.priority === 'Medium'
                                ? 'warning'
                                : 'default'
                          }
                        >
                          {task.priority}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* Study & Internship Weekly Chart */}
          {widgets.study && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Weekly Focus Hours</h2>
                  <p className="text-[11px] text-ink-secondary">Study sessions vs. internship work logs (last 7 days)</p>
                </div>
                <Link to="/analytics" className="text-xs font-medium text-primary-text hover:underline">
                  Full Analytics
                </Link>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyStudyChart} margin={{ top: 6, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7C8CF8" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#7C8CF8" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="internGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#86CFA7" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#86CFA7" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: 'var(--color-border)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Area type="monotone" dataKey="study" name="Study (hrs)" stroke="#7C8CF8" strokeWidth={2} fill="url(#studyGrad)" />
                    <Area type="monotone" dataKey="internship" name="Internship (hrs)" stroke="#86CFA7" strokeWidth={2} fill="url(#internGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </div>

        {/* Right Side Panel */}
        <div className="space-y-4 sm:space-y-5">
          {/* Quick Actions */}
          <Card className="p-4">
            <h2 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-3">Quick Actions</h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['task', 'Task', CheckCircle2],
                  ['note', 'Note', FileText],
                  ['diary', 'Diary', Sparkles],
                  ['expense', 'Expense', CalendarCheck],
                  ['event', 'Event', Calendar],
                  ['habit', 'Habit', Flame],
                ] as const
              ).map(([type, label, Icon]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setQuickAddType(type)}
                  className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-bg-subtle hover:bg-primary-soft hover:text-primary-text transition-colors text-ink-secondary"
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[11px] font-medium">{label}</span>
                </button>
              ))}
            </div>
          </Card>

          {/* Internship Summary */}
          {widgets.internship && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-primary-text" />
                  <h2 className="text-sm font-semibold text-ink">Internship</h2>
                </div>
                <Link to="/internship" className="text-xs text-primary-text hover:underline">
                  Log work
                </Link>
              </div>
              {data.internship_details.company_name ? (
                <div>
                  <p className="text-sm font-semibold text-ink">{data.internship_details.company_name}</p>
                  <p className="text-xs text-ink-secondary">{data.internship_details.role}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl bg-bg-subtle">
                      <p className="text-[10px] text-ink-secondary">Work Logs</p>
                      <p className="text-lg font-bold text-ink">{data.internship_logs.length}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-bg-subtle">
                      <p className="text-[10px] text-ink-secondary">Total Hours</p>
                      <p className="text-lg font-bold text-ink">{totalInternshipHours.toFixed(1)}h</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Add your company and mentor details in Internship Tracker to summarize progress here.
                </p>
              )}
            </Card>
          )}

          {/* Upcoming Events */}
          {widgets.events && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-ink">Upcoming Events</h2>
                <Link to="/calendar" className="text-xs text-primary-text hover:underline">
                  Calendar
                </Link>
              </div>
              {upcomingEvents.length === 0 ? (
                <p className="text-xs text-ink-secondary">No upcoming events scheduled.</p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingEvents.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-3">
                      <div className="px-2 py-1 rounded-lg bg-primary-soft text-primary-text text-center shrink-0 min-w-[44px]">
                        <p className="text-[10px] font-semibold uppercase">{ev.event_date.slice(5, 7)}</p>
                        <p className="text-sm font-bold leading-none">{ev.event_date.slice(8, 10)}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">{ev.title}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {ev.category} {ev.start_time ? `• ${ev.start_time}` : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Recent Notes */}
          {widgets.notes && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-ink">Recent Notes</h2>
                <Link to="/notes" className="text-xs text-primary-text hover:underline">
                  All notes
                </Link>
              </div>
              {recentNotes.length === 0 ? (
                <p className="text-xs text-ink-secondary">No notes captured yet.</p>
              ) : (
                <div className="space-y-2">
                  {recentNotes.map((note) => (
                    <Link
                      key={note.id}
                      to="/notes"
                      className="block p-2.5 rounded-xl bg-bg-subtle hover:bg-surface-muted transition-colors"
                    >
                      <p className="text-xs font-semibold text-ink truncate">{note.title}</p>
                      <p className="text-[11px] text-ink-secondary line-clamp-1 mt-0.5">{note.content}</p>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
