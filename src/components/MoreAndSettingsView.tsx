import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  Download,
  FileText,
  HelpCircle,
  LogOut,
  RefreshCw,
  Settings as SettingsIcon,
  Shield,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { AppSection, UserRole, VisibilityScope } from '../types/crm';
import { ROLE_PERMISSIONS } from '../utils/crmLogic';
import { PWAInstallButton } from './PWAInstallButton';

export const MoreMenuView: React.FC<{ onNavigate: (s: AppSection) => void }> = ({ onNavigate }) => {
  const { notifications, logout } = useCrm();
  const unread = notifications.filter((n) => !n.read).length;

  const items: { id: AppSection; label: string; desc: string; icon: React.ReactNode; meta?: string }[] = [
    { id: 'followups', label: 'Follow-ups', desc: "Today's, overdue, and rescheduled calls", icon: <Clock className="h-5 w-5" /> },
    { id: 'activities', label: 'Activities', desc: 'Calls, WhatsApp, email, and meeting logs', icon: <Activity className="h-5 w-5" /> },
    { id: 'meetings', label: 'Meetings', desc: 'Schedule, calendar, and meeting minutes', icon: <Calendar className="h-5 w-5" /> },
    { id: 'opportunities', label: 'Sales Opportunities', desc: 'Revenue pipeline and deal stages', icon: <Briefcase className="h-5 w-5" /> },
    { id: 'documents', label: 'Documents', desc: 'Proposals, contracts, and client attachments', icon: <FileText className="h-5 w-5" /> },
    { id: 'reports', label: 'Reports', desc: 'Charts, CSV & Excel exports, printable views', icon: <BarChart3 className="h-5 w-5" /> },
    { id: 'employees', label: 'Employee Directory', desc: 'Company team & RBAC role permissions', icon: <Users className="h-5 w-5" /> },
    { id: 'notifications', label: 'Notifications', desc: 'Alerts, reminders, and push preferences', icon: <Bell className="h-5 w-5" />, meta: unread > 0 ? `${unread} unread` : undefined },
    { id: 'profile', label: 'User Profile', desc: 'Personal details and role visibility', icon: <User className="h-5 w-5" /> },
    { id: 'settings', label: 'Settings', desc: 'Company setup, master data, offline sync & backups', icon: <SettingsIcon className="h-5 w-5" /> },
    { id: 'help', label: 'Help & Support', desc: 'PWA install guide, offline workflow & documentation', icon: <HelpCircle className="h-5 w-5" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="text-blue-700 dark:text-blue-400 shrink-0">{item.icon}</div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.desc}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {item.meta && <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">{item.meta}</span>}
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </div>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void logout()}
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
      >
        <LogOut className="h-4 w-4" />
        Sign Out &amp; Clear Local Data
      </button>
    </div>
  );
};

