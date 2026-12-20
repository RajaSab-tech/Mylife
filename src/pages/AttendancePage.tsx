import React, { useMemo, useState } from 'react';
import {
  Plus,
  CalendarCheck,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Briefcase,
  GraduationCap,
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
} from '@/components/ui';
import { computeSubjectAttendance, todayIso } from '@/lib/calculations';
import type { AttendanceStatus } from '@/types';

const SUBJECT_COLORS = ['#7C8CF8', '#A78BFA', '#86CFA7', '#F5C77E', '#F29A9A'];

export const AttendancePage: React.FC = () => {
  const { data, addSubject, deleteSubject, upsertAttendance, deleteAttendance, notify } = useApp();
  const [tab, setTab] = useState<'college' | 'internship'>('college');
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Add subject form
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [faculty, setFaculty] = useState('');
  const [targetPct, setTargetPct] = useState('75');
  const [initConducted, setInitConducted] = useState('0');
  const [initAttended, setInitAttended] = useState('0');

  const overall = useMemo(() => {
    let attended = 0;
    let conducted = 0;
    data.subjects.forEach((s) => {
      const st = computeSubjectAttendance(s, data.attendance_records);
      attended += st.attended;
      conducted += st.conducted;
    });
    return {
      attended,
      conducted,
      pct: conducted > 0 ? Number(((attended / conducted) * 100).toFixed(1)) : 0,
    };
  }, [data.subjects, data.attendance_records]);

  const internshipRecords = useMemo(
    () =>
      data.attendance_records
        .filter((r) => r.record_type === 'internship')
        .sort((a, b) => b.record_date.localeCompare(a.record_date)),
    [data.attendance_records],
  );

  const internPresent = internshipRecords.filter((r) => r.status === 'present').length;
  const internLeave = internshipRecords.filter((r) => r.status === 'leave').length;
  const internAbsent = internshipRecords.filter((r) => r.status === 'absent').length;

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const conducted = Math.max(0, Number(initConducted) || 0);
    const attended = Math.min(conducted, Math.max(0, Number(initAttended) || 0));
    const target = Math.min(100, Math.max(1, Number(targetPct) || 75));
    addSubject({
      name: name.trim(),
      code: code.trim(),
      faculty_name: faculty.trim(),
      target_percentage: target,
      initial_conducted: conducted,
      initial_attended: attended,
      color: SUBJECT_COLORS[data.subjects.length % SUBJECT_COLORS.length],
      exam_date: null,
    });
    setName('');
    setCode('');
    setFaculty('');
    setInitConducted('0');
    setInitAttended('0');
    setModalOpen(false);
    notify('Subject added.');
  };

  const markCollege = (subjectId: string, status: AttendanceStatus) => {
    upsertAttendance({
      subject_id: subjectId,
      record_type: 'college',
      record_date: selectedDate,
      status,
      note: '',
    });
    notify(`Marked ${status} for ${selectedDate}.`);
  };

  const markInternship = (status: AttendanceStatus) => {
    upsertAttendance({
      subject_id: null,
      record_type: 'internship',
      record_date: selectedDate,
      status,
      note: '',
    });
    notify(`Internship day marked ${status}.`);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Attendance Tracker"
        subtitle="Track college subjects & internship workdays with exact recovery/safe-bunk math."
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 text-xs w-auto"
              aria-label="Attendance date"
            />
            {tab === 'college' && (
              <Button onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> Add Subject
              </Button>
            )}
          </div>
        }
      />

      {/* Mode Tabs */}
      <div className="flex gap-2">
        <Button variant={tab === 'college' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('college')}>
          <GraduationCap className="w-4 h-4" /> College Subjects
        </Button>
        <Button variant={tab === 'internship' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('internship')}>
          <Briefcase className="w-4 h-4" /> Internship Workdays
        </Button>
      </div>

      {tab === 'college' ? (
        <>
          {/* Overall Summary */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-ink-secondary">Overall College Attendance</p>
              <p className="text-3xl font-bold text-ink mt-1">
                {data.subjects.length > 0 ? `${overall.pct}%` : '—'}
              </p>
              <p className="text-xs text-ink-secondary mt-0.5">
                {overall.attended} attended of {overall.conducted} conducted classes
              </p>
            </div>
            <div className="w-full sm:w-64">
              <ProgressBar
                value={overall.pct}
                colorClass={overall.pct >= 75 ? 'bg-success' : 'bg-danger'}
                className="h-3"
              />
              <p className="text-[11px] text-ink-tertiary mt-1.5">
                Formula: (Classes Attended / Classes Conducted) × 100
              </p>
            </div>
          </Card>

          {data.subjects.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="w-6 h-6" />}
              title="No subjects added yet"
              description="Add your B.Tech subjects to calculate live attendance, warnings, and safe classes to miss."
              action={<Button onClick={() => setModalOpen(true)}>Add First Subject</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.subjects.map((subj) => {
                const st = computeSubjectAttendance(subj, data.attendance_records);
                const todayRec = data.attendance_records.find(
                  (r) => r.record_type === 'college' && r.subject_id === subj.id && r.record_date === selectedDate,
                );
                return (
                  <Card key={subj.id} className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: subj.color }} />
                          <h3 className="text-sm font-semibold text-ink">{subj.name}</h3>
                          {subj.code && <Badge>{subj.code}</Badge>}
                          {subj.is_demo && <Badge tone="secondary">Demo</Badge>}
                        </div>
                        {subj.faculty_name && (
                          <p className="text-xs text-ink-secondary mt-0.5">{subj.faculty_name}</p>
                        )}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(subj.id)} aria-label="Delete subject">
                        <Trash2 className="w-4 h-4 text-danger-text" />
                      </Button>
                    </div>

                    <div className="flex items-end justify-between">
                      <div>
                        <p className={`text-2xl font-bold ${st.belowTarget ? 'text-danger-text' : 'text-ink'}`}>
                          {st.percentage}%
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {st.attended}/{st.conducted} conducted • {st.leave} leave
                        </p>
                      </div>
                      <Badge tone={st.belowTarget ? 'danger' : 'success'}>
                        {st.belowTarget ? (
                          <>
                            <AlertTriangle className="w-3 h-3" /> Below {st.target}%
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Target {st.target}%
                          </>
                        )}
                      </Badge>
                    </div>

                    <ProgressBar
                      value={st.percentage}
                      colorClass={st.belowTarget ? 'bg-danger' : 'bg-success'}
                    />

                    {/* Exact mathematical insight */}
                    <p
                      className={`text-xs px-3 py-2 rounded-xl ${
                        st.belowTarget ? 'bg-danger-soft text-danger-text' : 'bg-success-soft text-success-text'
                      }`}
                    >
                      {st.conducted === 0
                        ? 'Mark your first class to see guidance.'
                        : st.belowTarget
                          ? `Attend the next ${st.classesNeeded} consecutive class${st.classesNeeded === 1 ? '' : 'es'} to reach ${st.target}%.`
                          : st.safeToMiss > 0
                            ? `You can safely miss ${st.safeToMiss} class${st.safeToMiss === 1 ? '' : 'es'} and stay ≥ ${st.target}%.`
                            : `Right on the ${st.target}% target — attend the next class to build buffer.`}
                    </p>

                    {/* Mark buttons for selectedDate */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-ink-tertiary">{selectedDate}</span>
                      <div className="flex gap-1.5">
                        {(['present', 'absent', 'leave'] as const).map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => markCollege(subj.id, status)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors ${
                              todayRec?.status === status
                                ? status === 'present'
                                  ? 'bg-success text-white border-success'
                                  : status === 'absent'
                                    ? 'bg-danger text-white border-danger'
                                    : 'bg-warning text-ink border-warning'
                                : 'bg-bg-subtle border-line text-ink-secondary hover:text-ink'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Card className="p-4">
              <p className="text-xs text-ink-secondary">Present Days</p>
              <p className="text-2xl font-bold text-success-text mt-1">{internPresent}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-secondary">Leaves</p>
              <p className="text-2xl font-bold text-warning-text mt-1">{internLeave}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-ink-secondary">Absent</p>
              <p className="text-2xl font-bold text-danger-text mt-1">{internAbsent}</p>
            </Card>
          </div>

          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Mark Internship Day ({selectedDate})</h3>
              <p className="text-xs text-ink-secondary">Separate from college subject percentages.</p>
            </div>
            <div className="flex gap-2">
              {(['present', 'absent', 'leave'] as const).map((st) => (
                <Button
                  key={st}
                  variant={st === 'present' ? 'primary' : 'secondary'}
                  size="sm"
                  className="capitalize"
                  onClick={() => markInternship(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-3">
              Workday History
            </h3>
            {internshipRecords.length === 0 ? (
              <p className="text-xs text-ink-secondary py-4 text-center">No internship attendance logged yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {internshipRecords.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between py-2.5">
                    <span className="text-sm text-ink">{rec.record_date}</span>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={rec.status === 'present' ? 'success' : rec.status === 'leave' ? 'warning' : 'danger'}
                        className="capitalize"
                      >
                        {rec.status}
                      </Badge>
                      <Button variant="ghost" size="icon" onClick={() => deleteAttendance(rec.id)}>
                        <Trash2 className="w-3.5 h-3.5 text-danger-text" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Subject">
        <form onSubmit={handleAddSubject} className="space-y-3.5">
          <Input label="Subject name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Subject code (optional)" value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS401" />
            <Input label="Faculty name (optional)" value={faculty} onChange={(e) => setFaculty(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Target %" type="number" min="1" max="100" value={targetPct} onChange={(e) => setTargetPct(e.target.value)} />
            <Input label="Past conducted" type="number" min="0" value={initConducted} onChange={(e) => setInitConducted(e.target.value)} />
            <Input label="Past attended" type="number" min="0" value={initAttended} onChange={(e) => setInitAttended(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Add Subject</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Subject"
        message="This will remove the subject, its attendance records, and linked study topics."
        onConfirm={() => {
          if (deleteId) {
            deleteSubject(deleteId);
            notify('Subject removed.', 'info');
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
