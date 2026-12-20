import React, { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { APP_VERSION, compareVersions, fetchServerVersion, type AppVersionMeta } from '@/lib/version';
import { Button } from '@/components/ui';

/**
 * Non-intrusive Automatic App Update Banner (PWA Service Worker + version.json check).
 * - Downloads updated static assets automatically in the background.
 * - NEVER forces a mid-typing reload (safe for diary/notes editing).
 * - NEVER clears localStorage, IndexedDB, or user authentication sessions.
 */
export const UpdateBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [serverMeta, setServerMeta] = useState<AppVersionMeta | null>(null);
  const [versionUpdateAvailable, setVersionUpdateAvailable] = useState(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for new SW updates every 15 minutes and when tab regains focus
      const check = () => registration.update().catch(() => {});
      const id = window.setInterval(check, 15 * 60_000);
      window.addEventListener('focus', check);
      return () => {
        window.clearInterval(id);
        window.removeEventListener('focus', check);
      };
    },
  });

  useEffect(() => {
    let active = true;
    const checkMeta = async () => {
      const meta = await fetchServerVersion();
      if (!active || !meta) return;
      setServerMeta(meta);
      if (compareVersions(meta.version, APP_VERSION) > 0) {
        setVersionUpdateAvailable(true);
      }
    };
    checkMeta();
    const id = window.setInterval(checkMeta, 15 * 60_000);
    window.addEventListener('focus', checkMeta);
    return () => {
      active = false;
      window.clearInterval(id);
      window.removeEventListener('focus', checkMeta);
    };
  }, []);

  const show = (needRefresh || versionUpdateAvailable) && !dismissed;
  if (!show) return null;

  const handleUpdateNow = async () => {
    setUpdating(true);
    // Brief grace delay allows any debounced IndexedDB autosave to flush safely
    await new Promise((r) => setTimeout(r, 250));
    try {
      if (needRefresh) {
        await updateServiceWorker(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:right-auto sm:w-[390px] z-[90] bg-surface border border-primary/35 rounded-2xl shadow-float p-4 animate-slide-up"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary-text flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-ink leading-snug">
              A new version of MyLife OS is available!
            </p>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss update notification"
              className="text-ink-tertiary hover:text-ink p-0.5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
            New improvements and features are ready. Update now to enjoy the latest experience.
            {serverMeta?.version ? ` (v${APP_VERSION} → v${serverMeta.version})` : ''}
          </p>
          {serverMeta?.releaseNotes && (
            <p className="text-[11px] text-ink-tertiary mt-1 line-clamp-2">{serverMeta.releaseNotes}</p>
          )}
          <div className="flex items-center gap-2 mt-3">
            <Button size="sm" onClick={handleUpdateNow} disabled={updating}>
              <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
              {updating ? 'Updating...' : 'Update Now'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDismissed(true)} disabled={updating}>
              Later
            </Button>
          </div>
          <p className="text-[10px] text-ink-tertiary mt-2">
            Your data, diary entries, notes, and login session stay completely preserved.
          </p>
        </div>
      </div>
    </div>
  );
};
