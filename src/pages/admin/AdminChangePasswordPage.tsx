import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button, Card, Input, PageHeader, ProgressBar } from '@/components/ui';
import { evaluatePasswordStrength } from '@/lib/security';

export const AdminChangePasswordPage: React.FC = () => {
  const { data, changeAccountPassword, notify } = useApp();
  const navigate = useNavigate();

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const forced = data.profile.must_change_password;
  const strength = evaluatePasswordStrength(newPw);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (strength.score < 3) {
      setError('New password must be strong (at least 10 characters with uppercase, lowercase, number, and symbol).');
      return;
    }
    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (currentPw === newPw) {
      setError('New password cannot reuse your current password.');
      return;
    }

    setSaving(true);
    try {
      const res = await changeAccountPassword(currentPw, newPw);
      if (res.error) {
        setError(res.error);
        return;
      }
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setSuccess('Administrator password updated securely!');
      notify('Password updated successfully.');
      if (forced) {
        setTimeout(() => navigate('/admin', { replace: true }), 900);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-5 animate-fade-in">
      <PageHeader
        title="Change Admin Password"
        subtitle="Verify your current password and set a strong replacement."
        showBack={!forced}
        backFallback="/admin"
      />

      {forced && (
        <Card className="p-4 bg-warning-soft/80 border-warning/40 flex items-start gap-2.5 text-xs text-warning-text">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Action Required:</strong> You signed in with a temporary setup password. Change it now before accessing the Admin Dashboard.
          </p>
        </Card>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Input
              label="Current Password"
              type={showPw ? 'text' : 'password'}
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-3 top-[30px] text-ink-tertiary hover:text-ink"
              aria-label="Toggle password visibility"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div>
            <Input
              label="New Password"
              type={showPw ? 'text' : 'password'}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              autoComplete="new-password"
              required
            />
            {newPw && (
              <div className="mt-2 space-y-1">
                <ProgressBar
                  value={(strength.score / 4) * 100}
                  colorClass={strength.score <= 1 ? 'bg-danger' : strength.score === 2 ? 'bg-warning' : 'bg-success'}
                />
                <p className="text-[11px] text-ink-secondary">
                  Strength: <span className="font-medium text-ink">{strength.label}</span>
                  {strength.feedback[0] ? ` • ${strength.feedback[0]}` : ''}
                </p>
              </div>
            )}
          </div>

          <Input
            label="Confirm New Password"
            type={showPw ? 'text' : 'password'}
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            autoComplete="new-password"
            required
          />

          {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}
          {success && (
            <p className="text-xs text-success-text bg-success-soft px-3 py-2 rounded-xl flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> {success}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={saving}>
            <KeyRound className="w-4 h-4" />
            {saving ? 'Updating...' : 'Update Admin Password'}
          </Button>
        </form>
      </Card>
    </div>
  );
};
