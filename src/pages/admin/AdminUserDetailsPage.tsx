import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ShieldCheck,
  Mail,
  LogOut,
  Ban,
  PowerOff,
  CheckCircle2,
  Trash2,
  Flag,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { callAdminApi } from '@/lib/cloudSync';
import { supabase } from '@/lib/supabase';
import { Badge, Button, Card, Input, Modal, PageHeader, SkeletonCard } from '@/components/ui';
import type { AdminAuditLogRecord, CandidateRecord } from '@/types';

export const AdminUserDetailsPage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { notify } = useApp();

  const [candidate, setCandidate] = useState<CandidateRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [loginHistory, setLoginHistory] = useState<{ id: string; outcome: string; note: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [college, setCollege] = useState('');
  const [degree, setDegree] = useState('');

  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    setLoading(true);
    const res = await callAdminApi<{
      candidate: CandidateRecord;
      audit_logs: AdminAuditLogRecord[];
      login_history: { id: string; outcome: string; note: string; created_at: string }[];
    }>(supabase, { action: 'get_candidate', user_id: userId });
    if (res.error || !res.data?.candidate) {
      notify(res.error || 'Candidate not found.', 'error');
      navigate('/admin/users', { replace: true });
      return;
    }
    const c = res.data.candidate;
    setCandidate(c);
    setFullName(c.full_name);
    setUsername(c.username ?? '');
    setPhone(c.phone ?? '');
    setCollege(c.college_name ?? '');
    setDegree(c.degree ?? '');
    setAuditLogs(res.data.audit_logs ?? []);
    setLoginHistory(res.data.login_history ?? []);
    setLoading(false);
  }, [navigate, notify, userId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !candidate) {
    return (
      <div className="space-y-4">
        <PageHeader title="Candidate Profile" backFallback="/admin/users" />
        <SkeletonCard />
      </div>
    );
  }

  const runAction = async (payload: Record<string, unknown>, msg: string) => {
    if (!supabase) return;
    const res = await callAdminApi(supabase, { user_id: candidate.id, ...payload });
    if (res.error) notify(res.error, 'error');
    else {
      notify(msg);
      load();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(
      {
        action: 'edit_candidate_profile',
        full_name: fullName,
        username,
        phone,
        college_name: college,
        degree,
      },
      'Profile updated.',
    );
  };

  const handleDelete = async () => {
    if (!supabase) return;
    setDeleting(true);
    const res = await callAdminApi(supabase, { action: 'delete_candidate', user_id: candidate.id });
    setDeleting(false);
    if (res.error) notify(res.error, 'error');
    else {
      notify('Candidate account permanently deleted.', 'info');
      navigate('/admin/users', { replace: true });
    }
  };

  const initials = (candidate.full_name || candidate.email).slice(0, 2).toUpperCase();

  return (
    <div className="space-y-5 max-w-4xl animate-fade-in">
      <PageHeader
        title={candidate.full_name || candidate.email}
        subtitle={`@${candidate.username || 'no-username'} • Candidate Account Details`}
        backFallback="/admin/users"
      />

      <Card className="px-4 py-3 bg-primary-soft/50 border-primary/25 flex items-center gap-2.5 text-xs text-primary-text">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          Privacy protected: Private diary entries, notes, expenses, personal documents, and passwords are never visible on this page.
        </span>
      </Card>

      {/* Profile Header */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary-soft text-primary-text font-bold text-xl flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div>
            <h2 className="text-lg font-bold text-ink">{candidate.full_name || 'Candidate'}</h2>
            <p className="text-xs text-ink-secondary">{candidate.email}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Badge
                tone={candidate.account_status === 'active' ? 'success' : candidate.account_status === 'disabled' ? 'warning' : 'danger'}
                className="capitalize"
              >
                {candidate.account_status}
              </Badge>
              <Badge tone={candidate.email_verified ? 'success' : 'warning'}>
                {candidate.email_verified ? 'Email Verified' : 'Unverified Email'}
              </Badge>
              {candidate.is_flagged_suspicious && <Badge tone="danger">Flagged Suspicious</Badge>}
            </div>
          </div>
        </div>
        <div className="text-xs text-ink-secondary space-y-1 sm:text-right">
          <p>Registered: <strong className="text-ink">{candidate.created_at.slice(0, 10)}</strong></p>
          <p>Last login: <strong className="text-ink">{candidate.last_sign_in_at ? candidate.last_sign_in_at.slice(0, 16).replace('T', ' ') : 'Never'}</strong></p>
          <p className="font-mono text-[10px] text-ink-tertiary">{candidate.id}</p>
        </div>
      </Card>

      {/* Controls */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-semibold text-ink">Account Security Controls</h3>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => runAction({ action: 'set_candidate_status', status: 'active' }, 'Account activated.')}>
            <CheckCircle2 className="w-4 h-4 text-success-text" /> Activate
          </Button>
          <Button variant="secondary" size="sm" onClick={() => runAction({ action: 'set_candidate_status', status: 'disabled' }, 'Account deactivated.')}>
            <PowerOff className="w-4 h-4 text-warning-text" /> Deactivate
          </Button>
          <Button variant="secondary" size="sm" onClick={() => runAction({ action: 'set_candidate_status', status: 'suspended' }, 'Account suspended.')}>
            <Ban className="w-4 h-4 text-danger-text" /> Suspend
          </Button>
          <Button variant="secondary" size="sm" onClick={() => runAction({ action: 'revoke_candidate_sessions' }, 'Sessions revoked globally.')}>
            <LogOut className="w-4 h-4" /> Revoke Sessions
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => runAction({ action: 'send_password_reset', email: candidate.email }, `Reset email sent to ${candidate.email}.`)}
          >
            <Mail className="w-4 h-4" /> Send Password Reset
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              runAction(
                { action: 'flag_candidate', flagged: !candidate.is_flagged_suspicious, reason: candidate.is_flagged_suspicious ? '' : 'Flagged for admin review' },
                candidate.is_flagged_suspicious ? 'Flag cleared.' : 'Flagged as suspicious.',
              )
            }
          >
            <Flag className="w-4 h-4" /> {candidate.is_flagged_suspicious ? 'Clear Flag' : 'Flag Suspicious'}
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="w-4 h-4" /> Delete Account
          </Button>
        </div>
      </Card>

      {/* Edit Permitted Profile Info */}
      <Card className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-ink">Edit Permitted Profile Information</h3>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          <Input label="Mobile Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="College / University" value={college} onChange={(e) => setCollege(e.target.value)} />
          <Input label="Degree / Program" value={degree} onChange={(e) => setDegree(e.target.value)} />
          <div className="flex items-end">
            <Button type="submit" className="w-full sm:w-auto">Save Profile Updates</Button>
          </div>
        </form>
      </Card>

      {/* Activity & Audit Trail */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary-text" />
            <h3 className="text-sm font-semibold text-ink">Admin Audit Trail</h3>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-ink-secondary py-4">No administrative actions recorded for this account yet.</p>
          ) : (
            <div className="divide-y divide-line max-h-60 overflow-y-auto text-xs">
              {auditLogs.map((l) => (
                <div key={l.id} className="py-2.5">
                  <div className="flex items-center justify-between">
                    <Badge tone={l.result === 'success' ? 'success' : l.result === 'blocked' ? 'warning' : 'danger'}>
                      {l.action}
                    </Badge>
                    <span className="text-[10px] text-ink-tertiary">{l.created_at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-ink-secondary mt-1">{l.details}</p>
                  <p className="text-[10px] text-ink-tertiary mt-0.5">By: {l.admin_username}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-ink">Recent Login Activity</h3>
          {loginHistory.length === 0 ? (
            <p className="text-xs text-ink-secondary py-4">No login events recorded yet.</p>
          ) : (
            <div className="divide-y divide-line max-h-60 overflow-y-auto text-xs">
              {loginHistory.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-ink">{h.note || h.outcome}</span>
                  <span className="text-[10px] text-ink-tertiary shrink-0">{h.created_at.slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Confirm Permanent Deletion" maxWidthClass="max-w-md">
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-danger-soft/70 border border-danger/40 flex gap-2.5 text-xs text-danger-text">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <p>
              Are you sure you want to permanently delete this candidate account? All sessions, auth credentials, database rows, and uploaded files will be removed permanently.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-bg-subtle border border-line text-xs space-y-1">
            <p><span className="text-ink-tertiary">Username:</span> <strong className="text-ink">{candidate.username || 'Not set'}</strong></p>
            <p><span className="text-ink-tertiary">Email:</span> <strong className="text-ink">{candidate.email}</strong></p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" onClick={handleDelete} disabled={deleting}>
              <Trash2 className="w-4 h-4" /> {deleting ? 'Deleting...' : 'Permanently Delete'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
