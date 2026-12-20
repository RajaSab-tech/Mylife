import React, { useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Download, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApp } from '@/context/AppContext';
import { Button, Card, PageHeader, ProgressBar, Select } from '@/components/ui';
import { computeSubjectAttendance, getDateRangeFromPreset, matchesDateRange, todayIso } from '@/lib/calculations';
import { downloadCsv, formatCurrency } from '@/lib/security';
import type { DateFilterPreset } from '@/types';

export const AnalyticsPage: React.FC = () => {
  const { data, notify } = useApp();
  const [preset, setPreset] = useState<DateFilterPreset>('last30');

  const range = useMemo(() => getDateRangeFromPreset(preset), [preset]);

  const tasksInRange = data.tasks.filter((t) => matchesDateRange(t.created_at, range));
  const completedTasks = tasksInRange.filter((t) => t.status === 'completed').length;
  const taskRate = tasksInRange.length > 0 ? Math.round((completedTasks / tasksInRange.length) * 100) : 0;

  const studyMins = data.study_sessions
    .filter((s) => matchesDateRange(s.session_date, range))
    .reduce((sum, s) => sum + s.duration_minutes, 0);

  const internHrs = data.internship_logs
    .filter((l) => matchesDateRange(l.log_date, range))
    .reduce((sum, l) => sum + l.hours_worked, 0);

  const expenseSum = data.expenses
    .filter((e) => e.tx_type === 'expense' && matchesDateRange(e.tx_date, range))
    .reduce((sum, e) => sum + e.amount, 0);

  const avgAttendance = useMemo(() => {
    let att = 0;
    let cond = 0;
    data.subjects.forEach((s) => {
      const st = computeSubjectAttendance(s, data.attendance_records);
      att += st.attended;
      cond += st.conducted;
    });
    return cond > 0 ? Number(((att / cond) * 100).toFixed(1)) : 0;
  }, [data.subjects, data.attendance_records]);

  const dailySeries = useMemo(() => {
    const days = preset === 'last7' ? 7 : 14;
    return Array.from({ length: days }).map((_, idx) => {
      const d = subDays(new Date(), days - 1 - idx);
      const iso = format(d, 'yyyy-MM-dd');
      const study = Number(
        (
          data.study_sessions
            .filter((s) => s.session_date === iso)
            .reduce((sum, s) => sum + s.duration_minutes, 0) / 60
        ).toFixed(1),
      );
      const internship = Number(
        data.internship_logs
          .filter((l) => l.log_date === iso)
          .reduce((sum, l) => sum + l.hours_worked, 0)
          .toFixed(1),
      );
      const habits = data.habit_logs.filter((l) => l.log_date === iso && l.completed).length;
      return { day: format(d, 'MMM d'), study, internship, habits };
    });
  }, [data.study_sessions, data.internship_logs, data.habit_logs, preset]);

  const subjectAttendanceData = useMemo(
    () =>
      data.subjects.map((s) => ({
        name: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
        pct: computeSubjectAttendance(s, data.attendance_records).percentage,
      })),
    [data.subjects, data.attendance_records],
  );

  const exportFullReportCsv = () => {
    downloadCsv(
      `mylife-os-analytics-${todayIso()}.csv`,
      ['Metric', 'Value'],
      [
        ['Date Filter', preset],
        ['Tasks Completed', `${completedTasks} / ${tasksInRange.length} (${taskRate}%)`],
        ['Study Hours', (studyMins / 60).toFixed(1)],
        ['Internship Hours', internHrs.toFixed(1)],
        ['Overall Attendance %', avgAttendance],
        ['Expenses', expenseSum],
        ['Goals Completed', `${data.goals.filter((g) => g.is_completed).length} / ${data.goals.length}`],
      ],
    );
    notify('Analytics summary CSV exported.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Analytics & Reports"
        subtitle="Clear insights across productivity, study hours, attendance, internship, and finances."
        actions={
          <div className="flex items-center gap-2 flex-wrap no-print">
            <Select value={preset} onChange={(e) => setPreset(e.target.value as DateFilterPreset)} className="w-auto h-9 text-xs">
              <option value="last7">Last 7 days</option>
              <option value="last30">Last 30 days</option>
              <option value="thisMonth">This month</option>
              <option value="thisYear">This year</option>
              <option value="all">All time</option>
            </Select>
            <Button variant="secondary" size="sm" onClick={exportFullReportCsv}>
              <Download className="w-4 h-4" /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Export PDF
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-4 print-card">
          <p className="text-xs text-ink-secondary">Task Rate</p>
          <p className="text-2xl font-bold text-ink mt-1">{taskRate}%</p>
          <ProgressBar value={taskRate} colorClass="bg-primary" className="mt-2 h-1.5" />
        </Card>
        <Card className="p-4 print-card">
          <p className="text-xs text-ink-secondary">Study Hours</p>
          <p className="text-2xl font-bold text-ink mt-1">{(studyMins / 60).toFixed(1)}h</p>
        </Card>
        <Card className="p-4 print-card">
          <p className="text-xs text-ink-secondary">Internship</p>
          <p className="text-2xl font-bold text-ink mt-1">{internHrs.toFixed(1)}h</p>
        </Card>
        <Card className="p-4 print-card">
          <p className="text-xs text-ink-secondary">Attendance</p>
          <p className="text-2xl font-bold text-ink mt-1">{data.subjects.length ? `${avgAttendance}%` : '—'}</p>
        </Card>
        <Card className="p-4 col-span-2 lg:col-span-1 print-card">
          <p className="text-xs text-ink-secondary">Spending</p>
          <p className="text-2xl font-bold text-ink mt-1">{formatCurrency(expenseSum, data.settings.currency)}</p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 print-card">
          <h2 className="text-sm font-semibold text-ink mb-3">Study & Internship Hours Trend</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailySeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="study" name="Study (hrs)" stroke="#7C8CF8" strokeWidth={2.2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="internship" name="Internship (hrs)" stroke="#86CFA7" strokeWidth={2.2} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 print-card">
          <h2 className="text-sm font-semibold text-ink mb-3">Habit Completions per Day</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="habits" name="Habits done" fill="#A78BFA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {subjectAttendanceData.length > 0 && (
        <Card className="p-5 print-card">
          <h2 className="text-sm font-semibold text-ink mb-3">Subject-Wise Attendance %</h2>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectAttendanceData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pct" name="Attendance %" fill="#86CFA7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
};
