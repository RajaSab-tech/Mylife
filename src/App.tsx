import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/layout/AppShell';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { UpdateBanner } from '@/components/UpdateBanner';
import { SkeletonCard } from '@/components/ui';

// Lazy-load modules for fast initial bundle & smooth performance
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const TasksPage = lazy(() => import('@/pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const DiaryPage = lazy(() => import('@/pages/DiaryPage').then((m) => ({ default: m.DiaryPage })));
const NotesPage = lazy(() => import('@/pages/NotesPage').then((m) => ({ default: m.NotesPage })));
const HabitsPage = lazy(() => import('@/pages/HabitsPage').then((m) => ({ default: m.HabitsPage })));
const AttendancePage = lazy(() => import('@/pages/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const StudyTrackerPage = lazy(() => import('@/pages/StudyTrackerPage').then((m) => ({ default: m.StudyTrackerPage })));
const InternshipPage = lazy(() => import('@/pages/InternshipPage').then((m) => ({ default: m.InternshipPage })));
const CalendarPage = lazy(() => import('@/pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const ExpensesPage = lazy(() => import('@/pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const GoalsPage = lazy(() => import('@/pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const DocumentsPage = lazy(() => import('@/pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

// Admin Portal pages
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminUserDetailsPage = lazy(() => import('@/pages/admin/AdminUserDetailsPage').then((m) => ({ default: m.AdminUserDetailsPage })));
const AdminFeedbackPage = lazy(() => import('@/pages/admin/AdminFeedbackPage').then((m) => ({ default: m.AdminFeedbackPage })));
const AdminUpdatesPage = lazy(() => import('@/pages/admin/AdminUpdatesPage').then((m) => ({ default: m.AdminUpdatesPage })));
const AdminChangePasswordPage = lazy(() => import('@/pages/admin/AdminChangePasswordPage').then((m) => ({ default: m.AdminChangePasswordPage })));
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })));

const PageLoader = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
    <SkeletonCard />
    <SkeletonCard />
    <SkeletonCard />
  </div>
);

const AppRoutes: React.FC = () => {
  const { loading, isAuthenticated, data } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center font-bold text-lg animate-pulse">
            M
          </div>
          <p className="text-xs text-ink-secondary">Opening your vault...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const isAdmin = data.profile.role === 'admin';
  const mustChangePw = isAdmin && data.profile.must_change_password;

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<AppShell />}>
          {isAdmin ? (
            <>
              <Route path="admin/change-password" element={<AdminChangePasswordPage />} />
              {mustChangePw ? (
                <Route path="*" element={<Navigate to="/admin/change-password" replace />} />
              ) : (
                <>
                  <Route path="admin" element={<AdminDashboardPage />} />
                  <Route path="admin/users" element={<AdminUsersPage />} />
                  <Route path="admin/users/:userId" element={<AdminUserDetailsPage />} />
                  <Route path="admin/feedback" element={<AdminFeedbackPage />} />
                  <Route path="admin/updates" element={<AdminUpdatesPage />} />
                  <Route path="admin/settings" element={<AdminSettingsPage />} />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </>
              )}
            </>
          ) : (
            <>
              <Route index element={<DashboardPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="diary" element={<DiaryPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="habits" element={<HabitsPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="study" element={<StudyTrackerPage />} />
              <Route path="internship" element={<InternshipPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="goals" element={<GoalsPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              {/* Strictly block candidates from admin routes */}
              <Route path="admin/*" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Route>
      </Routes>
    </Suspense>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppProvider>
          <AppRoutes />
          <UpdateBanner />
        </AppProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
