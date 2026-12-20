import React, { useState } from 'react';
import { WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui';

/**
 * Calm, non-blocking banner shown to users whenever the Supabase backend is unavailable.
 * Never interrupts typing or discards local changes.
 */
export const BackendStatusBanner: React.FC = () => {
  const { backendHealth, checkBackendHealth } = useApp();
  const [checking, setChecking] = useState(false);

  if (backendHealth.state !== 'unavailable' && backendHealth.state !== 'error') {
    return null;
  }

  const isUnavailable = backendHealth.state === 'unavailable';

  return (
    <div
      role="alert"
      className={`px-4 py-2.5 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${
        isUnavailable
          ? 'bg-warning-soft/85 border-warning/40 text-warning-text'
          : 'bg-danger-soft/85 border-danger/40 text-danger-text'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {isUnavailable ? (
          <AlertTriangle className="w-4 h-4 shrink-0" />
        ) : (
          <WifiOff className="w-4 h-4 shrink-0" />
        )}
        <span className="leading-snug">
          <strong>{backendHealth.label}:</strong> {backendHealth.detail}{' '}
          Your work stays safely saved on this device and will sync automatically when connectivity returns.
        </span>
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="h-7 px-2.5 text-[11px] shrink-0"
        disabled={checking}
        onClick={async () => {
          setChecking(true);
          await checkBackendHealth();
          setChecking(false);
        }}
      >
        <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
        {checking ? 'Checking...' : 'Retry'}
      </Button>
    </div>
  );
};
