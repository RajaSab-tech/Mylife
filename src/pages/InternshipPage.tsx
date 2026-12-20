import React, { useMemo, useState } from 'react';
import { Plus, Download, Briefcase, Trash2, Edit3, Printer } from 'lucide-react';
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
  Textarea,
} from '@/components/ui';
import { todayIso } from '@/lib/calculations';
import { downloadCsv } from '@/lib/security';
import type { InternshipLog } from '@/types';

export const InternshipPage: React.FC = () => {
  const {
    data,
    updateInternshipDetails,
    addInternshipLog,
    updateInternshipLog,
    deleteInternshipLog,
    notify,
  } = useApp();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<InternshipLog | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Company details draft
  const [company, setCompany] = useState(data.internship_details.company_name);
  const [role, setRole] = useState(data.internship_details.role);
  const [mentor, setMentor] = useState(data.internship_details.mentor_name);
  const [mentorContact, setMentorContact] = useState(data.internship_details.mentor_contact);
  const [startDate, setStartDate] = useState(data.internship_details.start_date || '');
  const [endDate, setEndDate] = useState(data.internship_details.end_date || '');
  const [stipend, setStipend] = useState(data.internship_details.stipend);

  // Log form draft
  const [logDate, setLogDate] = useState(todayIso());
  const [workCompleted, setWorkCompleted] = useState('');
  const [tasksAssigned, setTasksAssigned] = useState('');
  const [techRaw, setTechRaw] = useState('');
  const [hours, setHours] = useState('8');
  const [challenges, setChallenges] = useState('');
  const [solutions, setSolutions] = useState('');
  const [outcomes, setOutcomes] = useState('');
  const [nextPlan, setNextPlan] = useState('');

  const sortedLogs = useMemo(
    () => [...data.internship_logs].sort((a, b) => b.log_date.localeCompare(a.log_date)),
    [data.internship_logs],
  );

  const totalHours = sortedLogs.reduce((sum, l) => sum + l.hours_worked, 0);
  const uniqueTech = Array.from(new Set(sortedLogs.flatMap((l) => l.technologies_used)));

  const openDetails = () => {
    setCompany(data.internship_details.company_name);
    setRole(data.internship_details.role);
    setMentor(data.internship_details.mentor_name);
    setMentorContact(data.internship_details.mentor_contact);
    setStartDate(data.internship_details.start_date || '');
    setEndDate(data.internship_details.end_date || '');
    setStipend(data.internship_details.stipend);
    setDetailsOpen(true);
  };

  const openNewLog = () => {
    setEditingLog(null);
    setLogDate(todayIso());
    setWorkCompleted('');
    setTasksAssigned('');
    setTechRaw('');
    setHours('8');
    setChallenges('');
    setSolutions('');
    setOutcomes('');
    setNextPlan('');
    setLogModalOpen(true);
  };

  const openEditLog = (l: InternshipLog) => {
    setEditingLog(l);
    setLogDate(l.log_date);
    setWorkCompleted(l.work_completed);
    setTasksAssigned(l.tasks_assigned);
    setTechRaw(l.technologies_used.join(', '));
    setHours(String(l.hours_worked));
    setChallenges(l.challenges);
    setSolutions(l.solutions);
    setOutcomes(l.learning_outcomes);
    setNextPlan(l.next_day_plan);
    setLogModalOpen(true);
  };

  const saveLog = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      log_date: logDate,
      work_completed: workCompleted.trim(),
      tasks_assigned: tasksAssigned.trim(),
      technologies_used: techRaw.split(',').map((t) => t.trim()).filter(Boolean),
      hours_worked: Math.max(0, Math.min(24, Number(hours) || 0)),
      challenges: challenges.trim(),
      solutions: solutions.trim(),
      learning_outcomes: outcomes.trim(),
      next_day_plan: nextPlan.trim(),
    };
    if (editingLog) {
      updateInternshipLog(editingLog.id, payload);
      notify('Internship log updated.');
    } else {
      addInternshipLog(payload);
      notify('Daily work log saved.');
    }
    setLogModalOpen(false);
  };

  const exportCsv = () => {
    downloadCsv(
      `internship-report-${todayIso()}.csv`,
      ['Date', 'Hours', 'Work Completed', 'Tasks Assigned', 'Technologies', 'Challenges', 'Solutions', 'Learning Outcomes', 'Next-Day Plan'],
      sortedLogs.map((l) => [
        l.log_date,
        l.hours_worked,
        l.work_completed,
        l.tasks_assigned,
        l.technologies_used.join('; '),
        l.challenges,
        l.solutions,
        l.learning_outcomes,
        l.next_day_plan,
      ]),
    );
    notify('Internship report CSV exported.');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Internship Tracker"
        subtitle="Document daily work logs, technologies learned, blockers, and progress reports."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={sortedLogs.length === 0}>
              <Download className="w-4 h-4" /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print PDF
            </Button>
            <Button size="sm" onClick={openNewLog}>
              <Plus className="w-4 h-4" /> Daily Log
            </Button>
          </div>
        }
      />

      {/* Company Overview */}
      <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 print-card">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-primary-text" />
            <h2 className="text-base font-bold text-ink">
              {data.internship_details.company_name || 'Add Your Internship Details'}
            </h2>
          </div>
          {data.internship_details.role && (
            <p className="text-sm text-ink-secondary">{data.internship_details.role}</p>
          )}
          <div className="flex flex-wrap gap-3 text-xs text-ink-tertiary pt-1">
            {data.internship_details.mentor_name && <span>Mentor: {data.internship_details.mentor_name}</span>}
            {data.internship_details.start_date && (
              <span>
                {data.internship_details.start_date} → {data.internship_details.end_date || 'Present'}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-ink-secondary">Total Logged</p>
            <p className="text-xl font-bold text-ink">{totalHours.toFixed(1)} hrs</p>
          </div>
          <Button variant="secondary" size="sm" onClick={openDetails}>
            Edit Details
          </Button>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Work Logs</p>
          <p className="text-2xl font-bold text-ink mt-1">{sortedLogs.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Total Hours</p>
          <p className="text-2xl font-bold text-ink mt-1">{totalHours.toFixed(1)}h</p>
        </Card>
        <Card className="p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-ink-secondary">Technologies Used</p>
          <div className="flex flex-wrap gap-1 mt-1.5">
            {uniqueTech.length === 0 ? (
              <span className="text-xs text-ink-tertiary">—</span>
            ) : (
              uniqueTech.slice(0, 6).map((t) => <Badge key={t} tone="primary">{t}</Badge>)
            )}
          </div>
        </Card>
      </div>

      {/* Daily Logs List */}
      {sortedLogs.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-6 h-6" />}
          title="No daily work logs yet"
          description="Record what you built, bugs fixed, mentor feedback, and next-day plans to generate weekly reports effortlessly."
          action={<Button onClick={openNewLog}>Write First Log</Button>}
        />
      ) : (
        <div className="space-y-3">
          {sortedLogs.map((log) => (
            <Card key={log.id} className="p-5 space-y-3 print-card">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-ink">{log.log_date}</h3>
                  <Badge tone="success">{log.hours_worked} hrs</Badge>
                  {log.is_demo && <Badge tone="secondary">Demo</Badge>}
                </div>
                <div className="flex gap-1 no-print">
                  <Button variant="ghost" size="icon" onClick={() => openEditLog(log)}>
                    <Edit3 className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteId(log.id)}>
                    <Trash2 className="w-4 h-4 text-danger-text" />
                  </Button>
                </div>
              </div>

              <p className="text-sm text-ink leading-relaxed">{log.work_completed}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {log.challenges && (
                  <div className="p-3 rounded-xl bg-bg-subtle">
                    <p className="font-semibold text-ink mb-0.5">Challenges</p>
                    <p className="text-ink-secondary">{log.challenges}</p>
                  </div>
                )}
                {log.solutions && (
                  <div className="p-3 rounded-xl bg-bg-subtle">
                    <p className="font-semibold text-ink mb-0.5">Solutions</p>
                    <p className="text-ink-secondary">{log.solutions}</p>
                  </div>
                )}
                {log.learning_outcomes && (
                  <div className="p-3 rounded-xl bg-bg-subtle">
                    <p className="font-semibold text-ink mb-0.5">Learning Outcomes</p>
                    <p className="text-ink-secondary">{log.learning_outcomes}</p>
                  </div>
                )}
                {log.next_day_plan && (
                  <div className="p-3 rounded-xl bg-bg-subtle">
                    <p className="font-semibold text-ink mb-0.5">Next-Day Plan</p>
                    <p className="text-ink-secondary">{log.next_day_plan}</p>
                  </div>
                )}
              </div>

              {log.technologies_used.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {log.technologies_used.map((t) => (
                    <Badge key={t} tone="primary">{t}</Badge>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Company Details Modal */}
      <Modal open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Internship Details">
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            updateInternshipDetails({
              company_name: company.trim(),
              role: role.trim(),
              mentor_name: mentor.trim(),
              mentor_contact: mentorContact.trim(),
              start_date: startDate || null,
              end_date: endDate || null,
              stipend: stipend.trim(),
            });
            setDetailsOpen(false);
            notify('Internship details saved.');
          }}
        >
          <Input label="Company Name" value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input label="Role / Position" value={role} onChange={(e) => setRole(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Mentor Name" value={mentor} onChange={(e) => setMentor(e.target.value)} />
            <Input label="Mentor Contact" value={mentorContact} onChange={(e) => setMentorContact(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <Input label="Stipend (optional)" value={stipend} onChange={(e) => setStipend(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDetailsOpen(false)}>Cancel</Button>
            <Button type="submit">Save Details</Button>
          </div>
        </form>
      </Modal>

      {/* Daily Work Log Modal */}
      <Modal open={logModalOpen} onClose={() => setLogModalOpen(false)} title={editingLog ? 'Edit Work Log' : 'New Daily Work Log'} maxWidthClass="max-w-xl">
        <form onSubmit={saveLog} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date" type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} required />
            <Input label="Hours Worked" type="number" step="0.5" min="0" max="24" value={hours} onChange={(e) => setHours(e.target.value)} />
          </div>
          <Textarea label="Work Completed" rows={3} value={workCompleted} onChange={(e) => setWorkCompleted(e.target.value)} required />
          <Input label="Technologies Used (comma separated)" value={techRaw} onChange={(e) => setTechRaw(e.target.value)} placeholder="React, TypeScript, Supabase" />
          <Input label="Tasks Assigned" value={tasksAssigned} onChange={(e) => setTasksAssigned(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Textarea label="Challenges" rows={2} value={challenges} onChange={(e) => setChallenges(e.target.value)} />
            <Textarea label="Solutions Implemented" rows={2} value={solutions} onChange={(e) => setSolutions(e.target.value)} />
            <Textarea label="Learning Outcomes" rows={2} value={outcomes} onChange={(e) => setOutcomes(e.target.value)} />
            <Textarea label="Next-Day Plan" rows={2} value={nextPlan} onChange={(e) => setNextPlan(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setLogModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Log</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Work Log"
        message="This internship log will be permanently deleted."
        onConfirm={() => {
          if (deleteId) {
            deleteInternshipLog(deleteId);
            notify('Work log deleted.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
