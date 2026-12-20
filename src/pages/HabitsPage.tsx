import React, { useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Plus, Flame, Trash2, Check, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
} from '@/components/ui';
import { computeHabitStreaks, todayIso } from '@/lib/calculations';

const SUGGESTED_HABITS = [
  'Wake up early',
  'Exercise',
  'Coding practice',
  'Reading',
  'Drinking water',
  'Studying',
  'Practicing communication',
  'Sleeping on time',
];

const COLORS = ['#7C8CF8', '#A78BFA', '#86CFA7', '#F5C77E', '#F29A9A'];

export const HabitsPage: React.FC = () => {
  const { data, addHabit, deleteHabit, toggleHabitLog, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [color, setColor] = useState(COLORS[0]);

  const today = todayIso();
  const last14Days = useMemo(
    () =>
      Array.from({ length: 14 }).map((_, i) => {
        const d = subDays(new Date(), 13 - i);
        return { iso: format(d, 'yyyy-MM-dd'), day: format(d, 'EEE').slice(0, 1), num: format(d, 'd') };
      }),
    [],
  );

  const activeHabits = data.habits.filter((h) => !h.is_archived);
  const doneToday = activeHabits.filter((h) =>
    data.habit_logs.some((l) => l.habit_id === h.id && l.log_date === today && l.completed),
  ).length;
  const pctToday = activeHabits.length > 0 ? Math.round((doneToday / activeHabits.length) * 100) : 0;

  const monthlyPct = useMemo(() => {
    if (activeHabits.length === 0) return 0;
    const totalPossible = activeHabits.length * 14;
    const dateSet = new Set(last14Days.map((d) => d.iso));
    const completed = data.habit_logs.filter(
      (l) => dateSet.has(l.log_date) && activeHabits.some((h) => h.id === l.habit_id),
    ).length;
    return Math.round((completed / totalPossible) * 100);
  }, [activeHabits, data.habit_logs, last14Days]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addHabit({
      name: name.trim(),
      description: description.trim(),
      frequency,
      target_per_week: frequency === 'daily' ? 7 : 4,
      color,
      reminder_time: null,
      is_archived: false,
    });
    setName('');
    setDescription('');
    setModalOpen(false);
    notify('Habit added.');
  };

  const addPreset = (habitName: string) => {
    if (activeHabits.some((h) => h.name.toLowerCase() === habitName.toLowerCase())) {
      notify('Habit already exists.', 'info');
      return;
    }
    addHabit({
      name: habitName,
      description: '',
      frequency: 'daily',
      target_per_week: 7,
      color: COLORS[activeHabits.length % COLORS.length],
      reminder_time: null,
      is_archived: false,
    });
    notify(`Added "${habitName}".`);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Habit Tracker"
        subtitle="Build calm daily consistency with visual streaks and completion heatmaps."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> New Habit
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Completed Today</p>
          <p className="text-2xl font-bold text-ink mt-1">
            {doneToday}/{activeHabits.length}
          </p>
          <ProgressBar value={pctToday} colorClass="bg-success" className="mt-2 h-1.5" />
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">14-Day Consistency</p>
          <p className="text-2xl font-bold text-ink mt-1">{monthlyPct}%</p>
          <ProgressBar value={monthlyPct} colorClass="bg-primary" className="mt-2 h-1.5" />
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Active Habits</p>
          <p className="text-2xl font-bold text-ink mt-1">{activeHabits.length}</p>
          <p className="text-[11px] text-ink-secondary mt-1">Tap any cell to toggle history</p>
        </Card>
      </div>

      {/* Habit List + Calendar Grid */}
      {activeHabits.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon={<Flame className="w-6 h-6" />}
            title="No habits tracked yet"
            description="Create a custom habit or tap any suggested habit below to start."
            action={<Button onClick={() => setModalOpen(true)}>Add Custom Habit</Button>}
          />
          <Card className="p-4">
            <p className="text-xs font-semibold text-ink mb-2.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary-text" /> Quick-add suggested habits
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_HABITS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => addPreset(h)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-bg-subtle border border-line hover:bg-primary-soft hover:text-primary-text transition-colors"
                >
                  + {h}
                </button>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-3">
          {activeHabits.map((habit) => {
            const streaks = computeHabitStreaks(habit.id, data.habit_logs);
            const checkedToday = data.habit_logs.some(
              (l) => l.habit_id === habit.id && l.log_date === today && l.completed,
            );
            return (
              <Card key={habit.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleHabitLog(habit.id, today)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2 transition-all ${
                        checkedToday
                          ? 'text-white border-transparent shadow-sm'
                          : 'bg-bg-subtle border-line text-ink-tertiary hover:border-primary'
                      }`}
                      style={checkedToday ? { backgroundColor: habit.color } : undefined}
                      aria-label={`Toggle ${habit.name} for today`}
                    >
                      <Check className="w-5 h-5" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-ink truncate">{habit.name}</h3>
                        {habit.is_demo && <Badge tone="secondary">Demo</Badge>}
                      </div>
                      {habit.description && <p className="text-xs text-ink-secondary">{habit.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="warning">
                      <Flame className="w-3 h-3" /> {streaks.current}d
                    </Badge>
                    <Badge tone="success" className="hidden sm:inline-flex">
                      <Trophy className="w-3 h-3" /> Best {streaks.best}d
                    </Badge>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteId(habit.id)} aria-label="Delete habit">
                      <Trash2 className="w-4 h-4 text-danger-text" />
                    </Button>
                  </div>
                </div>

                {/* 14-day interactive heatmap grid */}
                <div className="overflow-x-auto pb-1">
                  <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 min-w-[420px]">
                    {last14Days.map((d) => {
                      const done = data.habit_logs.some(
                        (l) => l.habit_id === habit.id && l.log_date === d.iso && l.completed,
                      );
                      return (
                        <button
                          key={d.iso}
                          type="button"
                          onClick={() => toggleHabitLog(habit.id, d.iso)}
                          title={`${d.iso} — click to toggle`}
                          className={`flex flex-col items-center justify-center h-11 rounded-lg border text-[10px] transition-all ${
                            done
                              ? 'text-white border-transparent font-semibold'
                              : 'bg-bg-subtle border-line text-ink-tertiary hover:border-line-strong'
                          } ${d.iso === today ? 'ring-2 ring-primary/40' : ''}`}
                          style={done ? { backgroundColor: habit.color } : undefined}
                        >
                          <span className="opacity-80">{d.day}</span>
                          <span>{d.num}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Habit">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input label="Habit name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          <Input
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., 30 minutes daily"
          />
          <Select label="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly')}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Select>
          <div>
            <p className="text-xs font-medium text-ink-secondary mb-1.5">Color accent</p>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-ink scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Habit</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Habit"
        message="This will remove the habit and its streak history."
        onConfirm={() => {
          if (deleteId) {
            deleteHabit(deleteId);
            notify('Habit deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
