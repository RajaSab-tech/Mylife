import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  UserCheck,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Info,
  CheckCircle2,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { FeedbackWidget } from '@/components/feedback/FeedbackWidget';
import { Badge, Button, Card, Input, ProgressBar } from '@/components/ui';
import { checkRateLimit, evaluatePasswordStrength, recordFailedAttempt, resetRateLimit } from '@/lib/security';

type AuthView = 'welcome' | 'admin-login' | 'candidate-login' | 'candidate-register' | 'forgot';

export const AuthScreen: React.FC = () => {
  const { isCloudMode, signInLocal, signInWithRole, signUpCandidate, sendPasswordReset } = useApp();
  const navigate = useNavigate();

  const [view, setView] = useState<AuthView>('welcome');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Local offline fallback name
  const [localName, setLocalName] = useState('Student');

  const strength = evaluatePasswordStrength(password);

  const go = (next: AuthView) => {
    setView(next);
    setError('');
    setMessage('');
    setPassword('');
    setConfirmPassword('');
    setShowPw(false);
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = checkRateLimit('admin_login', 5, 60_000);
    if (!limit.allowed) {
      setError(`Too many login attempts. Please wait ${limit.waitSec}s.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await signInWithRole(identifier, password, 'admin');
      if (res.error) {
        recordFailedAttempt('admin_login', 5, 60_000);
        setError(res.error);
        return;
      }
      resetRateLimit('admin_login');
      if (res.mustChangePassword) {
        navigate('/admin/change-password', { replace: true });
      } else {
        navigate('/admin', { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCandidateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = checkRateLimit('candidate_login', 6, 60_000);
    if (!limit.allowed) {
      setError(`Too many attempts. Please wait ${limit.waitSec}s.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await signInWithRole(identifier, password, 'candidate');
      if (res.error) {
        recordFailedAttempt('candidate_login', 6, 60_000);
        setError(res.error);
        return;
      }
      resetRateLimit('candidate_login');
      navigate('/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCandidateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username.trim())) {
      setError('Username must be 3–32 characters using letters, numbers, dot, underscore, or hyphen.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (strength.score < 3) {
      setError('Please choose a stronger password (10+ chars, mixed case, number, and symbol).');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpCandidate({
        fullName,
        username,
        email,
        password,
        phone,
        dateOfBirth: dob,
      });
      if (res.error) setError(res.error);
      else if (res.message) {
        setMessage(res.message);
        setPassword('');
        setConfirmPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await sendPasswordReset(email);
      if (res.error) setError(res.error);
      else setMessage('If an account exists for this email, a recovery link has been sent.');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------- WELCOME SCREEN ----------------
  if (view === 'welcome') {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl space-y-8 animate-fade-in">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-2xl shadow-soft">
              M
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">MYLIFE OS</h1>
              <p className="text-sm sm:text-base text-ink-secondary mt-1.5">
                Your Personal Life Management Platform
              </p>
            </div>
            {!isCloudMode && (
              <div className="flex justify-center">
                <Badge tone="warning">Supabase not connected yet — Offline Local Vault available</Badge>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Option 1: Admin Login */}
            <Card className="p-7 flex flex-col justify-between hover:border-secondary/60 hover:shadow-soft transition-all">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-secondary-soft text-secondary flex items-center justify-center mb-4">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Option 1
                </span>
                <h2 className="text-xl font-bold text-ink mt-1">Admin Login</h2>
                <p className="text-xs sm:text-sm text-ink-secondary mt-2 leading-relaxed">
                  Manage registered candidates, account status, security monitoring, and system settings.
                  Private user diary entries and documents remain hidden.
                </p>
              </div>
              <Button variant="secondary" size="lg" className="w-full mt-6" onClick={() => go('admin-login')}>
                Open Admin Portal <ArrowRight className="w-4 h-4" />
              </Button>
            </Card>

            {/* Option 2: Candidate Login */}
            <Card className="p-7 sm:p-8 flex flex-col justify-between hover:border-primary/60 hover:shadow-soft transition-all">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center mb-4">
                  <UserCheck className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-text">
                  Option 2 • Candidate Portal
                </span>
                <h2 className="text-2xl font-bold text-ink mt-1">Welcome Back!</h2>
                <p className="text-sm text-ink-secondary mt-2 leading-relaxed">
                  Access your personal productivity dashboard.
                </p>
              </div>

              <div className="mt-7 space-y-3">
                <Button
                  size="lg"
                  className="w-full h-12 sm:h-[52px] text-[15px] font-semibold tracking-wide rounded-xl shadow-sm active:scale-[0.99]"
                  onClick={() => go('candidate-login')}
                >
                  <LogIn className="w-5 h-5" />
                  LOGIN
                </Button>

                <div className="flex items-center gap-3 pt-1">
                  <div className="h-px flex-1 bg-line" />
                  <span className="text-xs font-medium text-ink-secondary whitespace-nowrap">
                    New to MyLife OS?
                  </span>
                  <div className="h-px flex-1 bg-line" />
                </div>

                <Button
                  variant="soft"
                  size="lg"
                  className="w-full h-12 sm:h-[52px] text-[15px] font-semibold tracking-wide rounded-xl border border-primary/25 hover:border-primary/50 active:scale-[0.99]"
                  onClick={() => go('candidate-register')}
                >
                  <UserPlus className="w-5 h-5" />
                  CREATE NEW ACCOUNT
                </Button>
              </div>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-ink-tertiary">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-success-text" /> Strict multi-user data isolation (RLS)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-success-text" /> Zero ads or third-party trackers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-success-text" /> AES-256-GCM encrypted backups
            </span>
          </div>
        </div>
        <FeedbackWidget />
      </div>
    );
  }

  // ---------------- AUTH FORMS WRAPPER ----------------
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl shadow-float p-6 sm:p-7 animate-fade-in">
        <div className="flex items-center gap-3 mb-5">
          <button
            type="button"
            onClick={() => go('welcome')}
            aria-label="Back to welcome"
            className="h-9 w-9 rounded-xl border border-line bg-bg-subtle hover:bg-surface-muted flex items-center justify-center text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-ink">
              {view === 'admin-login'
                ? 'Admin Login'
                : view === 'candidate-login'
                  ? 'Candidate Login'
                  : view === 'candidate-register'
                    ? 'Create Candidate Account'
                    : 'Recover Password'}
            </h1>
            <p className="text-xs text-ink-secondary">
              {view === 'admin-login'
                ? 'Restricted administrator access'
                : view === 'candidate-register'
                  ? 'Your own private MyLife OS workspace'
                  : 'MyLife OS • Secure Authentication'}
            </p>
          </div>
        </div>

        {!isCloudMode && (
          <div className="mb-4 rounded-xl bg-warning-soft/70 border border-warning/30 p-3 flex gap-2 text-[11px] text-warning-text">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Multi-user authentication requires Supabase credentials in <code className="bg-surface px-1 rounded">.env.local</code>.
              Apply <code className="bg-surface px-1 rounded">003_multi_user_rbac_admin.sql</code> and run{' '}
              <code className="bg-surface px-1 rounded">supabase/scripts/seed_admin.mjs</code> to provision the initial admin account securely.
            </p>
          </div>
        )}

        {/* ADMIN LOGIN */}
        {view === 'admin-login' && (
          <form onSubmit={handleAdminLogin} className="space-y-3.5">
            <Input
              label="Admin username or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter admin username"
              autoComplete="username"
              required
            />
            <div className="relative">
              <Input
                label="Password / Passkey"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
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
            {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !isCloudMode}>
              <Lock className="w-4 h-4" /> {submitting ? 'Verifying...' : 'Sign In as Admin'}
            </Button>
            <div className="text-center">
              <button type="button" onClick={() => go('forgot')} className="text-xs text-ink-secondary hover:text-primary-text">
                Forgot admin password?
              </button>
            </div>
          </form>
        )}

        {/* CANDIDATE LOGIN */}
        {view === 'candidate-login' && (
          <div className="space-y-4">
            <form onSubmit={handleCandidateLogin} className="space-y-3.5">
              <Input
                label="Email or Username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or username"
                autoComplete="username"
                required
              />
              <div className="relative">
                <Input
                  label="Password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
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
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-ink-secondary cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded accent-primary"
                  />
                  Remember me
                </label>
                <button type="button" onClick={() => go('forgot')} className="text-primary-text hover:underline">
                  Forgot password?
                </button>
              </div>
              {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}
              <Button
                type="submit"
                size="lg"
                className="w-full h-12 text-[15px] font-semibold tracking-wide rounded-xl active:scale-[0.99]"
                disabled={submitting || !isCloudMode}
              >
                <LogIn className="w-5 h-5" /> {submitting ? 'Signing in...' : 'LOGIN'}
              </Button>
            </form>

            <div className="pt-2 space-y-2.5 text-center">
              <p className="text-xs font-medium text-ink-secondary">New to MyLife OS?</p>
              <Button
                variant="soft"
                size="lg"
                className="w-full h-12 text-[15px] font-semibold tracking-wide rounded-xl border border-primary/25 hover:border-primary/50 active:scale-[0.99]"
                onClick={() => go('candidate-register')}
                disabled={submitting}
              >
                <UserPlus className="w-5 h-5" /> CREATE NEW ACCOUNT
              </Button>
            </div>

            {/* Offline Local Vault option when Supabase isn't configured yet */}
            {!isCloudMode && (
              <div className="pt-4 border-t border-line space-y-2.5">
                <p className="text-[11px] font-medium text-ink-secondary">Or continue offline on this device:</p>
                <div className="flex gap-2">
                  <Input
                    value={localName}
                    onChange={(e) => setLocalName(e.target.value)}
                    placeholder="Display name"
                  />
                  <Button variant="secondary" onClick={() => signInLocal(localName)}>
                    Enter Vault
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CANDIDATE REGISTRATION */}
        {view === 'candidate-register' && (
          <form onSubmit={handleCandidateRegister} className="space-y-3">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="unique_username" required />
              <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..." />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input label="Date of Birth (optional)" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
            <div className="relative">
              <Input
                label="Password"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
            {password && (
              <div className="space-y-1">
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
            <Input
              label="Confirm Password"
              type={showPw ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <label className="flex items-start gap-2 text-[11px] text-ink-secondary cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 rounded accent-primary"
              />
              <span>
                I accept the Terms and Privacy Policy. My workspace data stays private and isolated to my account.
              </span>
            </label>
            {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}
            {message && <p className="text-xs text-success-text bg-success-soft px-3 py-2 rounded-xl">{message}</p>}
            <Button
              type="submit"
              size="lg"
              className="w-full h-12 text-[15px] font-semibold tracking-wide rounded-xl active:scale-[0.99]"
              disabled={submitting || !isCloudMode}
            >
              <UserPlus className="w-5 h-5" /> {submitting ? 'Creating Account...' : 'CREATE NEW ACCOUNT'}
            </Button>
            <p className="text-center text-xs text-ink-secondary">
              Already have an account?{' '}
              <button type="button" onClick={() => go('candidate-login')} className="text-primary-text font-medium hover:underline">
                Login
              </button>
            </p>
          </form>
        )}

        {/* FORGOT PASSWORD */}
        {view === 'forgot' && (
          <form onSubmit={handleForgot} className="space-y-3.5">
            <p className="text-xs text-ink-secondary leading-relaxed">
              Enter your registered email address and we will send you a secure password recovery link.
            </p>
            <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}
            {message && <p className="text-xs text-success-text bg-success-soft px-3 py-2 rounded-xl">{message}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !isCloudMode}>
              {submitting ? 'Sending...' : 'Send Recovery Link'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
