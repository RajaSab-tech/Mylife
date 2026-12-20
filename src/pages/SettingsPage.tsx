import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Lock,
  Download,
  Upload,
  Trash2,
  Sun,
  Moon,
  Monitor,
  LogOut,
  Database,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  PageHeader,
  Select,
  Toggle,
} from '@/components/ui';
import { checkBiometricSupport } from '@/lib/crypto';
import type { ThemeMode } from '@/types';

export const SettingsPage: React.FC = () => {
  const {
    data,
    isCloudMode,
    syncStatus,
    syncNow,
    changeAccountPassword,
    deleteCloudAccount,
    authUser,
    updateProfile,
    updateSettings,
    setTheme,
    enablePin,
    disablePin,
    loadDemoData,
    removeDemoData,
    exportEncryptedBackup,
    exportPlainJsonBackup,
    restoreBackupFile,
    signOut,
    wipeAllData,
    notify,
  } = useApp();

  const [fullName, setFullName] = useState(data.profile.full_name);
  const [college, setCollege] = useState(data.profile.college_name);
  const [degree, setDegree] = useState(data.profile.degree);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);

  const [backupPass, setBackupPass] = useState('');
  const [restorePass, setRestorePass] = useState('');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [cloudDeleteOpen, setCloudDeleteOpen] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const { canInstallNatively, isInstalled, isIos, promptInstall } = useInstallPrompt();

  useEffect(() => {
    checkBiometricSupport().then(setBioAvailable);
  }, []);

  const handlePinSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length < 4 || newPin.length > 10) {
      notify('PIN must be 4–10 digits.', 'error');
      return;
    }
    if (newPin !== confirmPin) {
      notify('PIN confirmation does not match.', 'error');
      return;
    }
    await enablePin(newPin);
    setNewPin('');
    setConfirmPin('');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await restoreBackupFile(file, restorePass || undefined);
    notify(res.message, res.ok ? 'success' : 'error');
    setRestorePass('');
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-4xl animate-fade-in">
      <PageHeader
        title="Settings & Security"
        subtitle="Manage your privacy lock, theme, backups, notifications, and account."
      />

      {/* Connection Mode Banner */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isCloudMode ? 'bg-success-soft text-success-text' : 'bg-warning-soft text-warning-text'}`}>
            <Database className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">
              {isCloudMode ? 'Supabase Cloud Mode (RLS Enabled)' : 'Offline Local Vault Mode'}
            </p>
            <p className="text-xs text-ink-secondary">
              {isCloudMode && authUser
                ? `Signed in as ${authUser.email}`
                : 'Data is saved privately in this browser IndexedDB. Configure .env.local to enable Supabase cloud sync.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isCloudMode && authUser && (
            <Button variant="secondary" size="sm" onClick={syncNow} disabled={syncStatus.state === 'syncing'}>
              <RefreshCw className={`w-3.5 h-3.5 ${syncStatus.state === 'syncing' ? 'animate-spin' : ''}`} />
              {syncStatus.state === 'syncing' ? 'Syncing...' : 'Sync Now'}
            </Button>
          )}
          <Badge tone={isCloudMode ? 'success' : 'warning'}>{isCloudMode ? 'Connected' : 'Local Only'}</Badge>
        </div>
      </Card>

      {/* Install App on Mobile / Desktop (PWA) */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary-text flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Install MyLife OS on Your Phone / Laptop</h2>
            <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
              {isInstalled
                ? 'MyLife OS is already installed on this device!'
                : canInstallNatively
                  ? 'Tap Install App to add MyLife OS to your home screen with offline shell support.'
                  : isIos
                    ? 'On iPhone/iPad Safari: tap Share (↑) → "Add to Home Screen".'
                    : 'On Android Chrome: open browser menu (⋮) → "Install app" or "Add to Home screen" (requires HTTPS or localhost).'}
            </p>
          </div>
        </div>
        {!isInstalled && canInstallNatively && (
          <Button
            size="sm"
            onClick={async () => {
              const res = await promptInstall();
              if (res === 'accepted') notify('MyLife OS installed!');
            }}
          >
            <Download className="w-4 h-4" /> Install App
          </Button>
        )}
      </Card>

      {/* Appearance */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-ink">Appearance</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
              ['system', 'System', Monitor],
            ] as [ThemeMode, string, React.ElementType][]
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-xs font-medium transition-colors ${
                data.settings.theme === mode
                  ? 'bg-primary-soft border-primary text-primary-text'
                  : 'bg-bg-subtle border-line text-ink-secondary hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Profile */}
      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-ink">Profile</h2>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            updateProfile({ full_name: fullName.trim(), college_name: college.trim(), degree: degree.trim() });
            notify('Profile updated.');
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Select
              label="Currency"
              value={data.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value })}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </Select>
            <Input label="College / University" value={college} onChange={(e) => setCollege(e.target.value)} />
            <Input label="Program / Year" value={degree} onChange={(e) => setDegree(e.target.value)} />
          </div>
          <Button type="submit" size="sm">Save Profile</Button>
        </form>
      </Card>

      {/* Security & Privacy Lock */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary-text" />
            <h2 className="text-sm font-semibold text-ink">Security & Privacy Lock</h2>
          </div>
          <Badge tone={data.settings.pin_enabled ? 'success' : 'default'}>
            {data.settings.pin_enabled ? 'PIN Active' : 'PIN Off'}
          </Badge>
        </div>

        <form onSubmit={handlePinSave} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Input
            label={data.settings.pin_enabled ? 'New PIN (4–10 digits)' : 'Set Privacy PIN'}
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="••••"
          />
          <Input
            label="Confirm PIN"
            type="password"
            inputMode="numeric"
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="••••"
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">{data.settings.pin_enabled ? 'Update PIN' : 'Enable PIN'}</Button>
            {data.settings.pin_enabled && (
              <Button variant="danger" onClick={disablePin}>Off</Button>
            )}
          </div>
        </form>

        <div className="pt-3 border-t border-line space-y-3">
          {isCloudMode && authUser && (
            <form
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end pb-3 border-b border-line"
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPw !== confPw) {
                  notify('New password confirmation does not match.', 'error');
                  return;
                }
                setPwSaving(true);
                const res = await changeAccountPassword(curPw, newPw);
                setPwSaving(false);
                if (res.error) notify(res.error, 'error');
                else {
                  setCurPw('');
                  setNewPw('');
                  setConfPw('');
                  notify('Account password updated securely.');
                }
              }}
            >
              <Input label="Current Password" type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} required />
              <Input label="New Password" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
              <Input label="Confirm New" type="password" value={confPw} onChange={(e) => setConfPw(e.target.value)} required />
              <Button type="submit" disabled={pwSaving}>{pwSaving ? 'Updating...' : 'Change Password'}</Button>
            </form>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Auto-lock after inactivity"
              value={String(data.settings.auto_lock_minutes)}
              onChange={(e) => updateSettings({ auto_lock_minutes: Number(e.target.value) })}
            >
              <option value="2">2 minutes</option>
              <option value="5">5 minutes</option>
              <option value="10">10 minutes</option>
              <option value="30">30 minutes</option>
            </Select>
          </div>
          <Toggle
            checked={data.settings.diary_lock_required}
            onChange={(v) => updateSettings({ diary_lock_required: v })}
            label="Extra Lock for Private Diary"
            description="Requires PIN verification before viewing Diary and hides entries from universal search."
          />
          <Toggle
            checked={data.settings.biometric_enabled}
            onChange={(v) => {
              if (v && !bioAvailable) {
                notify('Platform biometrics are not available on this device/browser.', 'info');
              }
              updateSettings({ biometric_enabled: v });
            }}
            label="Biometric Unlock Preference"
            description={bioAvailable ? 'Device supports platform authenticator.' : 'Not detected on this device (HTTPS + passkey required).'}
          />
          <Toggle
            checked={data.settings.notification_privacy_mode}
            onChange={(v) => updateSettings({ notification_privacy_mode: v })}
            label="Privacy-Focused Notifications"
            description='Masks private content (shows "You have a private reminder." instead of sensitive text).'
          />
        </div>
      </Card>

      {/* Backup & Recovery */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary-text" />
          <h2 className="text-sm font-semibold text-ink">Encrypted Backup & Recovery</h2>
        </div>
        {data.settings.last_backup_at && (
          <p className="text-xs text-success-text flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Last backup: {data.settings.last_backup_at.slice(0, 16).replace('T', ' ')}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-bg-subtle border border-line space-y-3">
            <p className="text-xs font-semibold text-ink">Export Backup (AES-256-GCM)</p>
            <Input
              type="password"
              placeholder="Encryption passphrase (min 4 chars)"
              value={backupPass}
              onChange={(e) => setBackupPass(e.target.value)}
            />
            <div className="flex gap-2 flex-wrap">
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    await exportEncryptedBackup(backupPass);
                    setBackupPass('');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Export failed.', 'error');
                  }
                }}
              >
                <Download className="w-3.5 h-3.5" /> Encrypted Backup
              </Button>
              <Button variant="secondary" size="sm" onClick={exportPlainJsonBackup}>
                Plain JSON
              </Button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-bg-subtle border border-line space-y-3">
            <p className="text-xs font-semibold text-ink">Restore Backup File</p>
            <Input
              type="password"
              placeholder="Passphrase (if encrypted)"
              value={restorePass}
              onChange={(e) => setRestorePass(e.target.value)}
            />
            <input ref={restoreInputRef} type="file" accept=".json" className="hidden" onChange={handleRestore} />
            <Button variant="secondary" size="sm" onClick={() => restoreInputRef.current?.click()}>
              <Upload className="w-3.5 h-3.5" /> Choose Backup JSON
            </Button>
          </div>
        </div>
      </Card>

      {/* Demo Data Management */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Demo Data</h2>
          <p className="text-xs text-ink-secondary">
            {data.settings.has_demo_data
              ? 'Clearly-marked demo records are currently loaded.'
              : 'Optionally load sample data to explore charts and workflows.'}
          </p>
        </div>
        <div className="flex gap-2">
          {data.settings.has_demo_data ? (
            <Button variant="danger" size="sm" onClick={removeDemoData}>
              <Trash2 className="w-3.5 h-3.5" /> Remove Demo Data
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={loadDemoData}>
              Load Demo Data
            </Button>
          )}
        </div>
      </Card>

      {/* Security Event Log */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-ink">Recent Security Activity</h2>
        <p className="text-[11px] text-ink-tertiary">Audit events never record diary content, passwords, or PIN values.</p>
        {data.security_events.length === 0 ? (
          <p className="text-xs text-ink-secondary py-3">No security events logged yet.</p>
        ) : (
          <div className="divide-y divide-line max-h-56 overflow-y-auto">
            {data.security_events.slice(0, 15).map((ev) => (
              <div key={ev.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-ink">{ev.summary}</span>
                <span className="text-[10px] text-ink-tertiary shrink-0">{ev.created_at.slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Session & Danger Zone */}
      <Card className="p-5 border-danger/40 space-y-4">
        <div className="flex items-center gap-2 text-danger-text">
          <AlertTriangle className="w-4 h-4" />
          <h2 className="text-sm font-semibold">Session & Danger Zone</h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => signOut(false)}>
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
          {isCloudMode && (
            <Button variant="secondary" size="sm" onClick={() => signOut(true)}>
              <LogOut className="w-3.5 h-3.5" /> Logout All Devices
            </Button>
          )}
          {isCloudMode && authUser && (
            <Button variant="danger" size="sm" onClick={() => setCloudDeleteOpen(true)}>
              <Trash2 className="w-3.5 h-3.5" /> Delete Cloud Account
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={() => setWipeOpen(true)}>
            <Trash2 className="w-3.5 h-3.5" /> Permanently Delete Local Data
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={cloudDeleteOpen}
        title="Permanently Delete Cloud Account?"
        message="This invokes the delete-account Edge Function to delete your Supabase auth account, all 21 database tables, and all private files in storage. This cannot be undone."
        confirmLabel="Delete Account Forever"
        onConfirm={async () => {
          const res = await deleteCloudAccount();
          notify(res.ok ? 'Account deleted permanently.' : res.error || 'Delete failed.', res.ok ? 'info' : 'error');
        }}
        onCancel={() => setCloudDeleteOpen(false)}
      />

      <ConfirmDialog
        open={wipeOpen}
        title="Permanently Delete All Vault Data?"
        message="This will erase every task, diary entry, note, attendance record, log, expense, goal, and uploaded local document from this browser. Export a backup first if you want to keep anything."
        confirmLabel="Yes, Delete Everything"
        onConfirm={wipeAllData}
        onCancel={() => setWipeOpen(false)}
      />
    </div>
  );
};
