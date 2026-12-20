import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type BackendHealthState = 'online' | 'unavailable' | 'error' | 'unconfigured';

export interface BackendHealth {
  state: BackendHealthState;
  label: 'Online' | 'Temporarily unavailable' | 'Connection error' | 'Local Vault Mode';
  latencyMs: number | null;
  lastCheckedAt: string | null;
  lastOnlineAt: string | null;
  consecutiveFailures: number;
  detail: string;
}

export const INITIAL_BACKEND_HEALTH: BackendHealth = {
  state: isSupabaseConfigured ? 'online' : 'unconfigured',
  label: isSupabaseConfigured ? 'Online' : 'Local Vault Mode',
  latencyMs: null,
  lastCheckedAt: null,
  lastOnlineAt: null,
  consecutiveFailures: 0,
  detail: isSupabaseConfigured
    ? 'Supabase connectivity check pending.'
    : 'Running in offline Local Vault mode (no Supabase credentials configured).',
};

const TIMEOUT_MS = 6_000;

/**
 * Lightweight, read-only database connectivity probe using public app_settings metadata.
 * NEVER exposes passwords, service-role keys, or private user records.
 * Note: Application-level monitoring CANNOT automatically resume a paused Supabase project.
 */
export async function probeSupabaseHealth(previous: BackendHealth): Promise<BackendHealth> {
  const checkedAt = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    return {
      state: 'unconfigured',
      label: 'Local Vault Mode',
      latencyMs: null,
      lastCheckedAt: checkedAt,
      lastOnlineAt: previous.lastOnlineAt,
      consecutiveFailures: 0,
      detail: 'No Supabase cloud project configured.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      state: 'error',
      label: 'Connection error',
      latencyMs: null,
      lastCheckedAt: checkedAt,
      lastOnlineAt: previous.lastOnlineAt,
      consecutiveFailures: previous.consecutiveFailures + 1,
      detail: 'Your device appears to be offline. Changes are saved safely on this device.',
    };
  }

  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const { error, status } = await supabase
      .from('app_settings')
      .select('id')
      .eq('id', 1)
      .limit(1)
      .abortSignal(controller.signal);

    clearTimeout(timer);
    const latencyMs = Math.max(1, Math.round(performance.now() - started));

    if (!error) {
      return {
        state: 'online',
        label: 'Online',
        latencyMs,
        lastCheckedAt: checkedAt,
        lastOnlineAt: checkedAt,
        consecutiveFailures: 0,
        detail: `Database reachable (${latencyMs} ms).`,
      };
    }

    // Classify HTTP/PostgREST error cleanly without leaking internals
    const isTransient = status === 502 || status === 503 || status === 504 || status === 0;
    return {
      state: isTransient ? 'unavailable' : 'error',
      label: isTransient ? 'Temporarily unavailable' : 'Connection error',
      latencyMs,
      lastCheckedAt: checkedAt,
      lastOnlineAt: previous.lastOnlineAt,
      consecutiveFailures: previous.consecutiveFailures + 1,
      detail: isTransient
        ? 'The Supabase backend may be paused, restarting, or temporarily unreachable.'
        : 'Unable to complete the database connectivity check.',
    };
  } catch (err) {
    clearTimeout(timer);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      state: isAbort ? 'unavailable' : 'error',
      label: isAbort ? 'Temporarily unavailable' : 'Connection error',
      latencyMs: null,
      lastCheckedAt: checkedAt,
      lastOnlineAt: previous.lastOnlineAt,
      consecutiveFailures: previous.consecutiveFailures + 1,
      detail: isAbort
        ? 'Connection timed out — the backend may be paused or experiencing temporary downtime.'
        : 'Could not reach the Supabase backend. Check your internet connection or project status.',
    };
  }
}
