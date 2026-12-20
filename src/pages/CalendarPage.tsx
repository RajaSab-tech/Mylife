import React, { useMemo, useState } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  parseISO,
} from 'date-fns';
import { Plus, ChevronLeft, ChevronRight, Trash2, Calendar as CalIcon } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, Textarea } from '@/components/ui';
import { todayIso } from '@/lib/calculations';
import type { EventCategory, EventRepeatRule } from '@/types';

const CATEGORIES: EventCategory[] = ['College', 'Internship', 'Exams', 'Meetings', 'Personal', 'Birthdays', 'Deadlines'];

interface UnifiedItem {
  id: string;
  title: string;
  date: string;
  time?: string | null;
  source: 'event' | 'task' | 'study';
  label: string;
  tone: 'primary' | 'secondary' | 'danger' | 'warning' | 'success';
  rawEventId?: string;
}

export const CalendarPage: React.FC = () => {
  const { data, addEvent, deleteEvent, notify } = useApp();
  const [cursor, setCursor] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'agenda'>('month');
  const [selectedDay, setSelectedDay] = useState(todayIso());
  const [modalOpen, setModalOpen] = useState(false);

  // Add event draft
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('Personal');
  const [eventDate, setEventDate] = useState(todayIso());
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [repeatRule, setRepeatRule] = useState<EventRepeatRule>('none');

  // Unified items combining events, task deadlines, and study exams/assignments
  const allItems = useMemo<UnifiedItem[]>(() => {
    const list: UnifiedItem[] = [];
    data.events.forEach((e) => {
      list.push({
        id: `ev-${e.id}`,
        title: e.title,
        date: e.event_date,
        time: e.start_time,
        source: 'event',
        label: e.category,
        tone: e.category === 'Exams' || e.category === 'Deadlines' ? 'danger' : e.category === 'Internship' ? 'success' : 'primary',
        rawEventId: e.id,
      });
    });
    data.tasks.forEach((t) => {
      if (!t.due_date || t.status === 'completed') return;
      list.push({
        id: `tk-${t.id}`,
        title: t.title,
        date: t.due_date,
        time: t.due_time,
        source: 'task',
        label: `Task • ${t.priority}`,
        tone: t.priority === 'High' ? 'danger' : 'warning',
      });
    });
    data.study_topics.forEach((st) => {
      if (!st.due_date) return;
      list.push({
        id: `st-${st.id}`,
        title: st.title,
        date: st.due_date,
        source: 'study',
        label: st.kind,
        tone: st.kind === 'exam' ? 'danger' : 'secondary',
      });
    });
    return list;
  }, [data.events, data.tasks, data.study_topics]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor));
    const end = endOfWeek(endOfMonth(cursor));
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(parseISO(selectedDay));
    return Array.from({ length: 7 }).map((_, i) => addDays(start, i));
  }, [selectedDay]);

  const selectedDayItems = allItems
    .filter((i) => i.date === selectedDay)
    .sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addEvent({
      title: title.trim(),
      description: description.trim(),
      category,
      event_date: eventDate,
      start_time: startTime || null,
      end_time: endTime || null,
      repeat_rule: repeatRule,
      reminder_minutes: 30,
    });
    setTitle('');
    setDescription('');
    setStartTime('');
    setEndTime('');
    setModalOpen(false);
    notify('Event scheduled.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Calendar & Events"
        subtitle="Events, task deadlines, exams, and assignments unified in one view."
        actions={
          <Button
            onClick={() => {
              setEventDate(selectedDay);
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" /> Add Event
          </Button>
        }
      />

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="icon" onClick={() => setCursor((c) => subMonths(c, 1))} aria-label="Previous month">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold text-ink min-w-[130px] text-center">
            {format(cursor, 'MMMM yyyy')}
          </span>
          <Button variant="secondary" size="icon" onClick={() => setCursor((c) => addMonths(c, 1))} aria-label="Next month">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCursor(new Date());
              setSelectedDay(todayIso());
            }}
          >
            Today
          </Button>
        </div>

        <div className="flex rounded-xl border border-line bg-surface p-0.5">
          {(['month', 'week', 'agenda'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                view === v ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          {view === 'month' && (
            <Card className="p-3 sm:p-4 overflow-x-auto">
              <div className="min-w-[520px]">
                <div className="grid grid-cols-7 mb-2 text-center text-[11px] font-medium text-ink-secondary">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d} className="py-1">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthDays.map((day) => {
                    const iso = format(day, 'yyyy-MM-dd');
                    const items = allItems.filter((i) => i.date === iso);
                    const isSelected = iso === selectedDay;
                    const isToday = isSameDay(day, new Date());
                    const inMonth = isSameMonth(day, cursor);
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setSelectedDay(iso)}
                        className={`min-h-[76px] p-1.5 rounded-xl border text-left flex flex-col transition-all ${
                          isSelected
                            ? 'bg-primary-soft/60 border-primary'
                            : 'bg-bg-subtle/60 border-line hover:border-line-strong'
                        } ${!inMonth ? 'opacity-45' : ''}`}
                      >
                        <span
                          className={`text-[11px] font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-primary text-white' : 'text-ink'
                          }`}
                        >
                          {format(day, 'd')}
                        </span>
                        <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                          {items.slice(0, 2).map((item) => (
                            <p
                              key={item.id}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-surface border border-line truncate text-ink"
                            >
                              {item.title}
                            </p>
                          ))}
                          {items.length > 2 && (
                            <p className="text-[9px] text-ink-tertiary px-1">+{items.length - 2} more</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}

          {view === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const items = allItems.filter((i) => i.date === iso);
                return (
                  <Card
                    key={iso}
                    onClick={() => setSelectedDay(iso)}
                    className={`p-3 cursor-pointer ${iso === selectedDay ? 'border-primary bg-primary-soft/40' : ''}`}
                  >
                    <p className="text-[11px] text-ink-secondary">{format(day, 'EEE')}</p>
                    <p className="text-base font-bold text-ink">{format(day, 'd')}</p>
                    <div className="mt-2 space-y-1">
                      {items.length === 0 ? (
                        <p className="text-[10px] text-ink-tertiary">Clear</p>
                      ) : (
                        items.map((it) => (
                          <p key={it.id} className="text-[10px] p-1 rounded bg-surface border border-line truncate">
                            {it.title}
                          </p>
                        ))
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {view === 'agenda' && (
            <Card className="p-4 divide-y divide-line">
              {allItems.length === 0 ? (
                <p className="text-xs text-ink-secondary py-8 text-center">No scheduled events or deadlines yet.</p>
              ) : (
                [...allItems]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{item.title}</p>
                        <p className="text-xs text-ink-secondary">
                          {item.date} {item.time ? `• ${item.time}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge tone={item.tone}>{item.label}</Badge>
                        {item.rawEventId && (
                          <Button variant="ghost" size="icon" onClick={() => deleteEvent(item.rawEventId!)}>
                            <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </Card>
          )}
        </div>

        {/* Selected Day Agenda */}
        <div className="lg:col-span-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalIcon className="w-4 h-4 text-primary-text" />
                <h2 className="text-sm font-semibold text-ink">{selectedDay}</h2>
              </div>
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  setEventDate(selectedDay);
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="text-xs text-ink-secondary py-8 text-center">Nothing scheduled on this date.</p>
            ) : (
              <div className="space-y-2">
                {selectedDayItems.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-bg-subtle flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{item.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge tone={item.tone}>{item.label}</Badge>
                        {item.time && <span className="text-[10px] text-ink-tertiary">{item.time}</span>}
                      </div>
                    </div>
                    {item.rawEventId && (
                      <Button variant="ghost" size="icon" onClick={() => deleteEvent(item.rawEventId!)}>
                        <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Calendar Event">
        <form onSubmit={handleAdd} className="space-y-3.5">
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} required />
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as EventCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Start time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            <Input label="End time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            <Select label="Repeat" value={repeatRule} onChange={(e) => setRepeatRule(e.target.value as EventRepeatRule)}>
              <option value="none">None</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </Select>
          </div>
          <Textarea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Event</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
