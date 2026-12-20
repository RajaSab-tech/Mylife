import React, { useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Edit3,
  GripVertical,
  Star,
  Calendar as CalIcon,
  Repeat,
  Tag,
  CheckSquare,
  ListChecks,
} from 'lucide-react';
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
  Textarea,
} from '@/components/ui';
import { isOverdue, todayIso } from '@/lib/calculations';
import { generateUuid } from '@/lib/crypto';
import type { RepeatRule, Subtask, Task, TaskCategory, TaskPriority } from '@/types';

const CATEGORIES: TaskCategory[] = ['College', 'Internship', 'Personal', 'Learning', 'Projects', 'Family', 'Other'];
type TaskView = 'today' | 'upcoming' | 'all' | 'completed' | 'overdue';

export const TasksPage: React.FC = () => {
  const { data, addTask, updateTask, deleteTask, reorderTasks, notify } = useApp();
  const [view, setView] = useState<TaskView>('all');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Personal');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [dueDate, setDueDate] = useState(todayIso());
  const [dueTime, setDueTime] = useState('');
  const [repeatRule, setRepeatRule] = useState<RepeatRule>('none');
  const [tagsRaw, setTagsRaw] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSub, setNewSub] = useState('');

  const today = todayIso();

  const stats = useMemo(() => {
    const total = data.tasks.length;
    const completed = data.tasks.filter((t) => t.status === 'completed').length;
    const overdue = data.tasks.filter((t) => isOverdue(t.due_date, t.status)).length;
    return { total, completed, pending: total - completed, overdue, pct: total ? Math.round((completed / total) * 100) : 0 };
  }, [data.tasks]);

  const filtered = useMemo(() => {
    return [...data.tasks]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((t) => {
        if (view === 'today') return t.due_date === today && t.status === 'pending';
        if (view === 'upcoming') return Boolean(t.due_date && t.due_date > today && t.status === 'pending');
        if (view === 'completed') return t.status === 'completed';
        if (view === 'overdue') return isOverdue(t.due_date, t.status);
        return true;
      })
      .filter((t) => (catFilter === 'All' ? true : t.category === catFilter))
      .filter((t) => (priorityFilter === 'All' ? true : t.priority === priorityFilter));
  }, [data.tasks, view, catFilter, priorityFilter, today]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Personal');
    setPriority('Medium');
    setDueDate(today);
    setDueTime('');
    setRepeatRule('none');
    setTagsRaw('');
    setSubtasks([]);
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    setTitle(t.title);
    setDescription(t.description);
    setCategory(t.category);
    setPriority(t.priority);
    setDueDate(t.due_date || '');
    setDueTime(t.due_time || '');
    setRepeatRule(t.repeat_rule);
    setTagsRaw(t.tags.join(', '));
    setSubtasks(t.subtasks);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      due_date: dueDate || null,
      due_time: dueTime || null,
      reminder_at: null,
      repeat_rule: repeatRule,
      tags,
      subtasks,
    };
    if (editing) {
      updateTask(editing.id, payload);
      notify('Task updated.');
    } else {
      addTask({ ...payload, status: 'pending', is_favorite: false, completed_at: null });
      notify('Task added.');
    }
    setModalOpen(false);
  };

  const addSubtaskItem = () => {
    if (!newSub.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: generateUuid(), task_id: editing?.id ?? 'new', title: newSub.trim(), is_completed: false, sort_order: prev.length },
    ]);
    setNewSub('');
  };

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ordered = [...data.tasks].sort((a, b) => a.sort_order - b.sort_order).map((t) => t.id);
    const fromIdx = ordered.indexOf(dragId);
    const toIdx = ordered.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, dragId);
    reorderTasks(ordered);
    setDragId(null);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Tasks"
        subtitle="Stay focused across college, internship, projects, and life."
        actions={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> New Task
          </Button>
        }
      />

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Completion Rate</p>
          <p className="text-xl font-bold text-ink mt-1">{stats.pct}%</p>
          <ProgressBar value={stats.pct} colorClass="bg-success" className="mt-2 h-1.5" />
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Pending</p>
          <p className="text-xl font-bold text-ink mt-1">{stats.pending}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Completed</p>
          <p className="text-xl font-bold text-success-text mt-1">{stats.completed}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Overdue</p>
          <p className="text-xl font-bold text-danger-text mt-1">{stats.overdue}</p>
        </Card>
      </div>

      {/* View Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['all', 'All Tasks'],
              ['today', 'Today'],
              ['upcoming', 'Upcoming'],
              ['completed', 'Completed'],
              ['overdue', 'Overdue'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                view === id ? 'bg-primary text-white' : 'bg-surface border border-line text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 px-3 rounded-xl bg-surface border border-line text-xs text-ink"
            aria-label="Filter by category"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 px-3 rounded-xl bg-surface border border-line text-xs text-ink"
            aria-label="Filter by priority"
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-6 h-6" />}
          title="No tasks in this view"
          description="Create a task with deadlines, subtasks, priority, and repeating schedule."
          action={
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" /> Add Task
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((task) => {
            const done = task.status === 'completed';
            const overdue = isOverdue(task.due_date, task.status);
            const subDone = task.subtasks.filter((s) => s.is_completed).length;

            return (
              <Card
                key={task.id}
                draggable
                onDragStart={() => setDragId(task.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(task.id)}
                className="p-4 hover:border-line-strong transition-all"
              >
                <div className="flex items-start gap-3">
                  <span className="hidden sm:flex text-ink-tertiary cursor-grab pt-1" title="Drag to reorder">
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateTask(task.id, {
                        status: done ? 'pending' : 'completed',
                        completed_at: done ? null : new Date().toISOString(),
                      })
                    }
                    className="pt-0.5 shrink-0"
                    aria-label={done ? 'Mark task incomplete' : 'Mark task complete'}
                  >
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-success-text" />
                    ) : (
                      <Circle className="w-5 h-5 text-ink-tertiary hover:text-primary" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <h3 className={`text-sm font-semibold ${done ? 'line-through text-ink-tertiary' : 'text-ink'}`}>
                        {task.title}
                      </h3>
                      <Badge
                        tone={
                          task.priority === 'High' ? 'danger' : task.priority === 'Medium' ? 'warning' : 'default'
                        }
                      >
                        {task.priority}
                      </Badge>
                      <Badge tone="primary">{task.category}</Badge>
                      {overdue && <Badge tone="danger">Overdue</Badge>}
                      {task.is_demo && <Badge tone="secondary">Demo</Badge>}
                    </div>

                    {task.description && (
                      <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{task.description}</p>
                    )}

                    <div className="flex items-center flex-wrap gap-3 mt-2 text-[11px] text-ink-tertiary">
                      {task.due_date && (
                        <span className="inline-flex items-center gap-1">
                          <CalIcon className="w-3 h-3" /> {task.due_date}
                          {task.due_time ? ` • ${task.due_time}` : ''}
                        </span>
                      )}
                      {task.repeat_rule !== 'none' && (
                        <span className="inline-flex items-center gap-1 capitalize">
                          <Repeat className="w-3 h-3" /> {task.repeat_rule}
                        </span>
                      )}
                      {task.subtasks.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ListChecks className="w-3 h-3" /> {subDone}/{task.subtasks.length} subtasks
                        </span>
                      )}
                      {task.tags.map((tag) => (
                        <span key={tag} className="inline-flex items-center gap-0.5 text-primary-text">
                          <Tag className="w-2.5 h-2.5" /> {tag}
                        </span>
                      ))}
                    </div>

                    {/* Inline subtasks */}
                    {task.subtasks.length > 0 && (
                      <div className="mt-2.5 pl-1 space-y-1">
                        {task.subtasks.map((sub) => (
                          <label key={sub.id} className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sub.is_completed}
                              onChange={() =>
                                updateTask(task.id, {
                                  subtasks: task.subtasks.map((s) =>
                                    s.id === sub.id ? { ...s, is_completed: !s.is_completed } : s,
                                  ),
                                })
                              }
                              className="rounded accent-primary"
                            />
                            <span className={sub.is_completed ? 'line-through text-ink-tertiary' : ''}>{sub.title}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => updateTask(task.id, { is_favorite: !task.is_favorite })}
                      aria-label="Favorite task"
                    >
                      <Star className={`w-4 h-4 ${task.is_favorite ? 'fill-warning text-warning' : ''}`} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(task)} aria-label="Edit task">
                      <Edit3 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteId(task.id)} aria-label="Delete task">
                      <Trash2 className="w-4 h-4 text-danger-text" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'Create Task'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input label="Task title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          <Textarea
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes, links, or steps..."
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </Select>
            <Select label="Repeat" value={repeatRule} onChange={(e) => setRepeatRule(e.target.value as RepeatRule)}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Due date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <Input label="Due time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
          <Input
            label="Tags (comma separated)"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="btech, urgent, dsa"
          />

          {/* Subtasks builder */}
          <div className="pt-2 border-t border-line">
            <p className="text-xs font-medium text-ink-secondary mb-2">Subtasks</p>
            <div className="flex gap-2 mb-2">
              <Input
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                placeholder="Add a subtask..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtaskItem();
                  }
                }}
              />
              <Button variant="secondary" onClick={addSubtaskItem}>Add</Button>
            </div>
            <div className="space-y-1.5">
              {subtasks.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-bg-subtle text-xs">
                  <span className="text-ink">{s.title}</span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== s.id))}
                    className="text-danger-text hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Update Task' : 'Create Task'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Task"
        message="Are you sure you want to delete this task and its subtasks?"
        onConfirm={() => {
          if (deleteId) {
            deleteTask(deleteId);
            notify('Task deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
