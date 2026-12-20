import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  FileText,
  Flame,
  CalendarCheck,
  GraduationCap,
  Briefcase,
  Calendar,
  Wallet,
  Target,
  FolderLock,
  BarChart3,
  Settings,
  Search,
  Plus,
  Bell,
  Sun,
  Moon,
  Lock,
  X,
  WifiOff,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
  Shield,
  CheckCircle2,
  AlertCircle,
  Info,
  HelpCircle,
  User as UserIcon,
  LogOut,
  KeyRound,
  Users,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useOutsideClick } from '@/hooks/useOutsideClick';
import { Badge, Button, cn } from '@/components/ui';
import { UniversalSearchModal } from '@/components/search/UniversalSearchModal';
import { QuickAddModal } from '@/components/modals/QuickAddModal';
import { PinLockOverlay } from '@/components/auth/PinLockOverlay';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';

export const CANDIDATE_NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/tasks', label: 'Tasks', icon: CheckSquare },
  { path: '/diary', label: 'Diary', icon: BookOpen },
  { path: '/notes', label: 'Notes', icon: FileText },
  { path: '/habits', label: 'Habits', icon: Flame },
  { path: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { path: '/study', label: 'Study Tracker', icon: GraduationCap },
  { path: '/internship', label: 'Internship', icon: Briefcase },
  { path: '/calendar', label: 'Calendar', icon: Calendar },
  { path: '/expenses', label: 'Expenses', icon: Wallet },
  { path: '/goals', label: 'Goals', icon: Target },
  { path: '/documents', label: 'Documents', icon: FolderLock },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export const ADMIN_NAV_ITEMS = [
  { path: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard },
  { path: '/admin/users', label: 'User Management', icon: Users },
  { path: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
  { path: '/admin/updates', label: 'App Updates', icon: RefreshCw },
  { path: '/admin/change-password', label: 'Change Password', icon: KeyRound },
  { path: '/admin/settings', label: 'Admin Settings', icon: Settings },
];

const MOBILE_PRIMARY = ['/', '/tasks', '/diary', '/study'];

type ToolbarMenu = 'quickAdd' | 'notifications' | 'profile' | 'help' | null;

export const AppShell: React.FC = () => {
  const {
    data,
    isOnline,
    isCloudMode,
    setSearchOpen,
    setQuickAddType,
    setTheme,
    lockApp,
    signOut,
    markAllNotificationsRead,
    markNotificationRead,
    toasts,
    dismissToast,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ToolbarMenu>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const toolbarRef = useRef<HTMLDivElement>(null);
  const closeMenus = useCallback(() => setActiveMenu(null), []);

  // Close dropdown on outside click / touchstart / Escape
  useOutsideClick(toolbarRef, activeMenu !== null, closeMenus);

  // Close all dropdowns & mobile drawers whenever the route changes
  useEffect(() => {
    setActiveMenu(null);
    setMoreOpen(false);
  }, [location.pathname]);

  const toggleMenu = (menu: Exclude<ToolbarMenu, null>) => {
    setActiveMenu((prev) => (prev === menu ? null : menu));
  };

  const isAdmin = data.profile.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV_ITEMS : CANDIDATE_NAV_ITEMS;
  const unreadCount = data.notifications.filter((n) => !n.is_read).length;

  const isDark =
    data.settings.theme === 'dark' ||
    (data.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    closeMenus();
    setTheme(isDark ? 'light' : 'dark');
  };

  const initials = (data.profile.full_name || data.profile.username || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-bg text-ink flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 bg-surface border-r border-line sticky top-0 h-screen transition-all duration-200 z-30',
          collapsed ? 'w-[74px]' : 'w-[244px]',
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-line">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
              M
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-bold text-sm text-ink truncate">MyLife OS</p>
                <p className="text-[10px] text-ink-tertiary truncate">
                  {isAdmin ? 'Admin Console' : 'Personal Vault'}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="text-ink-tertiary hover:text-ink p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Primary navigation">
          {navItems.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/' || path === '/admin'}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all',
                  isActive
                    ? 'bg-primary-soft text-primary-text'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink',
                  collapsed && 'justify-center px-0',
                )
              }
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-line">
            <div className="rounded-xl bg-bg-subtle p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-success-soft text-success-text flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate">
                  {isAdmin ? 'Admin RBAC Active' : isCloudMode ? 'Cloud RLS Active' : 'Local Vault'}
                </p>
                <p className="text-[10px] text-ink-tertiary truncate">
                  {isAdmin
                    ? 'Account-level access only'
                    : data.settings.pin_enabled
                      ? 'PIN Lock Enabled'
                      : 'Set PIN in Settings'}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-surface/95 backdrop-blur-md border-b border-line px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Mobile Brand */}
            <div className="lg:hidden flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-sm">
                M
              </div>
              <span className="font-bold text-sm text-ink hidden sm:inline">MyLife OS</span>
            </div>

            {/* Desktop Universal Search Bar (Candidate workspace) */}
            {!isAdmin && (
              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  setSearchOpen(true);
                }}
                className="hidden sm:flex items-center justify-between gap-3 w-full max-w-md h-10 px-3.5 rounded-xl bg-bg-subtle hover:bg-surface-muted border border-line text-sm text-ink-tertiary transition-colors"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="truncate">Search tasks, notes, goals, logs...</span>
                </span>
                <kbd className="hidden md:inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface border border-line text-ink-tertiary">
                  Ctrl K
                </kbd>
              </button>
            )}
            {isAdmin && (
              <Badge tone="primary" className="hidden sm:inline-flex">
                <Shield className="w-3 h-3" /> Administrator Portal
              </Badge>
            )}
          </div>

          {/* Right Toolbar Controls (single ref container for reliable outside-click handling) */}
          <div ref={toolbarRef} className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isOnline && (
              <Badge tone="warning" className="hidden sm:inline-flex">
                <WifiOff className="w-3 h-3" /> Offline
              </Badge>
            )}

            {/* Mobile Search Icon */}
            {!isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                className="sm:hidden"
                onClick={() => {
                  closeMenus();
                  setSearchOpen(true);
                }}
                aria-label="Search"
              >
                <Search className="w-[18px] h-[18px]" />
              </Button>
            )}

            {/* Quick Add Dropdown (Candidate only) */}
            {!isAdmin && (
              <div className="relative">
                <Button
                  size="sm"
                  onClick={() => toggleMenu('quickAdd')}
                  aria-expanded={activeMenu === 'quickAdd'}
                  className="h-9 px-3"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Quick Add</span>
                </Button>
                {activeMenu === 'quickAdd' && (
                  <div
                    className="absolute right-0 mt-2 w-44 bg-surface border border-line rounded-xl shadow-float p-1.5 z-50 animate-fade-in"
                    role="menu"
                  >
                    {(
                      [
                        ['task', 'New Task', CheckSquare],
                        ['note', 'New Note', FileText],
                        ['diary', 'Diary Entry', BookOpen],
                        ['expense', 'Transaction', Wallet],
                        ['event', 'Calendar Event', Calendar],
                        ['habit', 'New Habit', Flame],
                      ] as const
                    ).map(([type, label, Icon]) => (
                      <button
                        key={type}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenus();
                          setQuickAddType(type);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-muted transition-colors"
                      >
                        <Icon className="w-3.5 h-3.5 text-primary-text" />
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Lock Vault */}
            {!isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  closeMenus();
                  lockApp();
                }}
                title={data.settings.pin_enabled ? 'Lock vault now' : 'Enable PIN in Settings'}
                aria-label="Lock vault"
              >
                <Lock className="w-[18px] h-[18px]" />
              </Button>
            )}

            {/* Theme Toggle */}
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </Button>

            {/* Help Menu */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleMenu('help')}
                aria-expanded={activeMenu === 'help'}
                aria-label="Help"
              >
                <HelpCircle className="w-[18px] h-[18px]" />
              </Button>
              {activeMenu === 'help' && (
                <div
                  className="absolute right-0 mt-2 w-64 bg-surface border border-line rounded-2xl shadow-float p-3.5 z-50 animate-fade-in space-y-2.5"
                  role="menu"
                >
                  <p className="text-xs font-semibold text-ink">Help & Shortcuts</p>
                  <div className="text-[11px] text-ink-secondary space-y-1.5">
                    {!isAdmin && (
                      <div className="flex justify-between">
                        <span>Universal Search</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-bg-subtle border border-line text-[10px]">Ctrl + K</kbd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Close Popups</span>
                      <kbd className="px-1.5 py-0.5 rounded bg-bg-subtle border border-line text-[10px]">Esc</kbd>
                    </div>
                  </div>
                  <p className="text-[11px] text-ink-tertiary pt-2 border-t border-line leading-relaxed">
                    Private diary entries, notes, expenses, and documents are isolated strictly to their owner account.
                  </p>
                </div>
              )}
            </div>

            {/* Notifications Menu */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleMenu('notifications')}
                aria-expanded={activeMenu === 'notifications'}
                aria-label="Notifications"
                className="relative"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger" />
                )}
              </Button>
              {activeMenu === 'notifications' && (
                <div
                  className="absolute right-0 mt-2 w-72 sm:w-80 bg-surface border border-line rounded-2xl shadow-float overflow-hidden z-50 animate-fade-in"
                  role="menu"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                    <span className="text-xs font-semibold text-ink">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markAllNotificationsRead();
                        }}
                        className="text-[11px] text-primary-text hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-line">
                    {data.notifications.length === 0 ? (
                      <p className="p-5 text-center text-xs text-ink-secondary">You&apos;re all caught up.</p>
                    ) : (
                      data.notifications.slice(0, 12).map((n) => {
                        const masked = n.is_sensitive && data.settings.notification_privacy_mode;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              closeMenus();
                              if (n.link_path) navigate(n.link_path);
                            }}
                            className={cn(
                              'w-full text-left px-4 py-3 hover:bg-surface-muted transition-colors',
                              !n.is_read && 'bg-primary-soft/40',
                            )}
                          >
                            <p className="text-xs font-medium text-ink">
                              {masked ? 'You have a private reminder.' : n.title}
                            </p>
                            <p className="text-[11px] text-ink-secondary mt-0.5 line-clamp-2">
                              {masked ? 'Open MyLife OS to view securely.' : n.body}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('profile')}
                aria-expanded={activeMenu === 'profile'}
                aria-label="Profile menu"
                className="w-9 h-9 rounded-xl bg-primary-soft text-primary-text font-semibold text-xs flex items-center justify-center hover:ring-2 hover:ring-primary/30 transition-all shrink-0"
              >
                {initials || <UserIcon className="w-4 h-4" />}
              </button>
              {activeMenu === 'profile' && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-surface border border-line rounded-2xl shadow-float overflow-hidden z-50 animate-fade-in"
                  role="menu"
                >
                  <div className="px-4 py-3 border-b border-line bg-bg-subtle/60">
                    <p className="text-xs font-semibold text-ink truncate">
                      {data.profile.full_name || data.profile.username || 'User'}
                    </p>
                    <p className="text-[11px] text-ink-secondary truncate">
                      {data.profile.email || (isAdmin ? 'Administrator' : 'Local Vault')}
                    </p>
                    <Badge tone={isAdmin ? 'secondary' : 'primary'} className="mt-1.5 capitalize">
                      {data.profile.role}
                    </Badge>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenus();
                        navigate(isAdmin ? '/admin/settings' : '/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-muted"
                    >
                      <Settings className="w-3.5 h-3.5 text-ink-secondary" />
                      {isAdmin ? 'Admin Settings' : 'Account & Settings'}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenus();
                          navigate('/admin/change-password');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-ink hover:bg-surface-muted"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-ink-secondary" />
                        Change Password
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenus();
                        signOut(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-danger-text hover:bg-danger-soft/60"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Non-blocking backend health alert banner */}
        <BackendStatusBanner />

        {/* Main Page Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-8 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line px-1 pt-1.5 pb-safe flex items-center justify-around"
        aria-label="Mobile navigation"
      >
        {isAdmin ? (
          <div className="flex items-center justify-around w-full overflow-x-auto px-1">
            {ADMIN_NAV_ITEMS.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/admin'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-medium transition-colors shrink-0 min-w-[54px]',
                    isActive ? 'text-primary-text' : 'text-ink-tertiary',
                  )
                }
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{label.replace('Admin ', '').replace(' Management', '').replace('Change ', '')}</span>
              </NavLink>
            ))}
          </div>
        ) : (
          <>
            {CANDIDATE_NAV_ITEMS.filter((i) => MOBILE_PRIMARY.includes(i.path)).map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium transition-colors min-w-[58px]',
                    isActive ? 'text-primary-text' : 'text-ink-tertiary',
                  )
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{label === 'Study Tracker' ? 'Study' : label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium min-w-[58px]',
                !MOBILE_PRIMARY.includes(location.pathname) ? 'text-primary-text' : 'text-ink-tertiary',
              )}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span>More</span>
            </button>
          </>
        )}
      </nav>

      {/* Mobile More Drawer (Candidate only) */}
      {moreOpen && !isAdmin && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] flex items-end animate-fade-in"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-surface border-t border-line rounded-t-2xl p-4 pb-safe animate-slide-up max-h-[75vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <span className="text-sm font-semibold text-ink">All Sections</span>
              <Button variant="ghost" size="icon" onClick={() => setMoreOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CANDIDATE_NAV_ITEMS.filter((i) => !MOBILE_PRIMARY.includes(i.path)).map(({ path, label, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-center transition-colors',
                      isActive
                        ? 'bg-primary-soft border-primary/30 text-primary-text'
                        : 'bg-bg-subtle border-line text-ink-secondary',
                    )
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] font-medium leading-tight">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-[80] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={cn(
              'pointer-events-auto cursor-pointer flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-float text-xs font-medium animate-slide-up bg-surface',
              t.type === 'success' && 'border-success/50 text-ink',
              t.type === 'error' && 'border-danger/60 text-danger-text',
              t.type === 'info' && 'border-primary/40 text-ink',
            )}
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-success-text shrink-0" />}
            {t.type === 'error' && <AlertCircle className="w-4 h-4 text-danger-text shrink-0" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-primary-text shrink-0" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Global Overlays */}
      {!isAdmin && <UniversalSearchModal />}
      {!isAdmin && <QuickAddModal />}
      {!isAdmin && <PinLockOverlay />}
    </div>
  );
};
