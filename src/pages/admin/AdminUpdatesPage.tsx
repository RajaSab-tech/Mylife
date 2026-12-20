import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Sparkles, CheckCircle2, Send } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { callAdminApi } from '@/lib/cloudSync';
import { supabase } from '@/lib/supabase';
import { APP_VERSION, compareVersions } from '@/lib/version';
import { Badge, Button, Card, Input, PageHeader, Textarea } from '@/components/ui';

interface ReleaseRow {
  id: string;
  version: string;
  release_notes: string;
  min_supported_version: string;
  is_latest: boolean;
  published_by: string;
  published_at: string;
}

interface AppConfig {
  current_version: string;
  latest_version: string;
  min_supported_version: string;
  release_notes: string;
  published_at: string;
  feedback_enabled: boolean;
}

export const AdminUpdatesPage: React.FC = () => {
  const { notify } = useApp();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [releases, setReleases] = useState<ReleaseRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [version, setVersion] = useState('');
  const [minVersion, setMinVersion] = useState('1.0.0');
  const [notes, setNotes] = useState('');
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const res = await callAdminApi<{ config: AppConfig; releases: ReleaseRow[] }>(supabase, {
      action: 'get_app_config',
    });
    if (res.error) notify(res.error, 'error');
    else {
      setConfig(res.data?.config ?? null);
      setReleases(res.data?.releases ?? []);
    }
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !version.trim() || !notes.trim()) return;
    setPublishing(true);
    const res = await callAdminApi(supabase, {
      action: 'publish_release',
      version: version.trim(),
      min_supported_version: minVersion.trim() || '1.0.0',
      release_notes: notes.trim(),
    });
    setPublishing(false);
    if (res.error) notify(res.error, 'error');
    else {
      notify(`Release metadata v${version.trim()} published!`);
      setVersion('');
      setNotes('');
      load();
    }
  };

  const latestVersion = config?.latest_version ?? APP_VERSION;
  const upToDate = compareVersions(APP_VERSION, latestVersion) >= 0;

  return (
    <div className="space-y-5 max-w-4xl animate-fade-in">
      <PageHeader
        title="Application Updates"
        subtitle="Manage PWA version metadata, release notes, and safe automatic update notices."
        backFallback="/admin"
        actions={
          <Button variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        }
      />

      {/* Version Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Current Build Version</p>
          <p className="text-2xl font-bold text-ink mt-1">v{APP_VERSION}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Latest Published Version</p>
          <p className="text-2xl font-bold text-primary-text mt-1">v{latestVersion}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-secondary">Update Status</p>
          <div className="mt-2">
            <Badge tone={upToDate ? 'success' : 'warning'}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              {upToDate ? 'Up to Date' : 'Update Available'}
            </Badge>
          </div>
          {config?.published_at && (
            <p className="text-[10px] text-ink-tertiary mt-1.5">
              Last published: {config.published_at.slice(0, 16).replace('T', ' ')}
            </p>
          )}
        </Card>
      </div>

      {/* How safe updates work */}
      <Card className="p-4 bg-primary-soft/45 border-primary/25 text-xs text-ink-secondary space-y-1.5">
        <p className="font-semibold text-primary-text flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" /> How Automatic PWA Updates Work
        </p>
        <p className="leading-relaxed">
          Whenever you deploy a new build to Vercel (updating <code className="bg-surface px-1 rounded">public/version.json</code> and <code className="bg-surface px-1 rounded">src/lib/version.ts</code>), existing installed mobile/desktop PWAs automatically download the new assets in the background and show an <strong>Update Now / Later</strong> banner — without uninstalling, losing IndexedDB/cloud data, or interrupting active typing.
        </p>
      </Card>

      {/* Publish Release Note Metadata */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-ink">Publish Release Metadata</h2>
        <form onSubmit={publish} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="New Version Number"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="e.g., 1.2.0"
              required
            />
            <Input
              label="Minimum Supported Version"
              value={minVersion}
              onChange={(e) => setMinVersion(e.target.value)}
              placeholder="e.g., 1.0.0"
            />
          </div>
          <Textarea
            label="Release Notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe new features, bug fixes, and improvements..."
            required
          />
          <Button type="submit" disabled={publishing}>
            <Send className="w-4 h-4" />
            {publishing ? 'Publishing...' : 'Publish Release Notes'}
          </Button>
        </form>
      </Card>

      {/* Release History */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-ink">Release History</h2>
        {releases.length === 0 ? (
          <p className="text-xs text-ink-secondary py-4">No releases recorded yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {releases.map((r) => (
              <div key={r.id} className="py-3 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-ink">v{r.version}</span>
                    {r.is_latest && <Badge tone="success">Latest</Badge>}
                    <span className="text-[10px] text-ink-tertiary">Min: v{r.min_supported_version}</span>
                  </div>
                  <span className="text-[11px] text-ink-tertiary">
                    {r.published_at.slice(0, 16).replace('T', ' ')} • {r.published_by}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">{r.release_notes}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
