import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, LogOut, Shield, UserCheck } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { callAdminApi } from '@/lib/cloudSync';
import { supabase } from '@/lib/supabase';
import { Badge, Button, Card, Input, PageHeader } from '@/components/ui';

export const AdminSettingsPage: React.FC = () => {
  const { data, updateProfile, signOut, notify } = useApp();
  const [username, setUsername] = useState(data.profile.username ?? '');
  const [saving, setSaving] = useState(false);

  const handleUsernameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const res = await callAdminApi<{ username: string }>(supabase, {
        action: 'update_admin_username',
        username: username.trim(),
      });
      if (res.error) notify(res.error, 'error');
      else {
        updateProfile({ username: res.data?.username ?? username.trim() });
        notify('Admin username updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5 animate-fade-in">
      <PageHeader
        title="Admin Settings"
        subtitle="Manage administrator username, password, and active sessions."
        backFallback="/admin"
      />

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-primary-text" />
            <h2 className="text-sm font-semibold text-ink">Admin Account</h2>
          </div>
          <Badge tone="secondary">Administrator</Badge>
        </div>

        <form onSubmit={handleUsernameSave} className="space-y-3">
          <Input label="Admin Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          <Input label="Admin Email" value={data.profile.email} disabled />
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Username'}
          </Button>
        </form>
      </Card>

      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-primary-text" />
          <div>
            <p className="text-sm font-semibold text-ink">Password & Security</p>
            <p className="text-xs text-ink-secondary">Change your administrator password with current-password verification.</p>
          </div>
        </div>
        <Link to="/admin/change-password">
          <Button variant="soft" size="sm">Change Password</Button>
        </Link>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary-text" />
          <h2 className="text-sm font-semibold text-ink">Session Management</h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => signOut(false)}>
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
          <Button variant="danger" size="sm" onClick={() => signOut(true)}>
            <LogOut className="w-3.5 h-3.5" /> Logout From All Devices
          </Button>
        </div>
      </Card>
    </div>
  );
};
