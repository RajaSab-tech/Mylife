import React, { useState } from 'react';
import { Lock, ShieldCheck, Fingerprint, AlertTriangle } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button, Input } from '@/components/ui';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from '@/lib/security';

export const PinLockOverlay: React.FC = () => {
  const { isLocked, unlockAppWithPin, data, notify } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  if (!isLocked) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = checkRateLimit('app_pin', 5, 60_000);
    if (!limit.allowed) {
      setError(`Too many attempts. Please wait ${limit.waitSec}s.`);
      return;
    }
    setChecking(true);
    setError('');
    const ok = await unlockAppWithPin(pin);
    setChecking(false);
    if (ok) {
      resetRateLimit('app_pin');
      setPin('');
    } else {
      recordFailedAttempt('app_pin', 5, 60_000);
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-bg/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-surface border border-line rounded-2xl shadow-float p-6 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center mb-4">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-ink">MyLife OS Locked</h1>
        <p className="text-xs text-ink-secondary mt-1">
          Enter your privacy PIN to unlock your personal vault.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3 text-left">
          <Input
            type="password"
            inputMode="numeric"
            placeholder="Enter PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            autoFocus
            className="text-center tracking-[0.35em] text-base font-semibold"
          />
          {error && (
            <div className="flex items-center gap-1.5 text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={checking || pin.length < 4}>
            <ShieldCheck className="w-4 h-4" />
            {checking ? 'Verifying...' : 'Unlock Vault'}
          </Button>
        </form>

        {data.settings.biometric_enabled && (
          <button
            type="button"
            onClick={() =>
              notify('Platform biometric verification requires HTTPS + registered WebAuthn passkey on Supabase.', 'info')
            }
            className="mt-4 inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-primary-text transition-colors"
          >
            <Fingerprint className="w-4 h-4" />
            Use Biometric Unlock
          </button>
        )}

        <p className="mt-5 text-[11px] text-ink-tertiary leading-relaxed">
          PINs are hashed with PBKDF2-SHA256 (210,000 iterations). This lock adds privacy on top of authentication.
        </p>
      </div>
    </div>
  );
};
