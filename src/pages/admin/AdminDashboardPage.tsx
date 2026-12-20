import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  Search,
  RefreshCw,
  ShieldCheck,
  Mail,
  Trash2,
  Eye,
  Ban,
  CheckCircle2,
  Activity,
  ArrowRight,
  ClipboardList,
  Database,
  AlertTriangle,
  WifiOff,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApp } from '@/context/AppContext';
import { callAdminApi } from '@/lib/cloudSync';
import { supabase } from '@/lib/supabase';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
} from '@/components/ui';
import type { AccountStatus, AdminAuditLogRecord, CandidateRecord, LoginActivityRecord } from '@/types';

export const AdminDashboardPage: React.FC = () => {
  const { notify, backendHealth, checkBackendHealth } = useApp();
  const navigate = useNavigate();
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [showRestoreHelp, setShowRestoreHelp] = useState(false);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [activity, setActivity] = useState<LoginActivityRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [selected, setSelected] = useState<CandidateRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CandidateRecord | null>(null);

  const loadData = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [candRes, actRes, audRes] = await Promise.all([
      callAdminApi<{ candidates: CandidateRecord[] }>(supabase, { action: 'list_candidates' }),
      callAdminApi<{ activity: LoginActivityRecord[] }>(supabase, { action: 'list_login_activity' }),
      callAdminApi<{ logs: AdminAuditLogRecord[] }>(supabase, { action: 'list_audit_logs' }),
    ]);
    if (candRes.error) notify(candRes.error, 'error');
    else setCandidates(candRes.data?.candidates ?? []);
    if (!actRes.error) setActivity(actRes.data?.activity ?? []);
    if (!audRes.error) setAuditLogs(audRes.data?.logs ?? []);
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = candidates.length;
    const active = candidates.filter((c) => c.account_status === 'active').length;
    const disabled = candidates.filter((c) => c.account_status === 'disabled').length;
    const suspended = candidates.filter((c) => c.account_status === 'suspended').length;
    return { total, active, disabled, suspended };
  }, [candidates]);

  const regChart = useMemo(() => {
    const buckets = new Map<string, number>();
    candidates.forEach((c) => {
      const m = c.created_at.slice(0, 7);
      buckets.set(m, (buckets.get(m) ?? 0) + 1);
    });
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, count]) => ({ month, count }));
  }, [candidates]);

  const filtered = useMemo(() => {
    return candidates
      .filter((c) => (statusFilter === 'all' ? true : c.account_status === statusFilter))
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          c.full_name.toLowerCase().includes(q) ||
          (c.username ?? '').toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      });
  }, [candidates, statusFilter, search]);

  const updateStatus = async (userId: string, status: AccountStatus) => {
    if (!supabase) return;
    const res = await callAdminApi(supabase, { action: 'set_candidate_status', user_id: userId, status });
    if (res.error) notify(res.error, 'error');
    else {
      notify(`Candidate marked ${status}.`);
      loadData();
    }
  };

  const sendReset = async (email: string) => {
    if (!supabase) return;
    const res = await callAdminApi(supabase, { action: 'send_password_reset', email });
    if (res.error) notify(res.error, 'error');
    else notify(`Password recovery email sent to ${email}.`);
  };

  const confirmDelete = async () => {
    if (!supabase || !deleteTarget) return;
    const res = await callAdminApi(supabase, { action: 'delete_candidate', user_id: deleteTarget.id });
    if (res.error) notify(res.error, 'error');
    else {
      notify('Candidate account and private files deleted.', 'info');
      loadData();
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Admin Dashboard"
        subtitle="Manage candidate accounts, status, recovery, and security monitoring."
        showBack={false}
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <Link to="/admin/users">
              <Button size="sm">
                <Users className="w-4 h-4" /> Users <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
            <Link to="/admin/feedback">
              <Button variant="soft" size="sm">Feedback</Button>
            </Link>
            <Link to="/admin/updates">
              <Button variant="secondary" size="sm">Updates</Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      />

      {/* Supabase Backend Health Monitoring Card */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                backendHealth.state === 'online'
                  ? 'bg-success-soft text-success-text'
                  : backendHealth.state === 'unavailable'
                    ? 'bg-warning-soft text-warning-text'
                    : 'bg-danger-soft text-danger-text'
              }`}
            >
              {backendHealth.state === 'online' ? (
                <Database className="w-5 h-5" />
              ) : backendHealth.state === 'unavailable' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <WifiOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-ink">Supabase Backend Health</h2>
                <Badge
                  tone={
                    backendHealth.state === 'online'
                      ? 'success'
                      : backendHealth.state === 'unavailable'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {backendHealth.label}
                </Badge>
                {backendHealth.latencyMs !== null && backendHealth.state === 'online' && (
                  <span className="text-[11px] text-ink-tertiary">{backendHealth.latencyMs} ms</span>
                )}
              </div>
              <p className="text-xs text-ink-secondary mt-0.5">{backendHealth.detail}</p>
              <div className="flex flex-wrap gap-3 text-[10px] text-ink-tertiary mt-1">
                <span>Last checked: {backendHealth.lastCheckedAt ? backendHealth.lastCheckedAt.slice(0, 19).replace('T', ' ') : 'Pending'}</span>
                <span>Last online: {backendHealth.lastOnlineAt ? backendHealth.lastOnlineAt.slice(0, 19).replace('T', ' ') : '—'}</span>
                <span>Failures: {backendHealth.consecutiveFailures}</span>
                <span>Alerts: In-app active (optional webhook not configured)</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="ghost" size="sm" onClick={() => setShowRestoreHelp((v) => !v)}>
              {showRestoreHelp ? 'Hide Guide' : 'Restore Guide'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={checkingHealth}
              onClick={async () => {
                setCheckingHealth(true);
                const res = await checkBackendHealth();
                setCheckingHealth(false);
                notify(`Backend status: ${res.label}`, res.state === 'online' ? 'success' : 'error');
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
              Check Now
            </Button>
          </div>
        </div>

        {showRestoreHelp && (
          <div className="pt-3 border-t border-line text-xs text-ink-secondary space-y-1.5 leading-relaxed">
            <p className="font-semibold text-ink">Manual Restoration for a Paused Supabase Project</p>
            <p>
              Note: Application-level monitoring <strong>cannot</strong> automatically resume a paused Supabase project. To restore it manually:
            </p>
            <ol className="list-decimal list-inside space-y-1 pl-1">
              <li>Open the Supabase Dashboard and select project <strong>mylife-os</strong> (<code>dzkzuravfjbiaxhpvbnm</code>).</li>
              <li>If the banner shows <em>Project is paused</em>, click <strong>Restore project</strong>.</li>
              <li>Wait 1–3 minutes until status shows <strong>ACTIVE_HEALTHY</strong>.</li>
              <li>Click <strong>Check Now</strong> above to confirm <strong>Online</strong>. Locally saved edits will sync safely.</li>
            </ol>
            <p className="text-[11px] text-ink-tertiary pt-1">
              Full runbook: <code>docs/SUPABASE_RECOVERY.md</code>
            </p>
          </div>
        )}
      </Card>

      {/* Privacy Boundary Guarantee */}
      <Card className="px-4 py-3 bg-primary-soft/50 border-primary/25 flex items-center gap-2.5 text-xs text-primary-text">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          Privacy enforced by PostgreSQL RLS: Administrators can manage account metadata only. Candidates&apos; private diary entries, notes, expenses, and documents remain inaccessible.
        </span>
      </Card>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-ink-secondary">Total Candidates</span>
            <Users className="w-4 h-4 text-primary-text" />
          </div>
          <p className="text-2xl font-bold text-ink">{stats.total}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-ink-secondary">Active</span>
            <UserCheck className="w-4 h-4 text-success-text" />
          </div>
          <p className="text-2xl font-bold text-success-text">{stats.active}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-ink-secondary">Disabled</span>
            <UserX className="w-4 h-4 text-warning-text" />
          </div>
          <p className="text-2xl font-bold text-warning-text">{stats.disabled}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-ink-secondary">Suspended</span>
            <Ban className="w-4 h-4 text-danger-text" />
          </div>
          <p className="text-2xl font-bold text-danger-text">{stats.suspended}</p>
        </Card>
      </div>

      {/* Registration Trend + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-ink mb-3">Candidate Registrations</h2>
          {regChart.length === 0 ? (
            <p className="text-xs text-ink-secondary py-12 text-center">No candidate registrations recorded yet.</p>
          ) : (
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regChart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="New candidates" fill="#7C8CF8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary-text" />
            <h2 className="text-sm font-semibold text-ink">Login & Security Activity</h2>
          </div>
          {activity.length === 0 ? (
            <p className="text-xs text-ink-secondary py-8 text-center">No activity logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-[210px] overflow-y-auto">
              {activity.slice(0, 12).map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl bg-bg-subtle text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={a.outcome === 'failed' ? 'danger' : a.outcome === 'success' ? 'success' : 'primary'}>
                      {a.outcome}
                    </Badge>
                    <span className="text-[10px] text-ink-tertiary">{a.created_at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-ink-secondary mt-1 truncate">{a.note || a.identifier || a.role}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Candidate Management Table */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Registered Candidates</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, username, email..."
                className="h-9 pl-9 pr-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink outline-none focus:border-primary"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-9 px-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title="No candidates found"
            description="When friends register through the Candidate Registration portal, they appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-line text-[11px] text-ink-secondary uppercase">
                  <th className="py-2.5 pr-3 font-medium">Candidate</th>
                  <th className="py-2.5 px-3 font-medium">Username</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Joined</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-bg-subtle/60">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-ink">{c.full_name || 'Candidate'}</p>
                      <p className="text-[11px] text-ink-secondary">{c.email}</p>
                    </td>
                    <td className="py-3 px-3 text-ink-secondary">{c.username || '—'}</td>
                    <td className="py-3 px-3">
                      <Badge
                        tone={c.account_status === 'active' ? 'success' : c.account_status === 'disabled' ? 'warning' : 'danger'}
                        className="capitalize"
                      >
                        {c.account_status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-ink-secondary">{c.created_at.slice(0, 10)}</td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => navigate(`/admin/users/${c.id}`)} title="View profile">
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => sendReset(c.email)} title="Send password reset">
                          <Mail className="w-4 h-4" />
                        </Button>
                        {c.account_status !== 'active' ? (
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(c.id, 'active')} title="Activate">
                            <CheckCircle2 className="w-4 h-4 text-success-text" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="icon" onClick={() => updateStatus(c.id, 'suspended')} title="Suspend">
                            <Ban className="w-4 h-4 text-warning-text" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(c)} title="Delete candidate">
                          <Trash2 className="w-4 h-4 text-danger-text" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Admin Audit Logs */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-primary-text" />
            <h2 className="text-sm font-semibold text-ink">Administrative Audit Log</h2>
          </div>
          <span className="text-[11px] text-ink-tertiary">Passwords & tokens are never logged</span>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-ink-secondary py-6 text-center">No administrative actions logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px] text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase text-ink-secondary">
                  <th className="py-2 pr-3 font-medium">Admin</th>
                  <th className="py-2 px-3 font-medium">Action</th>
                  <th className="py-2 px-3 font-medium">Target</th>
                  <th className="py-2 px-3 font-medium">Result</th>
                  <th className="py-2 pl-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {auditLogs.slice(0, 20).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-3 font-medium text-ink">{log.admin_username}</td>
                    <td className="py-2.5 px-3 text-ink-secondary">{log.action}</td>
                    <td className="py-2.5 px-3 text-ink-secondary">{log.target_identifier || '—'}</td>
                    <td className="py-2.5 px-3">
                      <Badge tone={log.result === 'success' ? 'success' : log.result === 'blocked' ? 'warning' : 'danger'}>
                        {log.result}
                      </Badge>
                    </td>
                    <td className="py-2.5 pl-3 text-[11px] text-ink-tertiary">{log.created_at.slice(0, 16).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Candidate Profile Modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Candidate Profile">
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-bg-subtle">
              <div><p className="text-ink-tertiary">Full Name</p><p className="font-semibold text-ink">{selected.full_name || '—'}</p></div>
              <div><p className="text-ink-tertiary">Username</p><p className="font-semibold text-ink">{selected.username || '—'}</p></div>
              <div><p className="text-ink-tertiary">Email</p><p className="font-semibold text-ink">{selected.email}</p></div>
              <div><p className="text-ink-tertiary">Status</p><p className="font-semibold capitalize text-ink">{selected.account_status}</p></div>
              <div><p className="text-ink-tertiary">Phone</p><p className="font-semibold text-ink">{selected.phone || '—'}</p></div>
              <div><p className="text-ink-tertiary">Registered</p><p className="font-semibold text-ink">{selected.created_at.slice(0, 10)}</p></div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="secondary" size="sm" onClick={() => updateStatus(selected.id, 'active')}>Activate</Button>
              <Button variant="secondary" size="sm" onClick={() => updateStatus(selected.id, 'disabled')}>Disable</Button>
              <Button variant="danger" size="sm" onClick={() => updateStatus(selected.id, 'suspended')}>Suspend</Button>
              <Button variant="soft" size="sm" onClick={() => sendReset(selected.email)}>Send Reset Email</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Candidate Account"
        message={`Permanently delete ${deleteTarget?.full_name || deleteTarget?.email} and all their stored data/documents?`}
        confirmLabel="Delete Candidate"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
