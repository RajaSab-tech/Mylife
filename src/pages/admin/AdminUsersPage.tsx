import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Eye,
  Mail,
  Trash2,
  Ban,
  CheckCircle2,
  Flag,
  LogOut,
  PowerOff,
  Edit3,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { callAdminApi } from '@/lib/cloudSync';
import { supabase } from '@/lib/supabase';
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Textarea } from '@/components/ui';
import type { AccountStatus, CandidateRecord } from '@/types';

type UserFilter = 'all' | 'active' | 'disabled' | 'suspended' | 'recent' | 'unverified' | 'suspicious';
type SortMode = 'newest' | 'oldest' | 'alpha';

export const AdminUsersPage: React.FC = () => {
  const { notify } = useApp();
  const navigate = useNavigate();

  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit modal
  const [editTarget, setEditTarget] = useState<CandidateRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCollege, setEditCollege] = useState('');

  // Flag modal
  const [flagTarget, setFlagTarget] = useState<CandidateRecord | null>(null);
  const [flagReason, setFlagReason] = useState('');

  // Delete confirmation modal (displays username + email explicitly)
  const [deleteTarget, setDeleteTarget] = useState<CandidateRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCandidates = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await callAdminApi<{ candidates: CandidateRecord[] }>(supabase, { action: 'list_candidates' });
    if (res.error) notify(res.error, 'error');
    else setCandidates(res.data?.candidates ?? []);
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    loadCandidates();
  }, [loadCandidates]);

  const filtered = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const list = candidates
      .filter((c) => {
        if (filter === 'active') return c.account_status === 'active';
        if (filter === 'disabled') return c.account_status === 'disabled';
        if (filter === 'suspended') return c.account_status === 'suspended';
        if (filter === 'recent') return new Date(c.created_at).getTime() >= sevenDaysAgo;
        if (filter === 'unverified') return !c.email_verified;
        if (filter === 'suspicious') return Boolean(c.is_flagged_suspicious || (c.suspicious_signals?.length ?? 0) > 0);
        return true;
      })
      .filter((c) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          c.id.toLowerCase().includes(q) ||
          c.full_name.toLowerCase().includes(q) ||
          (c.username ?? '').toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.phone ?? '').toLowerCase().includes(q)
        );
      });

    list.sort((a, b) => {
      if (sortBy === 'oldest') return a.created_at.localeCompare(b.created_at);
      if (sortBy === 'alpha') return (a.full_name || a.email).localeCompare(b.full_name || b.email);
      return b.created_at.localeCompare(a.created_at);
    });
    return list;
  }, [candidates, filter, search, sortBy]);

  const runAction = async (userId: string, payload: Record<string, unknown>, okMsg: string) => {
    if (!supabase) return;
    setBusyId(userId);
    const res = await callAdminApi(supabase, { user_id: userId, ...payload });
    setBusyId(null);
    if (res.error) notify(res.error, 'error');
    else {
      notify(okMsg);
      loadCandidates();
    }
  };

  const setStatus = (userId: string, status: AccountStatus) =>
    runAction(userId, { action: 'set_candidate_status', status }, `Account marked ${status}.`);

  const revokeSessions = (userId: string) =>
    runAction(userId, { action: 'revoke_candidate_sessions' }, 'Active candidate sessions revoked.');

  const sendReset = async (c: CandidateRecord) => {
    if (!supabase) return;
    setBusyId(c.id);
    const res = await callAdminApi(supabase, { action: 'send_password_reset', email: c.email });
    setBusyId(null);
    if (res.error) notify(res.error, 'error');
    else notify(`Secure password reset email sent to ${c.email}.`);
  };

  const openEdit = (c: CandidateRecord) => {
    setEditTarget(c);
    setEditName(c.full_name);
    setEditUsername(c.username ?? '');
    setEditPhone(c.phone ?? '');
    setEditCollege(c.college_name ?? '');
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !supabase) return;
    const res = await callAdminApi(supabase, {
      action: 'edit_candidate_profile',
      user_id: editTarget.id,
      full_name: editName,
      username: editUsername,
      phone: editPhone,
      college_name: editCollege,
    });
    if (res.error) notify(res.error, 'error');
    else {
      notify('Candidate profile updated.');
      setEditTarget(null);
      loadCandidates();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || !supabase) return;
    setDeleting(true);
    const res = await callAdminApi(supabase, { action: 'delete_candidate', user_id: deleteTarget.id });
    setDeleting(false);
    if (res.error) notify(res.error, 'error');
    else {
      notify('Candidate permanently deleted with zero orphaned records.', 'info');
      setDeleteTarget(null);
      loadCandidates();
    }
  };

  const counts = {
    all: candidates.length,
    active: candidates.filter((c) => c.account_status === 'active').length,
    unverified: candidates.filter((c) => !c.email_verified).length,
    suspicious: candidates.filter((c) => c.is_flagged_suspicious || (c.suspicious_signals?.length ?? 0) > 0).length,
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="User Management"
        subtitle="Inspect, search, verify, suspend, flag, reset, or permanently remove candidate accounts."
        backFallback="/admin"
        actions={
          <Button variant="secondary" size="sm" onClick={loadCandidates} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        }
      />

      <Card className="px-4 py-3 bg-primary-soft/50 border-primary/25 flex items-center gap-2.5 text-xs text-primary-text">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          Passwords are never stored or visible to Admin. Use <strong>Reset Password</strong> to trigger a secure recovery email. Private diary entries, notes, expenses, and documents remain isolated by RLS.
        </span>
      </Card>

      {/* Summary Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-ink-secondary">Total Candidates</p>
          <p className="text-xl font-bold text-ink">{counts.all}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-ink-secondary">Active</p>
          <p className="text-xl font-bold text-success-text">{counts.active}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-ink-secondary">Unverified Email</p>
          <p className="text-xl font-bold text-warning-text">{counts.unverified}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-ink-secondary">Flagged / Review</p>
          <p className="text-xl font-bold text-danger-text">{counts.suspicious}</p>
        </Card>
      </div>

      {/* Search, Filter & Sort Controls */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by username, full name, email, mobile number, or User ID..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-bg-subtle border border-line text-sm text-ink outline-none focus:border-primary"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="h-10 px-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink"
            aria-label="Sort candidates"
          >
            <option value="newest">Sort: Newest registrations</option>
            <option value="oldest">Sort: Oldest registrations</option>
            <option value="alpha">Sort: Alphabetical</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Users'],
              ['active', 'Active'],
              ['disabled', 'Inactive'],
              ['suspended', 'Suspended'],
              ['recent', 'Recently Registered'],
              ['unverified', 'Unverified'],
              ['suspicious', 'Suspicious / Flagged'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                filter === key
                  ? 'bg-primary text-white'
                  : 'bg-surface-muted text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Candidates Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No matching candidate accounts"
          description="Try clearing your search query or switching account status filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead className="bg-bg-subtle border-b border-line text-[11px] uppercase text-ink-secondary">
                <tr>
                  <th className="py-3 px-4 font-medium">Candidate / ID</th>
                  <th className="py-3 px-3 font-medium">Contact</th>
                  <th className="py-3 px-3 font-medium">Status & Verification</th>
                  <th className="py-3 px-3 font-medium">Dates</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {filtered.map((c) => {
                  const isBusy = busyId === c.id;
                  const signals = c.suspicious_signals ?? [];
                  return (
                    <tr key={c.id} className="hover:bg-bg-subtle/50 align-top">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-ink">{c.full_name || 'Candidate'}</p>
                          {(c.is_flagged_suspicious || signals.length > 0) && (
                            <Badge tone="danger">
                              <ShieldAlert className="w-3 h-3" /> Review
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-primary-text mt-0.5">@{c.username || 'missing'}</p>
                        <p className="text-[10px] text-ink-tertiary font-mono mt-0.5">{c.id}</p>
                        {signals.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {signals.map((s) => (
                              <span key={s} className="text-[10px] px-2 py-0.5 rounded bg-warning-soft text-warning-text">
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <p className="text-ink">{c.email}</p>
                        <p className="text-[11px] text-ink-secondary mt-0.5">{c.phone || 'No mobile'}</p>
                      </td>

                      <td className="py-3.5 px-3 space-y-1.5">
                        <div>
                          <Badge
                            tone={c.account_status === 'active' ? 'success' : c.account_status === 'disabled' ? 'warning' : 'danger'}
                            className="capitalize"
                          >
                            {c.account_status}
                          </Badge>
                        </div>
                        <div>
                          <Badge tone={c.email_verified ? 'success' : 'warning'}>
                            {c.email_verified ? 'Email Verified' : 'Unverified'}
                          </Badge>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-[11px] text-ink-secondary space-y-0.5">
                        <p>Joined: {c.created_at.slice(0, 10)}</p>
                        <p>Last login: {c.last_sign_in_at ? c.last_sign_in_at.slice(0, 16).replace('T', ' ') : 'Never'}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end flex-wrap gap-1">
                          <Button variant="ghost" size="icon" title="View Profile" onClick={() => navigate(`/admin/users/${c.id}`)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Edit Profile" onClick={() => openEdit(c)}>
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title={c.is_flagged_suspicious ? 'Clear Suspicious Flag' : 'Flag Suspicious'}
                            onClick={() => {
                              setFlagTarget(c);
                              setFlagReason(c.flag_reason ?? '');
                            }}
                          >
                            <Flag className={`w-4 h-4 ${c.is_flagged_suspicious ? 'text-danger-text fill-danger' : ''}`} />
                          </Button>
                          <Button variant="ghost" size="icon" title="Send Password Reset Email" disabled={isBusy} onClick={() => sendReset(c)}>
                            <Mail className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Revoke Active Sessions" disabled={isBusy} onClick={() => revokeSessions(c.id)}>
                            <LogOut className="w-4 h-4" />
                          </Button>
                          {c.account_status !== 'active' && (
                            <Button variant="ghost" size="icon" title="Activate" disabled={isBusy} onClick={() => setStatus(c.id, 'active')}>
                              <CheckCircle2 className="w-4 h-4 text-success-text" />
                            </Button>
                          )}
                          {c.account_status !== 'disabled' && (
                            <Button variant="ghost" size="icon" title="Deactivate" disabled={isBusy} onClick={() => setStatus(c.id, 'disabled')}>
                              <PowerOff className="w-4 h-4 text-warning-text" />
                            </Button>
                          )}
                          {c.account_status !== 'suspended' && (
                            <Button variant="ghost" size="icon" title="Suspend" disabled={isBusy} onClick={() => setStatus(c.id, 'suspended')}>
                              <Ban className="w-4 h-4 text-danger-text" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" title="Delete Account" disabled={isBusy} onClick={() => setDeleteTarget(c)}>
                            <Trash2 className="w-4 h-4 text-danger-text" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Edit Permitted Profile Modal */}
      <Modal open={Boolean(editTarget)} onClose={() => setEditTarget(null)} title="Edit Candidate Profile">
        <form onSubmit={saveEdit} className="space-y-3.5">
          <Input label="Full Name" value={editName} onChange={(e) => setEditName(e.target.value)} required />
          <Input label="Username" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} required />
          <Input label="Mobile Number" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
          <Input label="College / Organization" value={editCollege} onChange={(e) => setEditCollege(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Flag Suspicious Modal */}
      <Modal open={Boolean(flagTarget)} onClose={() => setFlagTarget(null)} title={flagTarget?.is_flagged_suspicious ? 'Manage Suspicious Flag' : 'Flag Suspicious Account'}>
        {flagTarget && (
          <div className="space-y-3.5">
            <p className="text-xs text-ink-secondary">
              Account: <strong className="text-ink">@{flagTarget.username || 'missing'}</strong> ({flagTarget.email})
            </p>
            <Textarea
              label="Review reason / note"
              rows={3}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="e.g., Repeated unverified registrations or suspected spam."
            />
            <div className="flex justify-end gap-2 pt-2">
              {flagTarget.is_flagged_suspicious && (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await runAction(flagTarget.id, { action: 'flag_candidate', flagged: false, reason: '' }, 'Suspicious flag cleared.');
                    setFlagTarget(null);
                  }}
                >
                  Clear Flag
                </Button>
              )}
              <Button
                variant="danger"
                onClick={async () => {
                  await runAction(flagTarget.id, { action: 'flag_candidate', flagged: true, reason: flagReason }, 'Account flagged for review.');
                  setFlagTarget(null);
                }}
              >
                <Flag className="w-4 h-4" /> Save Flag
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Permanent Delete Confirmation Dialog */}
      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Confirm Permanent Deletion" maxWidthClass="max-w-md">
        {deleteTarget && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-danger-soft/70 border border-danger/40 flex gap-2.5 text-xs text-danger-text">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Are you sure you want to permanently delete this candidate account? This revokes all active sessions, removes authentication access, deletes personal database records, and purges uploaded private files.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-bg-subtle border border-line text-xs space-y-1">
              <p><span className="text-ink-tertiary">Username:</span> <strong className="text-ink">{deleteTarget.username || 'Not set'}</strong></p>
              <p><span className="text-ink-tertiary">Email:</span> <strong className="text-ink">{deleteTarget.email}</strong></p>
              <p><span className="text-ink-tertiary">User ID:</span> <span className="font-mono text-[11px] text-ink-secondary">{deleteTarget.id}</span></p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
                <Trash2 className="w-4 h-4" /> {deleting ? 'Deleting...' : 'Permanently Delete'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
