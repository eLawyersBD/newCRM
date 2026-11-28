import React, { useState } from 'react';
import { CrmProvider, useCrm } from './context/CrmContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { QuickAddSheet } from './components/QuickAddSheet';
import { DashboardView } from './components/DashboardView';
import { LeadsView } from './components/LeadsView';
import { ClientsView } from './components/ClientsView';
import { TasksView } from './components/TasksView';
import { FollowUpsView } from './components/FollowUpsView';
import { ActivitiesView } from './components/ActivitiesView';
import { MeetingsView } from './components/MeetingsView';
import { DocumentsView, OpportunitiesView } from './components/OpportunitiesDocsView';
import { ReportsView } from './components/ReportsView';
import { NotificationsView } from './components/NotificationsView';
import {
  EmployeesView,
  HelpView,
  MoreMenuView,
  ProfileView,
  SettingsView,
} from './components/MoreAndSettingsView';
import type { AppSection, QuickAddType } from './types/crm';

const CrmAppContent: React.FC = () => {
  const { mode } = useCrm();
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddInitialType, setQuickAddInitialType] = useState<QuickAddType | null>(null);

  const openQuickAdd = (type?: QuickAddType) => {
    setQuickAddInitialType(type ?? null);
    setQuickAddOpen(true);
  };

  if (mode === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 mx-auto rounded-full border-2 border-blue-700 border-t-transparent animate-spin" />
          <p className="text-xs font-medium">Loading Personal Business CRM...</p>
        </div>
      </div>
    );
  }

  if (mode === 'unauthenticated') {
    return <AuthScreen />;
  }

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={setActiveSection}
      onOpenQuickAdd={openQuickAdd}
    >
      {activeSection === 'dashboard' && (
        <DashboardView onNavigate={setActiveSection} onOpenQuickAdd={openQuickAdd} />
      )}
      {activeSection === 'leads' && (
        <LeadsView onNavigateClients={() => setActiveSection('clients')} />
      )}
      {activeSection === 'clients' && <ClientsView />}
      {activeSection === 'tasks' && <TasksView onOpenQuickAdd={openQuickAdd} />}
      {activeSection === 'more' && <MoreMenuView onNavigate={setActiveSection} />}
      {activeSection === 'followups' && <FollowUpsView onOpenQuickAdd={openQuickAdd} />}
      {activeSection === 'activities' && <ActivitiesView onOpenQuickAdd={openQuickAdd} />}
      {activeSection === 'meetings' && <MeetingsView onOpenQuickAdd={openQuickAdd} />}
      {activeSection === 'opportunities' && <OpportunitiesView />}
      {activeSection === 'documents' && <DocumentsView />}
      {activeSection === 'reports' && <ReportsView />}
      {activeSection === 'employees' && <EmployeesView />}
      {activeSection === 'notifications' && <NotificationsView />}
      {activeSection === 'profile' && <ProfileView />}
      {activeSection === 'settings' && <SettingsView />}
      {activeSection === 'help' && <HelpView />}

      <QuickAddSheet
        open={quickAddOpen}
        initialType={quickAddInitialType}
        onClose={() => setQuickAddOpen(false)}
      />
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <CrmProvider>
        <CrmAppContent />
      </CrmProvider>
    </ErrorBoundary>
  );
}