export const EmployeesView: React.FC = () => {
  const { mode, currentUser, employees, updateEmployeeRole, switchDemoRole } = useCrm();
  const isAdmin = currentUser?.role === 'Super Admin' || currentUser?.role === 'Admin';
  const roles: UserRole[] = ['Super Admin', 'Admin', 'Manager', 'Employee', 'Viewer'];
  const scopes: VisibilityScope[] = ['Own Records', 'Assigned Records', 'Department Records', 'All Records'];

  return (
    <div className="space-y-5">
      {mode === 'demo' && currentUser && (
        <section className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Role-Based Access Control Preview</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">Switch active role in Demo Mode to verify permissions and record visibility.</p>
          </div>
          <select
            aria-label="Preview active role"
            value={currentUser.role}
            onChange={(e) => switchDemoRole(e.target.value as UserRole)}
            className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            {roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
              <th className="py-3 px-4 font-semibold">Employee</th>
              <th className="py-3 px-4 font-semibold">Department / Title</th>
              <th className="py-3 px-4 font-semibold">Role</th>
              <th className="py-3 px-4 font-semibold">Record Visibility</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {employees.map((emp) => (
              <tr key={emp.uid}>
                <td className="py-3 px-4">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">{emp.name}</div>
                  <div className="text-slate-500">{emp.email}</div>
                </td>
                <td className="py-3 px-4">
                  <div>{emp.department || '—'}</div>
                  <div className="text-slate-500">{emp.designation || '—'}</div>
                </td>
                <td className="py-3 px-4">
                  {isAdmin ? (
                    <select
                      aria-label={`Role for ${emp.name}`}
                      value={emp.role}
                      onChange={(e) => void updateEmployeeRole(emp.uid, e.target.value as UserRole, emp.visibilityScope)}
                      className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                    >
                      {roles.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  ) : (
                    <span className="font-medium">{emp.role}</span>
                  )}
                </td>
                <td className="py-3 px-4">
                  {isAdmin ? (
                    <select
                      aria-label={`Visibility for ${emp.name}`}
                      value={emp.visibilityScope}
                      onChange={(e) => void updateEmployeeRole(emp.uid, emp.role, e.target.value as VisibilityScope)}
                      className="min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                    >
                      {scopes.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
                    </select>
                  ) : (
                    <span>{emp.visibilityScope}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-display text-sm font-bold mb-3 flex items-center gap-2">
          <Shield className="h-4 w-4 text-blue-700 dark:text-blue-400" /> Role Permissions Matrix
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 px-2">Permissions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {roles.map((r) => (
                <tr key={r}>
                  <td className="py-2.5 pr-4 font-semibold whitespace-nowrap">{r}</td>
                  <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                    {ROLE_PERMISSIONS[r].join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export const ProfileView: React.FC = () => {
  const { currentUser, updateMyProfile, logout } = useCrm();
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [department, setDepartment] = useState(currentUser?.department || '');
  const [designation, setDesignation] = useState(currentUser?.designation || '');

  if (!currentUser) return null;

  return (
    <div className="max-w-xl space-y-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await updateMyProfile({ name: name.trim(), phone: phone.trim(), department: department.trim(), designation: designation.trim() });
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold">My Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentUser.email} · {currentUser.role} · {currentUser.visibilityScope}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium mb-1">Full Name</label>
            <input id="prof-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium mb-1">Phone</label>
            <input id="prof-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="prof-dept" className="block text-xs font-medium mb-1">Department</label>
            <input id="prof-dept" type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="prof-desig" className="block text-xs font-medium mb-1">Designation</label>
            <input id="prof-desig" type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <button type="button" onClick={() => void logout()} className="text-xs font-semibold text-rose-600 hover:underline">
            Sign Out
          </button>
          <button type="submit" className="min-h-[42px] rounded-lg bg-blue-700 hover:bg-blue-800 px-5 text-xs font-semibold text-white">
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateCompanySettings,
    theme,
    toggleTheme,
    simulateOffline,
    setSimulateOffline,
    effectiveOnline,
    syncQueue,
    offlineNotes,
    isSyncing,
    processSyncQueue,
    resolveConflictKeepLocal,
    resolveConflictDiscardLocal,
    addOfflineNote,
    auditLogs,
    leads,
    clients,
    tasks,
    followUps,
    pushToast,
  } = useCrm();

  const [tab, setTab] = useState<'company' | 'master' | 'offline' | 'audit'>('company');
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [currency, setCurrency] = useState(settings.currency);
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [timeFormat, setTimeFormat] = useState(settings.timeFormat);
  const [newSource, setNewSource] = useState('');
  const [offlineNoteText, setOfflineNoteText] = useState('');

  const exportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      company: settings.companyName,
      counts: { leads: leads.length, clients: clients.length, tasks: tasks.length, followUps: followUps.length },
      leads,
      clients,
      tasks,
      followUps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Downloaded JSON data backup.');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {(
          [
            ['company', 'Company & Theme'],
            ['master', 'Master Data'],
            ['offline', `Offline Sync (${syncQueue.length})`],
            ['audit', 'Audit & Backup'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
              tab === id ? 'bg-blue-700 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'company' && (
        <div className="space-y-5 max-w-2xl">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await updateCompanySettings({ companyName: companyName.trim() || 'Personal Business CRM', currency, dateFormat, timeFormat });
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <h2 className="font-display text-sm font-bold">Company &amp; Regional Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-cname" className="block text-xs font-medium mb-1">Company Name</label>
                <input id="set-cname" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="set-curr" className="block text-xs font-medium mb-1">Currency</label>
                <select id="set-curr" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="BDT">BDT (৳)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
              <div>
                <label htmlFor="set-df" className="block text-xs font-medium mb-1">Date Format</label>
                <select id="set-df" value={dateFormat} onChange={(e) => setDateFormat(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                </select>
              </div>
              <div>
                <label htmlFor="set-tf" className="block text-xs font-medium mb-1">Time Format</label>
                <select id="set-tf" value={timeFormat} onChange={(e) => setTimeFormat(e.target.value as '12h' | '24h')} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                  <option value="24h">24-hour (14:30)</option>
                  <option value="12h">12-hour (2:30 PM)</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={toggleTheme} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">
                Theme: {theme === 'dark' ? 'Dark Mode' : 'Light Mode'} (Switch)
              </button>
              <button type="submit" className="min-h-[42px] rounded-lg bg-blue-700 hover:bg-blue-800 px-5 text-xs font-semibold text-white">
                Save Configuration
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold">Install Mobile &amp; Desktop PWA</h3>
              <p className="text-xs text-slate-500 mt-0.5">Add Personal Business CRM to your home screen for standalone access.</p>
            </div>
            <PWAInstallButton />
          </div>
        </div>
      )}

      {tab === 'master' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-display text-sm font-bold">Master Data — Lead Sources</h2>
          <p className="text-xs text-slate-500">{settings.leadSources.join(' · ')}</p>
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="New lead source name"
              value={newSource}
              onChange={(e) => setNewSource(e.target.value)}
              placeholder="Add custom lead source (e.g. Trade Show)"
              className="flex-1 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                const v = newSource.trim();
                if (!v || settings.leadSources.includes(v)) return;
                await updateCompanySettings({ leadSources: [...settings.leadSources, v] });
                setNewSource('');
              }}
              className="min-h-[40px] rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white"
            >
              Add Source
            </button>
          </div>
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <p><strong>Departments:</strong> {settings.departments.join(' · ')}</p>
            <p><strong>Client Categories:</strong> {settings.clientCategories.join(' · ')}</p>
            <p><strong>Activity Types:</strong> {settings.activityTypes.join(' · ')}</p>
          </div>
        </div>
      )}

      {tab === 'offline' && (
        <div className="max-w-2xl space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold">IndexedDB Offline Queue &amp; Conflict Resolution</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Network status: <strong>{effectiveOnline ? 'Online' : 'Offline'}</strong> · {syncQueue.length} pending item(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSimulateOffline(!simulateOffline)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  {simulateOffline ? 'Reconnect Network' : 'Test Offline Mode'}
                </button>
                <button
                  type="button"
                  disabled={!effectiveOnline || isSyncing}
                  onClick={() => void processSyncQueue()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 disabled:opacity-50 px-3.5 text-xs font-semibold text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
              </div>
            </div>

            {/* Save Offline Note */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label htmlFor="offline-note" className="block text-xs font-medium">Save Offline Note (IndexedDB)</label>
              <div className="flex gap-2">
                <input
                  id="offline-note"
                  type="text"
                  value={offlineNoteText}
                  onChange={(e) => setOfflineNoteText(e.target.value)}
                  placeholder="Write a quick field note..."
                  className="flex-1 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!offlineNoteText.trim()) return;
                    const firstLead = leads[0];
                    await addOfflineNote({
                      relatedType: firstLead ? 'Lead' : 'General',
                      relatedId: firstLead?.id || '',
                      relatedName: firstLead?.leadName || 'General',
                      content: offlineNoteText.trim(),
                    });
                    setOfflineNoteText('');
                  }}
                  className="min-h-[40px] rounded-lg border border-blue-700 text-blue-700 dark:text-blue-400 px-3.5 text-xs font-semibold"
                >
                  Queue Note
                </button>
              </div>
            </div>

            {syncQueue.length > 0 && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
                {syncQueue.map((item) => (
                  <li key={item.id} className="py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">
                        {item.operation.toUpperCase()} {item.entityType} · Status: {item.status}
                      </p>
                      <p className="font-mono text-slate-400 text-[11px]">Key: {item.idempotencyKey}</p>
                      {item.conflictDetails && <p className="text-rose-600 mt-0.5">{item.conflictDetails}</p>}
                    </div>
                    {item.status === 'conflict' && (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void resolveConflictKeepLocal(item.id)} className="rounded-lg bg-blue-700 px-3 py-1.5 text-white font-medium">Keep Local</button>
                        <button type="button" onClick={() => void resolveConflictDiscardLocal(item.id)} className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium">Keep Server</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {offlineNotes.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold mb-2">Stored Offline Notes ({offlineNotes.length})</p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {offlineNotes.slice(0, 5).map((n) => (
                    <li key={n.id}>
                      {n.content} <span className="text-slate-400">({n.synced ? 'Synced' : 'Local Draft'})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-bold">Data Backup &amp; Export</h2>
              <p className="text-xs text-slate-500 mt-0.5">Download a structured JSON snapshot of your accessible CRM records.</p>
            </div>
            <button type="button" onClick={exportBackupJson} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white">
              <Download className="h-4 w-4" /> Export JSON Backup
            </button>
          </div>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="font-display text-sm font-bold pb-3 border-b border-slate-100 dark:border-slate-800">
              Immutable Audit Log ({auditLogs.length})
            </h2>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {auditLogs.map((log) => (
                <li key={log.id} className="py-3 flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {log.action} · {log.entityType} ({log.entityId})
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">{log.summary}</p>
                  </div>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {log.actorName} · {log.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};

export const HelpView: React.FC = () => (
  <div className="max-w-2xl space-y-4">
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
      <h2 className="font-display text-base font-bold">Installing on Android &amp; iOS</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        On Android Chrome or Edge, tap the Install App button in the header or choose Add to Home Screen from the browser menu. On iOS Safari, tap the Share icon and select Add to Home Screen.
      </p>
    </section>
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
      <h2 className="font-display text-base font-bold">Offline Sync &amp; Data Safety</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Only minimal Lead and Client summaries are cached in IndexedDB for 24 hours. Draft tasks, follow-ups, and offline notes are queued with unique idempotency keys and synchronized automatically when your device reconnects. Signing out clears all local IndexedDB records immediately.
      </p>
    </section>
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
      <h2 className="font-display text-base font-bold">Lead-to-Client Conversion</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        Open any active Lead and tap Convert to Client. The conversion executes atomically—creating the Client record, primary Contact, conversion Activity, and Audit Log entry while preserving all prior lead history.
      </p>
    </section>
  </div>
);
