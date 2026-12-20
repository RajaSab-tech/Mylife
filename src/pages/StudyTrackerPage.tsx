import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Save,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  GraduationCap,
  Clock,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
} from '@/components/ui';
import { todayIso } from '@/lib/calculations';

export const StudyTrackerPage: React.FC = () => {
  const {
    data,
    addStudySession,
    deleteStudySession,
    addStudyTopic,
    updateStudyTopic,
    deleteStudyTopic,
    notify,
  } = useApp();

  // Live Study Timer
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [timerSubjectId, setTimerSubjectId] = useState<string>('');
  const [timerTopic, setTimerTopic] = useState('');

  // Manual topic modal
  const [topicModal, setTopicModal] = useState(false);
  const [subjId, setSubjId] = useState('');
  const [chapter, setChapter] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'topic' | 'assignment' | 'exam'>('topic');
  const [dueDate, setDueDate] = useState('');

  // Manual session modal
  const [sessionModal, setSessionModal] = useState(false);
  const [manMins, setManMins] = useState('45');
  const [manTopic, setManTopic] = useState('');
  const [manSubj, setManSubj] = useState('');
  const [manDate, setManDate] = useState(todayIso());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const formattedTime = useMemo(() => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }, [seconds]);

  const saveTimerSession = () => {
    const mins = Math.max(1, Math.round(seconds / 60));
    addStudySession({
      subject_id: timerSubjectId || null,
      topic_title: timerTopic.trim() || 'Focused Study Session',
      session_date: todayIso(),
      duration_minutes: mins,
      notes: '',
    });
    setRunning(false);
    setSeconds(0);
    setTimerTopic('');
    notify(`Saved ${mins} minute study session!`);
  };

  const totalMinutes = data.study_sessions.reduce((sum, s) => sum + s.duration_minutes, 0);
  const completedTopics = data.study_topics.filter((t) => t.is_completed).length;
  const syllabusPct = data.study_topics.length > 0 ? Math.round((completedTopics / data.study_topics.length) * 100) : 0;

  const subjectChart = useMemo(() => {
    const map = new Map<string, number>();
    data.study_sessions.forEach((s) => {
      const subjName = data.subjects.find((sub) => sub.id === s.subject_id)?.name ?? 'General';
      map.set(subjName, (map.get(subjName) ?? 0) + s.duration_minutes);
    });
    return Array.from(map.entries()).map(([name, mins]) => ({
      name: name.length > 14 ? `${name.slice(0, 12)}…` : name,
      hours: Number((mins / 60).toFixed(1)),
    }));
  }, [data.study_sessions, data.subjects]);

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjId) return;
    addStudyTopic({
      subject_id: subjId,
      chapter: chapter.trim(),
      title: title.trim(),
      kind,
      due_date: dueDate || null,
      is_completed: false,
    });
    setTitle('');
    setChapter('');
    setDueDate('');
    setTopicModal(false);
    notify('Added to study syllabus.');
  };

  const handleAddManualSession = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(manMins) || 30);
    addStudySession({
      subject_id: manSubj || null,
      topic_title: manTopic.trim() || 'Study Session',
      session_date: manDate,
      duration_minutes: mins,
      notes: '',
    });
    setManTopic('');
    setSessionModal(false);
    notify('Study session logged.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Study Tracker"
        subtitle="Timer, syllabus completion, exams, assignments, and subject-wise hours."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSessionModal(true)}>
              <Clock className="w-4 h-4" /> Log Session
            </Button>
            <Button size="sm" onClick={() => setTopicModal(true)} disabled={data.subjects.length === 0}>
              <Plus className="w-4 h-4" /> Add Topic
            </Button>
          </div>
        }
      />

      {/* Timer + KPI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-br from-primary-soft/50 via-surface to-surface">
          <div>
            <p className="text-xs font-medium text-ink-secondary">Live Study Timer</p>
            <p className="text-4xl font-bold tracking-tight text-ink tabular-nums mt-1">{formattedTime}</p>
            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <select
                value={timerSubjectId}
                onChange={(e) => setTimerSubjectId(e.target.value)}
                className="h-9 px-3 rounded-xl bg-surface border border-line text-xs text-ink"
              >
                <option value="">General Study</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={timerTopic}
                onChange={(e) => setTimerTopic(e.target.value)}
                placeholder="Topic being studied..."
                className="h-9 px-3 rounded-xl bg-surface border border-line text-xs text-ink outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button onClick={() => setRunning((r) => !r)}>
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : 'Start'}
            </Button>
            <Button variant="secondary" size="icon" onClick={() => { setRunning(false); setSeconds(0); }} title="Reset">
              <RotateCcw className="w-4 h-4" />
            </Button>
            {seconds >= 60 && (
              <Button variant="soft" onClick={saveTimerSession}>
                <Save className="w-4 h-4" /> Save
              </Button>
            )}
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-ink-secondary">Total Logged Study Time</p>
            <p className="text-3xl font-bold text-ink mt-1">{(totalMinutes / 60).toFixed(1)}h</p>
            <p className="text-xs text-ink-secondary mt-0.5">{data.study_sessions.length} completed sessions</p>
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-ink-secondary">Syllabus Progress</span>
              <span className="font-semibold text-ink">{syllabusPct}%</span>
            </div>
            <ProgressBar value={syllabusPct} colorClass="bg-success" />
          </div>
        </Card>
      </div>

      {/* Subject-wise Study Time Chart */}
      {subjectChart.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-ink mb-3">Subject-Wise Study Hours</h2>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="hours" name="Hours" fill="#7C8CF8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Topics / Assignments / Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Syllabus, Assignments & Exams</h2>
          {data.subjects.length === 0 ? (
            <p className="text-xs text-ink-secondary">Add subjects inside Attendance Tracker first to organize topics here.</p>
          ) : data.study_topics.length === 0 ? (
            <EmptyState
              icon={<GraduationCap className="w-5 h-5" />}
              title="No topics added"
              description="Track chapters, assignment deadlines, and exam dates."
              action={<Button size="sm" onClick={() => setTopicModal(true)}>Add Topic</Button>}
            />
          ) : (
            <div className="space-y-2">
              {data.study_topics.map((t) => {
                const subj = data.subjects.find((s) => s.id === t.subject_id);
                return (
                  <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl bg-bg-subtle">
                    <button
                      type="button"
                      onClick={() => updateStudyTopic(t.id, { is_completed: !t.is_completed })}
                    >
                      {t.is_completed ? (
                        <CheckCircle2 className="w-5 h-5 text-success-text" />
                      ) : (
                        <Circle className="w-5 h-5 text-ink-tertiary" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-semibold ${t.is_completed ? 'line-through text-ink-tertiary' : 'text-ink'}`}>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        {subj?.name ?? 'Subject'} {t.chapter ? `• ${t.chapter}` : ''} {t.due_date ? `• Due ${t.due_date}` : ''}
                      </p>
                    </div>
                    <Badge tone={t.kind === 'exam' ? 'danger' : t.kind === 'assignment' ? 'warning' : 'primary'}>
                      {t.kind}
                    </Badge>
                    <Button variant="ghost" size="icon" onClick={() => deleteStudyTopic(t.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-ink">Recent Study Sessions</h2>
          {data.study_sessions.length === 0 ? (
            <p className="text-xs text-ink-secondary py-6 text-center">Start the timer or log a session manually.</p>
          ) : (
            <div className="divide-y divide-line max-h-[340px] overflow-y-auto">
              {data.study_sessions.map((s) => {
                const subj = data.subjects.find((sub) => sub.id === s.subject_id);
                return (
                  <div key={s.id} className="flex items-center justify-between py-2.5 gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">{s.topic_title || 'Study Session'}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {subj?.name ?? 'General'} • {s.session_date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge tone="primary">{s.duration_minutes}m</Badge>
                      <Button variant="ghost" size="icon" onClick={() => deleteStudySession(s.id)}>
                        <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Add Topic Modal */}
      <Modal open={topicModal} onClose={() => setTopicModal(false)} title="Add Syllabus Item">
        <form onSubmit={handleAddTopic} className="space-y-3.5">
          <Select label="Subject" value={subjId || data.subjects[0]?.id || ''} onChange={(e) => setSubjId(e.target.value)} required>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., Backpropagation derivation" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Chapter / Unit" value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Unit 4" />
            <Select label="Type" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="topic">Topic</option>
              <option value="assignment">Assignment</option>
              <option value="exam">Exam</option>
            </Select>
          </div>
          <Input label="Due / Exam Date (optional)" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setTopicModal(false)}>Cancel</Button>
            <Button type="submit" onClick={() => { if (!subjId && data.subjects[0]) setSubjId(data.subjects[0].id); }}>Save</Button>
          </div>
        </form>
      </Modal>

      {/* Manual Session Modal */}
      <Modal open={sessionModal} onClose={() => setSessionModal(false)} title="Log Study Session">
        <form onSubmit={handleAddManualSession} className="space-y-3.5">
          <Input label="Topic" value={manTopic} onChange={(e) => setManTopic(e.target.value)} required />
          <Select label="Subject" value={manSubj} onChange={(e) => setManSubj(e.target.value)}>
            <option value="">General</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Duration (minutes)" type="number" min="1" max="720" value={manMins} onChange={(e) => setManMins(e.target.value)} />
            <Input label="Date" type="date" value={manDate} onChange={(e) => setManDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSessionModal(false)}>Cancel</Button>
            <Button type="submit">Log Session</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
