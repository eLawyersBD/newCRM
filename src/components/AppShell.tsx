import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  HelpCircle,
  Home,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { AppSection, QuickAddType } from '../types/crm';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onOpenQuickAdd: (type?: QuickAddType) => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  leads: 'Leads',
  clients: 'Clients',
  tasks: 'Tasks',
  more: 'More',
  followups: 'Follow-ups',
  activities: 'Activities',
  meetings: 'Meetings',
  opportunities: 'Sales Opportunities',
  documents: 'Documents',
  reports: 'Reports',
  employees: 'Employee Directory',
  notifications: 'Notifications',
  profile: 'User Profile',
  settings: 'Settings',
  help: 'Help & Support',
};

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onNavigate,
  onOpenQuickAdd,
  children,
}) => {
  const {
    mode,
    currentUser,
    effectiveOnline,
    syncQueue,
    isSyncing,
    processSyncQueue,
    theme,
    toggleTheme,
    notifications,
    logout,
    signInWithGoogle,
    toasts,
    dismissToast,
    hasPermission,
    settings,
  } = useCrm();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const pendingSyncCount = syncQueue.filter((i) => i.status === 'pending' || i.status === 'conflict').length;

  const primaryDesktopNav: { id: AppSection; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Home', icon: <Home className="h-4 w-4" /> },
    { id: 'leads', label: 'Leads', icon: <Users className="h-4 w-4" /> },
    { id: 'clients', label: 'Clients', icon: <Building2 className="h-4 w-4" /> },
    { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'followups', label: 'Follow-ups', icon: <Clock className="h-4 w-4" /> },
    { id: 'activities', label: 'Activities', icon: <Activity className="h-4 w-4" /> },
    { id: 'meetings', label: 'Meetings', icon: <Calendar className="h-4 w-4" /> },
    { id: 'opportunities', label: 'Opportunities', icon: <Briefcase className="h-4 w-4" /> },
    { id: 'documents', label: 'Documents', icon: <FileText className="h-4 w-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  const workspaceDesktopNav: { id: AppSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'employees', label: 'Employees', icon: <Users className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" />, badge: unreadCount },
    { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
    { id: 'help', label: 'Help & Support', icon: <HelpCircle className="h-4 w-4" /> },
  ];

  const mobileTabs: { id: AppSection; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Home', icon: <Home className="h-5 w-5" /> },
    { id: 'leads', label: 'Leads', icon: <Users className="h-5 w-5" /> },
    { id: 'clients', label: 'Clients', icon: <Building2 className="h-5 w-5" /> },
    { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="h-5 w-5" /> },
    { id: 'more', label: 'More', icon: <LayoutGrid className="h-5 w-5" /> },
  ];

  const isMoreSubSection = !['dashboard', 'leads', 'clients', 'tasks'].includes(activeSection);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <img src="/icon.svg" alt={settings.companyName} className="h-7 w-7 rounded-md shrink-0" />
          <span className="font-display text-sm font-bold tracking-tight truncate">
            {settings.companyName}
          </span>
        </div>

        <nav aria-label="Main Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-0.5">
            {primaryDesktopNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-0.5">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
              Company
            </p>
            {workspaceDesktopNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-xs tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          {currentUser && (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {currentUser.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                title="Sign out"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header Bar (52px on mobile, 56px on desktop — clean 3-zone contract) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          {/* Zone 1: Title / Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="" className="h-6 w-6 rounded-md lg:hidden shrink-0" />
            <h1 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          {/* Zone 2 & 3: Utility & Primary Quick Add CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />

            {pendingSyncCount > 0 && (
              <button
                type="button"
                onClick={() => (effectiveOnline ? void processSyncQueue() : onNavigate('settings'))}
                aria-label={`${pendingSyncCount} pending offline sync items`}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 text-xs font-medium text-amber-800 dark:text-amber-200 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span className="tabular-nums">{pendingSyncCount} queued</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-bold text-blue-700 dark:text-blue-400">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {hasPermission('create') && (
              <button
                type="button"
                onClick={() => onOpenQuickAdd()}
                aria-label="Quick Add record"
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Quick Add</span>
              </button>
            )}
          </div>
        </header>

        {/* Contextual Non-Sticky Status Bars (scrolls naturally with content, preserving <15% sticky budget) */}
        {!effectiveOnline && (
          <div className="bg-amber-600 text-white px-4 py-2 text-xs font-medium flex items-center justify-between gap-2 no-print">
            <span className="flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              Offline Mode — Viewing cached records. New tasks, follow-ups, and notes are queued in IndexedDB.
            </span>
          </div>
        )}

        {mode === 'demo' && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/60 px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 no-print">
            <span>
              Interactive Demo Workspace ({currentUser?.role}) — Sign in with Google to persist records in Cloud Firestore.
            </span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 py-5 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (64px height, 5 Primary Sections) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileTabs.map((tab) => {
            const active =
              tab.id === 'more' ? isMoreSubSection : activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span className="text-[11px] font-medium leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none no-print"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
                t.type === 'error'
                  ? 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-200'
                  : t.type === 'warning'
                    ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-100'
                    : t.type === 'success'
                      ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
