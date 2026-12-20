import React, { useState } from 'react';
import { Plus, Target, CheckCircle2, Circle, Trash2, Trophy } from 'lucide-react';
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
import { generateUuid } from '@/lib/crypto';
import type { Goal, GoalCategory } from '@/types';

const CATEGORIES: GoalCategory[] = [
  'Academic',
  'Career',
  'Technical Skills',
  'Personal Development',
  'Financial',
  'Health and Fitness',
];

export const GoalsPage: React.FC = () => {
  const { data, addGoal, updateGoal, deleteGoal, notify } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Career');
  const [targetDate, setTargetDate] = useState('');
  const [milestonesText, setMilestonesText] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const goalId = generateUuid();
    const milestones = milestonesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((m) => ({ id: generateUuid(), goal_id: goalId, title: m, is_completed: false, due_date: null }));
    addGoal({
      title: title.trim(),
      description: description.trim(),
      category,
      target_date: targetDate || null,
      progress: 0,
      is_completed: false,
      completed_at: null,
      milestones,
    });
    setTitle('');
    setDescription('');
    setTargetDate('');
    setMilestonesText('');
    setModalOpen(false);
    notify('Goal created.');
  };

  const toggleMilestone = (goal: Goal, milestoneId: string) => {
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, is_completed: !m.is_completed } : m,
    );
    const doneCount = nextMilestones.filter((m) => m.is_completed).length;
    const progress = nextMilestones.length > 0 ? Math.round((doneCount / nextMilestones.length) * 100) : goal.progress;
    const is_completed = nextMilestones.length > 0 ? doneCount === nextMilestones.length : goal.is_completed;
    updateGoal(goal.id, {
      milestones: nextMilestones,
      progress,
      is_completed,
      completed_at: is_completed ? new Date().toISOString() : null,
    });
  };

  const completedGoals = data.goals.filter((g) => g.is_completed).length;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Goals & Achievements"
        subtitle="Turn long-term ambitions into measurable milestones."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> New Goal
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Active Goals</p>
          <p className="text-2xl font-bold text-ink mt-1">{data.goals.length - completedGoals}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Achieved</p>
          <p className="text-2xl font-bold text-success-text mt-1 flex items-center gap-1.5">
            <Trophy className="w-5 h-5" /> {completedGoals}
          </p>
        </Card>
        <Card className="p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-ink-secondary">Avg Progress</p>
          <p className="text-2xl font-bold text-ink mt-1">
            {data.goals.length > 0
              ? Math.round(data.goals.reduce((s, g) => s + g.progress, 0) / data.goals.length)
              : 0}
            %
          </p>
        </Card>
      </div>

      {data.goals.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="No goals set yet"
          description="Add career, academic, health, or financial goals with actionable milestones."
          action={<Button onClick={() => setModalOpen(true)}>Set Your First Goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.goals.map((goal) => (
            <Card key={goal.id} className="p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className={`text-sm font-bold ${goal.is_completed ? 'text-success-text' : 'text-ink'}`}>
                      {goal.title}
                    </h3>
                    <Badge tone={goal.is_completed ? 'success' : 'primary'}>{goal.category}</Badge>
                    {goal.is_demo && <Badge tone="secondary">Demo</Badge>}
                  </div>
                  {goal.description && <p className="text-xs text-ink-secondary mt-1">{goal.description}</p>}
                  {goal.target_date && (
                    <p className="text-[11px] text-ink-tertiary mt-1">Target: {goal.target_date}</p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => setDeleteId(goal.id)}>
                  <Trash2 className="w-4 h-4 text-danger-text" />
                </Button>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-secondary">Progress</span>
                  <span className="font-semibold text-ink">{goal.progress}%</span>
                </div>
                <ProgressBar value={goal.progress} colorClass={goal.is_completed ? 'bg-success' : 'bg-primary'} />
              </div>

              {goal.milestones.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {goal.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(goal, m.id)}
                      className="w-full text-left flex items-center gap-2 p-2 rounded-lg bg-bg-subtle hover:bg-surface-muted transition-colors text-xs"
                    >
                      {m.is_completed ? (
                        <CheckCircle2 className="w-4 h-4 text-success-text shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-ink-tertiary shrink-0" />
                      )}
                      <span className={m.is_completed ? 'line-through text-ink-tertiary' : 'text-ink'}>
                        {m.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button
                  variant={goal.is_completed ? 'secondary' : 'soft'}
                  size="sm"
                  onClick={() =>
                    updateGoal(goal.id, {
                      is_completed: !goal.is_completed,
                      progress: !goal.is_completed ? 100 : goal.progress,
                      completed_at: !goal.is_completed ? new Date().toISOString() : null,
                    })
                  }
                >
                  {goal.is_completed ? 'Reopen' : 'Mark Achieved'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Goal">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input label="Goal title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as GoalCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input label="Target date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </div>
          <Textarea label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <Textarea
            label="Milestones (one per line)"
            rows={4}
            value={milestonesText}
            onChange={(e) => setMilestonesText(e.target.value)}
            placeholder={'Finish DSA sheet\nUpdate resume\nGive 5 mock interviews'}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Create Goal</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Goal"
        message="This goal and its milestones will be removed."
        onConfirm={() => {
          if (deleteId) {
            deleteGoal(deleteId);
            notify('Goal deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
