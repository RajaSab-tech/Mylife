import {
  format,
  parseISO,
  subDays,
  startOfMonth,
  endOfMonth,
  subMonths,
  startOfYear,
  isWithinInterval,
  isBefore,
  startOfDay,
} from 'date-fns';
import type { AttendanceRecord, DateFilterPreset, HabitLog, Subject } from '@/types';

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export interface AttendanceStats {
  attended: number;
  absent: number;
  leave: number;
  conducted: number; // attended + absent (leave excluded from conducted denominator)
  percentage: number;
  target: number;
  belowTarget: boolean;
  classesNeeded: number; // consecutive classes to attend to reach target
  safeToMiss: number; // classes that can be missed while staying >= target
}

export function computeSubjectAttendance(subject: Subject, records: AttendanceRecord[]): AttendanceStats {
  const subjectRecords = records.filter((r) => r.record_type === 'college' && r.subject_id === subject.id);
  const attendedLogs = subjectRecords.filter((r) => r.status === 'present').length;
  const absentLogs = subjectRecords.filter((r) => r.status === 'absent').length;
  const leaveLogs = subjectRecords.filter((r) => r.status === 'leave').length;

  const attended = subject.initial_attended + attendedLogs;
  const conducted = subject.initial_conducted + attendedLogs + absentLogs;
  const percentage = conducted > 0 ? (attended / conducted) * 100 : 100;
  const target = subject.target_percentage;
  const t = target / 100;

  let classesNeeded = 0;
  let safeToMiss = 0;

  if (conducted > 0 && percentage < target) {
    if (t >= 1) {
      classesNeeded = Infinity;
    } else {
      // (attended + x) / (conducted + x) >= t  =>  x >= (t*conducted - attended) / (1 - t)
      classesNeeded = Math.max(0, Math.ceil((t * conducted - attended) / (1 - t)));
    }
  } else if (conducted > 0 && t > 0) {
    // attended / (conducted + m) >= t  =>  m <= (attended / t) - conducted
    safeToMiss = Math.max(0, Math.floor(attended / t - conducted));
  }

  return {
    attended,
    absent: Math.max(0, conducted - attended),
    leave: leaveLogs,
    conducted,
    percentage: Number(percentage.toFixed(1)),
    target,
    belowTarget: conducted > 0 && percentage < target,
    classesNeeded: Number.isFinite(classesNeeded) ? classesNeeded : 0,
    safeToMiss,
  };
}

export function computeHabitStreaks(habitId: string, logs: HabitLog[]): { current: number; best: number; total: number } {
  const dates = Array.from(
    new Set(logs.filter((l) => l.habit_id === habitId && l.completed).map((l) => l.log_date)),
  ).sort();

  if (dates.length === 0) return { current: 0, best: 0, total: 0 };

  const dateSet = new Set(dates);
  const today = startOfDay(new Date());
  let current = 0;

  // Allow streak to stay alive if completed today OR yesterday
  let cursor = dateSet.has(format(today, 'yyyy-MM-dd')) ? today : subDays(today, 1);
  while (dateSet.has(format(cursor, 'yyyy-MM-dd'))) {
    current += 1;
    cursor = subDays(cursor, 1);
  }

  // Best streak scan
  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = parseISO(dates[i - 1]);
    const curr = parseISO(dates[i]);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  return { current, best, total: dates.length };
}

export function getDateRangeFromPreset(
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string,
): { start: Date; end: Date } | null {
  const now = new Date();
  const today = startOfDay(now);
  const endOfToday = new Date(today);
  endOfToday.setHours(23, 59, 59, 999);

  switch (preset) {
    case 'all':
      return null;
    case 'today':
      return { start: today, end: endOfToday };
    case 'yesterday': {
      const y = subDays(today, 1);
      const yEnd = new Date(y);
      yEnd.setHours(23, 59, 59, 999);
      return { start: y, end: yEnd };
    }
    case 'last7':
      return { start: subDays(today, 6), end: endOfToday };
    case 'last30':
      return { start: subDays(today, 29), end: endOfToday };
    case 'thisMonth':
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case 'prevMonth': {
      const pm = subMonths(now, 1);
      return { start: startOfMonth(pm), end: endOfMonth(pm) };
    }
    case 'thisYear':
      return { start: startOfYear(now), end: endOfToday };
    case 'custom': {
      if (!customStart && !customEnd) return null;
      const start = customStart ? startOfDay(parseISO(customStart)) : new Date(2000, 0, 1);
      const end = customEnd ? new Date(startOfDay(parseISO(customEnd)).getTime() + 86399999) : endOfToday;
      return { start, end };
    }
  }
}

export function matchesDateRange(isoDate: string | null | undefined, range: { start: Date; end: Date } | null): boolean {
  if (!range) return true;
  if (!isoDate) return false;
  try {
    const d = isoDate.length === 10 ? parseISO(isoDate) : new Date(isoDate);
    if (Number.isNaN(d.getTime())) return false;
    return isWithinInterval(d, { start: range.start, end: range.end });
  } catch {
    return false;
  }
}

export function isOverdue(dueDate: string | null, status: 'pending' | 'completed'): boolean {
  if (!dueDate || status === 'completed') return false;
  try {
    return isBefore(parseISO(dueDate), startOfDay(new Date()));
  } catch {
    return false;
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const DAILY_QUOTES = [
  { text: 'Small disciplined steps every day quietly build extraordinary results.', author: 'Daily Focus' },
  { text: 'Clarity comes from action, not from waiting for the perfect moment.', author: 'Momentum' },
  { text: 'Protect your energy, focus on what matters, and let consistency win.', author: 'Calm Growth' },
  { text: 'A single focused hour beats three distracted ones.', author: 'Deep Work' },
  { text: 'Your future self is built from the habits you repeat today.', author: 'Habits' },
  { text: 'Learn one real thing today, document it, and move forward.', author: 'Engineering Craft' },
  { text: 'Progress does not need to be loud to be meaningful.', author: 'Reflection' },
];

export function getDailyQuote() {
  const dayIndex = Math.floor(Date.now() / 86_400_000) % DAILY_QUOTES.length;
  return DAILY_QUOTES[dayIndex];
}
