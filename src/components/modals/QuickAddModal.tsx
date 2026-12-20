import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { todayIso } from '@/lib/calculations';
import type { DiaryMood, EventCategory, ExpenseCategory, NoteCategory, TaskCategory, TaskPriority } from '@/types';

export const QuickAddModal: React.FC = () => {
  const {
    quickAddType,
    setQuickAddType,
    addTask,
    addNote,
    addDiaryEntry,
    addExpense,
    addEvent,
    addHabit,
    notify,
  } = useApp();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(todayIso());
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [amount, setAmount] = useState('');
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [mood, setMood] = useState<DiaryMood>('calm');

  if (!quickAddType) return null;

  const resetAndClose = () => {
    setTitle('');
    setBody('');
    setDate(todayIso());
    setCategory('');
    setAmount('');
    setQuickAddType(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && quickAddType !== 'diary') return;

    if (quickAddType === 'task') {
      addTask({
        title: title.trim(),
        description: body.trim(),
        category: (category as TaskCategory) || 'Personal',
        priority,
        status: 'pending',
        due_date: date || null,
        due_time: null,
        reminder_at: null,
        repeat_rule: 'none',
        tags: [],
        is_favorite: false,
        subtasks: [],
        completed_at: null,
      });
      notify('Task created.');
    } else if (quickAddType === 'note') {
      addNote({
        title: title.trim(),
        content: body,
        category: (category as NoteCategory) || 'Personal Ideas',
        color: '#FFFFFF',
        tags: [],
        is_pinned: false,
        is_favorite: false,
        is_archived: false,
        attachments: [],
      });
      notify('Note saved.');
    } else if (quickAddType === 'diary') {
      addDiaryEntry({
        entry_date: date,
        title: title.trim() || `Reflection • ${date}`,
        mood,
        content: body,
        highlights: '',
        learned: '',
        achievements: '',
        mistakes: '',
        challenges: '',
        gratitude: '',
        tomorrow_plan: '',
        tags: [],
        images: [],
        is_favorite: false,
      });
      notify('Diary entry saved privately.');
    } else if (quickAddType === 'expense') {
      const val = Number(amount);
      if (!Number.isFinite(val) || val <= 0) return;
      addExpense({
        tx_type: txType,
        amount: val,
        category: (category as ExpenseCategory) || (txType === 'income' ? 'Allowance' : 'Food'),
        tx_date: date,
        title: title.trim(),
        note: body.trim(),
      });
      notify(`${txType === 'income' ? 'Income' : 'Expense'} added.`);
    } else if (quickAddType === 'event') {
      addEvent({
        title: title.trim(),
        description: body.trim(),
        category: (category as EventCategory) || 'Personal',
        event_date: date,
        start_time: null,
        end_time: null,
        repeat_rule: 'none',
        reminder_minutes: 30,
      });
      notify('Event added to calendar.');
    } else if (quickAddType === 'habit') {
      addHabit({
        name: title.trim(),
        description: body.trim(),
        frequency: 'daily',
        target_per_week: 7,
        color: '#7C8CF8',
        reminder_time: null,
        is_archived: false,
      });
      notify('Habit created.');
    }
    resetAndClose();
  };

  const titles = {
    task: 'Quick Add Task',
    note: 'Quick Add Note',
    diary: 'Quick Diary Entry',
    expense: 'Quick Add Transaction',
    event: 'Quick Add Event',
    habit: 'Quick Add Habit',
  };

  return (
    <Modal open onClose={resetAndClose} title={titles[quickAddType]}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <Input
          label={quickAddType === 'habit' ? 'Habit name' : 'Title'}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={quickAddType === 'diary' ? 'How would you title today?' : 'Enter title...'}
          required={quickAddType !== 'diary'}
          autoFocus
        />

        {quickAddType === 'expense' && (
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" value={txType} onChange={(e) => setTxType(e.target.value as 'expense' | 'income')}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
            <Input
              label="Amount"
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              required
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {quickAddType !== 'note' && quickAddType !== 'habit' && (
            <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          )}

          {quickAddType === 'task' && (
            <>
              <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
              <Select label="Category" value={category || 'Personal'} onChange={(e) => setCategory(e.target.value)}>
                {['College', 'Internship', 'Personal', 'Learning', 'Projects', 'Family', 'Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </>
          )}

          {quickAddType === 'note' && (
            <Select label="Category" value={category || 'Personal Ideas'} onChange={(e) => setCategory(e.target.value)}>
              {['Programming', 'College', 'Internship', 'Interview Preparation', 'Personal Ideas', 'Projects', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          )}

          {quickAddType === 'diary' && (
            <Select label="Mood" value={mood} onChange={(e) => setMood(e.target.value as DiaryMood)}>
              {['happy', 'calm', 'grateful', 'productive', 'tired', 'stressed', 'sad', 'anxious'].map((m) => (
                <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
              ))}
            </Select>
          )}

          {quickAddType === 'event' && (
            <Select label="Category" value={category || 'Personal'} onChange={(e) => setCategory(e.target.value)}>
              {['College', 'Internship', 'Exams', 'Meetings', 'Personal', 'Birthdays', 'Deadlines'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          )}

          {quickAddType === 'expense' && (
            <Select
              label="Category"
              value={category || (txType === 'income' ? 'Allowance' : 'Food')}
              onChange={(e) => setCategory(e.target.value)}
            >
              {(txType === 'income'
                ? ['Stipend', 'Allowance', 'Freelance', 'Other']
                : ['Food', 'Travel', 'Education', 'Shopping', 'Entertainment', 'Bills', 'Other']
              ).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          )}
        </div>

        <Textarea
          label={quickAddType === 'diary' ? 'Write your thoughts...' : 'Details / Notes'}
          rows={quickAddType === 'diary' || quickAddType === 'note' ? 4 : 2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Optional details..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={resetAndClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Modal>
  );
};
