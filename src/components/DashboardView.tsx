import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  Plus,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCrm } from '../context/CrmContext';
import type { AppSection, QuickAddType } from '../types/crm';
import {
  buildTelHref,
  computeDashboardMetrics,
  computeEmployeePerformance,
  computeLeadSourceBreakdown,
  formatCurrency,
  getTodayIsoDate,
  isFollowUpOverdue,
} from '../utils/crmLogic';

interface DashboardViewProps {
  onNavigate: (section: AppSection) => void;
  onOpenQuickAdd: (type: QuickAddType) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onOpenQuickAdd }) => {
  const {
    mode,
    leads,
    clients,
    tasks,
    followUps,
    activities,
    meetings,
    opportunities,
    employees,
    settings,
    updateFollowUp,
    updateTask,
    hasPermission,
    seedCloudSampleData,
  } = useCrm();

  const today = getTodayIsoDate();

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        leads,
        clients,
        tasks,
        followUps,
        meetings,
        opportunities,
        todayIso: today,
      }),
    [leads, clients, tasks, followUps, meetings, opportunities, today]
  );

  const sourceData = useMemo(() => computeLeadSourceBreakdown(leads), [leads]);

  const employeeSummary = useMemo(
    () =>
      computeEmployeePerformance({
        employees,
        leads,
        clients,
        tasks,
        followUps,
        activities,
        opportunities,
      }),
    [employees, leads, clients, tasks, followUps, activities, opportunities]
  );

  const todaysAndOverdueFollowUps = useMemo(
    () =>
      followUps
        .filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled' && (f.followUpDate <= today || f.status === 'Overdue'))
        .sort((a, b) => `${a.followUpDate} ${a.followUpTime}`.localeCompare(`${b.followUpDate} ${b.followUpTime}`))
        .slice(0, 6),
    [followUps, today]
  );

  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 6),
    [tasks]
  );

  const upcomingMeetingsList = useMemo(
    () =>
      meetings
        .filter((m) => m.status === 'Upcoming')
        .sort((a, b) => `${a.meetingDate} ${a.startTime}`.localeCompare(`${b.meetingDate} ${b.startTime}`))
        .slice(0, 4),
    [meetings]
  );

  const kpiCards = [
    { label: 'Total Leads', value: String(metrics.totalLeads), sub: `${metrics.newLeads} new`, nav: 'leads' as AppSection },
    { label: 'Active Leads', value: String(metrics.activeLeads), sub: `${metrics.convertedLeads} converted (${metrics.conversionRate}%)`, nav: 'leads' as AppSection },
    { label: 'Total Clients', value: String(metrics.totalClients), sub: `${metrics.activeClients} active`, nav: 'clients' as AppSection },
    { label: "Today's Tasks", value: String(metrics.todaysTasks), sub: `${metrics.pendingTasks} pending`, nav: 'tasks' as AppSection },
    { label: "Today's Follow-ups", value: String(metrics.todaysFollowUps), sub: `${metrics.overdueFollowUps} overdue`, alert: metrics.overdueFollowUps > 0, nav: 'followups' as AppSection },
    { label: 'Upcoming Meetings', value: String(metrics.upcomingMeetings), sub: 'Scheduled', nav: 'meetings' as AppSection },
    { label: 'Monthly Sales', value: formatCurrency(metrics.monthlySalesTotal, settings.currency), sub: `Pipeline ${formatCurrency(metrics.openPipelineTotal, settings.currency)}`, nav: 'opportunities' as AppSection },
    { label: 'Conversion Rate', value: `${metrics.conversionRate}%`, sub: `${metrics.convertedLeads} of ${metrics.totalLeads} leads`, nav: 'reports' as AppSection },
  ];

  const isEmptyWorkspace = mode === 'firebase' && leads.length === 0 && clients.length === 0 && tasks.length === 0;

  return (
    <div className="space-y-6">
      {/* First-run empty cloud onboarding prompt */}
      {isEmptyWorkspace && (
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Your Cloud CRM Database is Ready
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Start by adding your first lead or client, or load starter sample records to explore reports and workflows.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void seedCloudSampleData()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Records
            </button>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('lead')}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              Add First Lead
            </button>
          </div>
        </div>
      )}

      {/* Quick Actions Strip */}
      {hasPermission('create') && (
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { type: 'lead', label: 'Add Lead' },
              { type: 'client', label: 'Add Client' },
              { type: 'followup', label: 'Schedule Follow-up' },
              { type: 'task', label: 'Create Task' },
              { type: 'activity', label: 'Log Activity' },
              { type: 'meeting', label: 'Book Meeting' },
            ] as { type: QuickAddType; label: string }[]
          ).map((action) => (
            <button
              key={action.type}
              type="button"
              onClick={() => onOpenQuickAdd(action.type)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-600 dark:hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{action.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* 8-Card Real-Time KPI Summary Grid (Covers all 12 requested summary metrics) */}
      <section aria-label="Key Performance Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.nav)}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-500 dark:hover:border-blue-500 transition-colors group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {card.value}
            </div>
            <p
              className={`mt-1 text-xs tabular-nums ${
                card.alert
                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {card.sub}
            </p>
          </button>
        ))}
      </section>

      {/* Primary Two-Column Operational Section: Follow-ups & Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Today's & Overdue Follow-ups */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Today&apos;s &amp; Overdue Follow-ups
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {metrics.todaysFollowUps} due today · {metrics.overdueFollowUps} overdue
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('followups')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {todaysAndOverdueFollowUps.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              All scheduled follow-ups are up to date.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todaysAndOverdueFollowUps.map((fu) => {
                const overdue = isFollowUpOverdue(fu, today);
                const leadMatch = leads.find((l) => l.id === fu.relatedId);
                const clientMatch = clients.find((c) => c.id === fu.relatedId);
                const telHref = buildTelHref(leadMatch?.phone || clientMatch?.phone || '');

                return (
                  <li key={fu.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {fu.relatedName || fu.followUpType}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                        <span className="font-mono">{fu.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{fu.followUpType}</span>
                        <span aria-hidden="true">·</span>
                        <span className={overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                          {overdue ? `Overdue (${fu.followUpDate})` : `Today ${fu.followUpTime}`}
                        </span>
                      </p>
                      {fu.nextAction && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                          Next: {fu.nextAction}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {telHref && (
                        <a
                          href={telHref}
                          aria-label={`Call ${fu.relatedName}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {hasPermission('edit') && (
                        <button
                          type="button"
                          onClick={() => void updateFollowUp(fu.id, { status: 'Completed' })}
                          aria-label={`Mark follow-up ${fu.code} completed`}
                          className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800 px-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Done</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Upcoming Tasks */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Upcoming &amp; Pending Tasks
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {metrics.pendingTasks} active · {metrics.overdueTasks} overdue
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending tasks remaining.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingTasks.map((task) => {
                const overdue = task.dueDate < today;
                return (
                  <li key={task.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                        <span className="font-mono">{task.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.relatedName || task.relatedType}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            overdue
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : task.priority === 'Urgent' || task.priority === 'High'
                                ? 'font-medium text-amber-700 dark:text-amber-400'
                                : ''
                          }
                        >
                          Due {task.dueDate} ({task.priority})
                        </span>
                      </p>
                    </div>
                    {hasPermission('edit') && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateTask(task.id, {
                            status: 'Completed',
                            completionDate: today,
                            completionNotes: 'Completed from dashboard',
                          })
                        }
                        aria-label={`Complete task ${task.title}`}
                        className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400 whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Complete</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Lead Conversion Chart + Upcoming Meetings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-2 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Lead Source &amp; Conversion Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calculated live from database lead records
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <div className="hidden sm:flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-700 inline-block" aria-hidden="true" />
                  Total
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-green-600 inline-block" aria-hidden="true" />
                  Converted
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Full reports
              </button>
            </div>
          </div>
          {sourceData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">
              Add leads to view source performance chart.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                  <XAxis dataKey="source" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Total Leads" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="converted" name="Converted" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Upcoming Meetings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('meetings')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Calendar
            </button>
          </div>
          {upcomingMeetingsList.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No upcoming meetings scheduled.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingMeetingsList.map((m) => (
                <li key={m.id} className="py-3.5 space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {m.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span>{m.meetingDate}</span>
                    <span aria-hidden="true">·</span>
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>{m.startTime}–{m.endTime}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {m.relatedName} · {m.meetingType}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Leads, Recent Clients & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent Leads</h2>
            <button type="button" onClick={() => onNavigate('leads')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
              All
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {leads.slice(0, 4).map((l) => (
              <li key={l.id} className="py-3">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{l.leadName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  <span className="font-mono">{l.code}</span> · {l.status} · {l.leadSource}
                </p>
              </li>
            ))}
            {leads.length === 0 && <li className="py-6 text-xs text-slate-500 text-center">No leads yet.</li>}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent Clients</h2>
            <button type="button" onClick={() => onNavigate('clients')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
              All
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {clients.slice(0, 4).map((c) => (
              <li key={c.id} className="py-3">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{c.clientName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  <span className="font-mono">{c.code}</span> · {c.clientType} · {c.status}
                </p>
              </li>
            ))}
            {clients.length === 0 && <li className="py-6 text-xs text-slate-500 text-center">No clients yet.</li>}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent Activities</h2>
            <button type="button" onClick={() => onNavigate('activities')} className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline">
              All
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {activities.slice(0, 4).map((a) => (
              <li key={a.id} className="py-3">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{a.activityType} — {a.relatedName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{a.description}</p>
              </li>
            ))}
            {activities.length === 0 && <li className="py-6 text-xs text-slate-500 text-center">No activities logged yet.</li>}
          </ul>
        </section>
      </div>

      {/* Employee Work Summary Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Employee Work Summary
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('employees')}
            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
          >
            Team Directory
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5 font-medium">Employee</th>
                <th className="py-3 px-4 font-medium text-right">Leads</th>
                <th className="py-3 px-4 font-medium text-right">Converted</th>
                <th className="py-3 px-4 font-medium text-right">Clients</th>
                <th className="py-3 px-4 font-medium text-right">Tasks Done</th>
                <th className="py-3 px-5 font-medium text-right">Closed Won</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {employeeSummary.map((emp) => (
                <tr key={emp.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{emp.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{emp.role}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{emp.leadsCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{emp.convertedCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{emp.clientsCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{emp.tasksCompleted}</td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(emp.closedWonValue, settings.currency)}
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
