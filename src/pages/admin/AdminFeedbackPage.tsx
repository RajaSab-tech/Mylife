import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MessageSquare,
  Search,
  RefreshCw,
  Trash2,
  Eye,
  CheckCircle2,
  ShieldCheck,
  Image as ImageIcon,
} from 'lucide-react';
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
  Select,
  Textarea,
  Toggle,
} from '@/components/ui';

type FeedbackStatus = 'New' | 'Reviewed' | 'In Progress' | 'Resolved' | 'Rejected';

interface FeedbackRow {
  id: string;
  name: string;
  email: string;
  category: string;
  message: string;
  attachment_path: string | null;
  status: FeedbackStatus;
  admin_notes: string;
  submitted_at: string;
  updated_at: string;
}

const CATEGORIES = [
  'Bug Report',
  'Feature Request',
  'UI/Design Suggestion',
  'Performance Issue',
  'General Feedback',
];
const STATUSES: FeedbackStatus[] = ['New', 'Reviewed', 'In Progress', 'Resolved', 'Rejected'];

export const AdminFeedbackPage: React.FC = () => {
  const { notify } = useApp();
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [feedbackEnabled, setFeedbackEnabled] = useState<boolean>(true);
  const [toggling, setToggling] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');

  const [active, setActive] = useState<FeedbackRow | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<FeedbackStatus>('New');
  const [signedImgUrl, setSignedImgUrl] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [fbRes, cfgRes] = await Promise.all([
      callAdminApi<{ feedback: FeedbackRow[] }>(supabase, { action: 'list_feedback' }),
      callAdminApi<{ config: { feedback_enabled: boolean } }>(supabase, { action: 'get_app_config' }),
    ]);
    if (fbRes.error) notify(fbRes.error, 'error');
    else setFeedback(fbRes.data?.feedback ?? []);
    if (cfgRes.data?.config) setFeedbackEnabled(Boolean(cfgRes.data.config.feedback_enabled));
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleEnabled = async (next: boolean) => {
    if (!supabase) return;
    setToggling(true);
    const res = await callAdminApi<{ feedback_enabled: boolean }>(supabase, {
      action: 'update_feedback_enabled',
      enabled: next,
    });
    setToggling(false);
    if (res.error) notify(res.error, 'error');
    else {
      setFeedbackEnabled(next);
      notify(
        next
          ? 'Feedback option enabled on the welcome screen.'
          : 'Feedback option disabled. Existing feedback is preserved and new submissions are blocked.',
        'info',
      );
    }
  };

  const openDetail = async (row: FeedbackRow) => {
    setActive(row);
    setStatusDraft(row.status);
    setNoteDraft(row.admin_notes ?? '');
    setSignedImgUrl(null);
    if (row.attachment_path && supabase) {
      const res = await callAdminApi<{ url: string }>(supabase, {
        action: 'get_feedback_attachment_url',
        path: row.attachment_path,
      });
      if (res.data?.url) setSignedImgUrl(res.data.url);
    }
  };

  const saveDetail = async (overrideStatus?: FeedbackStatus) => {
    if (!active || !supabase) return;
    const nextStatus = overrideStatus ?? statusDraft;
    const res = await callAdminApi(supabase, {
      action: 'update_feedback',
      id: active.id,
      status: nextStatus,
      admin_notes: noteDraft,
    });
    if (res.error) notify(res.error, 'error');
    else {
      notify('Feedback updated.');
      setActive(null);
      load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteId || !supabase) return;
    const res = await callAdminApi(supabase, { action: 'delete_feedback', id: deleteId });
    if (res.error) notify(res.error, 'error');
    else {
      notify('Feedback submission deleted.', 'info');
      setActive(null);
      load();
    }
  };

  const stats = useMemo(() => ({
    total: feedback.length,
    newCount: feedback.filter((f) => f.status === 'New').length,
    reviewed: feedback.filter((f) => f.status === 'Reviewed').length,
    inProgress: feedback.filter((f) => f.status === 'In Progress').length,
    resolved: feedback.filter((f) => f.status === 'Resolved').length,
  }), [feedback]);

  const filtered = useMemo(() => {
    const list = feedback
      .filter((f) => (catFilter === 'All' ? true : f.category === catFilter))
      .filter((f) => (statusFilter === 'All' ? true : f.status === statusFilter))
      .filter((f) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          f.id.toLowerCase().includes(q) ||
          f.name.toLowerCase().includes(q) ||
          f.email.toLowerCase().includes(q) ||
          f.message.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
        );
      });
    list.sort((a, b) =>
      sortBy === 'oldest'
        ? a.submitted_at.localeCompare(b.submitted_at)
        : b.submitted_at.localeCompare(a.submitted_at),
    );
    return list;
  }, [feedback, catFilter, statusFilter, search, sortBy]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Feedback Management"
        subtitle="Control the welcome-screen feedback portal and review submissions privately."
        backFallback="/admin"
        actions={
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        }
      />

      {/* Persistent Admin ON/OFF Control */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-primary/25 bg-primary-soft/35">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-text" />
            <h2 className="text-sm font-semibold text-ink">Feedback Option</h2>
            <Badge tone={feedbackEnabled ? 'success' : 'danger'}>
              {feedbackEnabled ? 'ON • Accepting Submissions' : 'OFF • Hidden & Blocked'}
            </Badge>
          </div>
          <p className="text-xs text-ink-secondary">
            Stored persistently in PostgreSQL and enforced both on the welcome screen UI and inside the <code className="bg-surface px-1 rounded">submit-feedback</code> backend Edge Function. Turning it OFF never deletes existing feedback.
          </p>
        </div>
        <div className={toggling ? 'opacity-60 pointer-events-none' : ''}>
          <Toggle
            checked={feedbackEnabled}
            onChange={handleToggleEnabled}
            label={feedbackEnabled ? 'Enabled' : 'Disabled'}
          />
        </div>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="p-3.5"><p className="text-[11px] text-ink-secondary">Total</p><p className="text-xl font-bold text-ink">{stats.total}</p></Card>
        <Card className="p-3.5"><p className="text-[11px] text-ink-secondary">New</p><p className="text-xl font-bold text-primary-text">{stats.newCount}</p></Card>
        <Card className="p-3.5"><p className="text-[11px] text-ink-secondary">Reviewed</p><p className="text-xl font-bold text-secondary">{stats.reviewed}</p></Card>
        <Card className="p-3.5"><p className="text-[11px] text-ink-secondary">In Progress</p><p className="text-xl font-bold text-warning-text">{stats.inProgress}</p></Card>
        <Card className="p-3.5 col-span-2 sm:col-span-1"><p className="text-[11px] text-ink-secondary">Resolved</p><p className="text-xl font-bold text-success-text">{stats.resolved}</p></Card>
      </div>

      {/* Search & Filters */}
      <Card className="p-4 flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search feedback by message, name, email, or ID..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-bg-subtle border border-line text-sm text-ink outline-none focus:border-primary"
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-10 px-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink">
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 px-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink">
          <option value="All">All Status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest')} className="h-10 px-3 rounded-xl bg-bg-subtle border border-line text-xs text-ink">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </Card>

      {/* Feedback List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="w-6 h-6" />}
          title="No feedback submissions"
          description="Submissions from the welcome screen feedback portal appear privately here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px] text-xs">
              <thead className="bg-bg-subtle border-b border-line text-[11px] uppercase text-ink-secondary">
                <tr>
                  <th className="py-3 px-4 font-medium">From / ID</th>
                  <th className="py-3 px-3 font-medium">Category</th>
                  <th className="py-3 px-3 font-medium">Message Preview</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((f) => (
                  <tr key={f.id} className="hover:bg-bg-subtle/50 align-top">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-ink">{f.name || 'Anonymous'}</p>
                      <p className="text-[11px] text-ink-secondary">{f.email || 'No email'}</p>
                      <p className="text-[10px] font-mono text-ink-tertiary mt-0.5">{f.id.slice(0, 8)}…</p>
                    </td>
                    <td className="py-3 px-3"><Badge tone="primary">{f.category}</Badge></td>
                    <td className="py-3 px-3 max-w-xs">
                      <p className="line-clamp-2 text-ink">{f.message}</p>
                      {f.attachment_path && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-primary-text mt-1">
                          <ImageIcon className="w-3 h-3" /> Screenshot attached
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        tone={
                          f.status === 'Resolved' ? 'success'
                            : f.status === 'In Progress' ? 'warning'
                              : f.status === 'Rejected' ? 'danger'
                                : f.status === 'Reviewed' ? 'secondary'
                                  : 'primary'
                        }
                      >
                        {f.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-ink-secondary">{f.submitted_at.slice(0, 10)}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Button variant="ghost" size="icon" title="Open feedback" onClick={() => openDetail(f)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" title="Delete feedback" onClick={() => setDeleteId(f.id)}>
                        <Trash2 className="w-4 h-4 text-danger-text" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail Modal */}
      <Modal open={Boolean(active)} onClose={() => setActive(null)} title="Feedback Details" maxWidthClass="max-w-xl">
        {active && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-bg-subtle text-xs">
              <div><p className="text-ink-tertiary">Name</p><p className="font-semibold text-ink">{active.name || 'Anonymous'}</p></div>
              <div><p className="text-ink-tertiary">Email</p><p className="font-semibold text-ink">{active.email || 'Not provided'}</p></div>
              <div><p className="text-ink-tertiary">Category</p><p className="font-semibold text-ink">{active.category}</p></div>
              <div><p className="text-ink-tertiary">Submitted</p><p className="font-semibold text-ink">{active.submitted_at.slice(0, 16).replace('T', ' ')}</p></div>
            </div>

            <div className="p-3.5 rounded-xl border border-line bg-surface">
              <p className="text-[11px] font-medium text-ink-tertiary mb-1">Full Message</p>
              <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed">{active.message}</p>
            </div>

            {signedImgUrl && (
              <div>
                <p className="text-xs font-medium text-ink-secondary mb-1.5">Attached Screenshot (60s signed URL)</p>
                <a href={signedImgUrl} target="_blank" rel="noopener noreferrer">
                  <img src={signedImgUrl} alt="Feedback screenshot" className="w-full max-h-64 object-contain rounded-xl border border-line bg-bg-subtle" />
                </a>
              </div>
            )}

            <Select label="Feedback Status" value={statusDraft} onChange={(e) => setStatusDraft(e.target.value as FeedbackStatus)}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>

            <Textarea
              label="Internal Admin Notes"
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Private notes visible only to Admin..."
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button variant="danger" size="sm" onClick={() => setDeleteId(active.id)}>
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </Button>
              <div className="flex gap-2">
                {active.status === 'New' && (
                  <Button variant="secondary" size="sm" onClick={() => saveDetail('Reviewed')}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Reviewed
                  </Button>
                )}
                <Button size="sm" onClick={() => saveDetail()}>Save Changes</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Feedback Submission"
        message="This feedback submission and any attached screenshot will be permanently removed."
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
