import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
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
import {
  buildCsvContent,
  computeEmployeePerformance,
  computeLeadSourceBreakdown,
  formatCurrency,
  getTodayIsoDate,
  isFollowUpOverdue,
} from '../utils/crmLogic';

type ReportType =
  | 'lead'
  | 'lead-source'
  | 'lead-conversion'
  | 'client'
  | 'followup'
  | 'overdue-followup'
  | 'task'
  | 'task-completion'
  | 'activity'
  | 'meeting'
  | 'employee-performance';

const REPORT_LIST: { id: ReportType; label: string }[] = [
  { id: 'lead', label: 'Lead Report' },
  { id: 'lead-source', label: 'Lead Source Report' },
  { id: 'lead-conversion', label: 'Lead Conversion Report' },
  { id: 'client', label: 'Client Report' },
  { id: 'followup', label: 'Follow-up Report' },
  { id: 'overdue-followup', label: 'Overdue Follow-up Report' },
  { id: 'task', label: 'Task Report' },
  { id: 'task-completion', label: 'Task Completion Report' },
  { id: 'activity', label: 'Activity Report' },
  { id: 'meeting', label: 'Meeting Report' },
  { id: 'employee-performance', label: 'Employee Performance Report' },
];

export const ReportsView: React.FC = () => {
  const {
    leads,
    clients,
    followUps,
    tasks,
    activities,
    meetings,
    opportunities,
    employees,
    settings,
    hasPermission,
    pushToast,
  } = useCrm();

  const [reportType, setReportType] = useState<ReportType>('lead');
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const today = getTodayIsoDate();

  const matchesFilters = (assignedUid: string, isoDate: string) => {
    if (employeeFilter !== 'All' && assignedUid !== employeeFilter) return false;
    const d = (isoDate || '').slice(0, 10);
    if (dateFrom && d && d < dateFrom) return false;
    if (dateTo && d && d > dateTo) return false;
    return true;
  };

  const reportData = useMemo(() => {
    const fLeads = leads.filter((l) => matchesFilters(l.assignedToUid, l.createdAt));
    const fClients = clients.filter((c) => matchesFilters(c.assignedToUid, c.registrationDate || c.createdAt));
    const fFollowUps = followUps.filter((f) => matchesFilters(f.assignedToUid, f.followUpDate));
    const fTasks = tasks.filter((t) => matchesFilters(t.assignedToUid, t.dueDate));
    const fActivities = activities.filter((a) => matchesFilters(a.assignedToUid, a.activityDate));
    const fMeetings = meetings.filter((m) => matchesFilters(m.assignedToUid, m.meetingDate));

    if (reportType === 'lead' || reportType === 'lead-conversion') {
      const rows = reportType === 'lead-conversion' ? fLeads.filter((l) => l.status === 'Converted') : fLeads;
      return {
        headers: ['Lead ID', 'Lead Name', 'Company', 'Source', 'Status', 'Priority', 'Owner', 'Est. Value'],
        rows: rows.map((l) => [l.code, l.leadName, l.companyName, l.leadSource, l.status, l.priority, l.assignedToName, l.estimatedValue]),
        chart: computeLeadSourceBreakdown(fLeads).map((s) => ({ name: s.source, total: s.count, secondary: s.converted })),
        summary: [
          { label: 'Records in Scope', value: String(rows.length) },
          { label: 'Converted Leads', value: String(fLeads.filter((l) => l.status === 'Converted').length) },
          { label: 'Conversion Rate', value: `${fLeads.length ? Math.round((fLeads.filter((l) => l.status === 'Converted').length / fLeads.length) * 100) : 0}%` },
          { label: 'Pipeline Value', value: formatCurrency(rows.reduce((s, l) => s + l.estimatedValue, 0), settings.currency) },
        ],
      };
    }

    if (reportType === 'lead-source') {
      const breakdown = computeLeadSourceBreakdown(fLeads);
      return {
        headers: ['Lead Source', 'Total Leads', 'Converted', 'Conversion %'],
        rows: breakdown.map((b) => [b.source, b.count, b.converted, `${b.count ? Math.round((b.converted / b.count) * 100) : 0}%`]),
        chart: breakdown.map((b) => ({ name: b.source, total: b.count, secondary: b.converted })),
        summary: [
          { label: 'Active Sources', value: String(breakdown.length) },
          { label: 'Top Source', value: breakdown[0]?.source || '—' },
          { label: 'Total Leads', value: String(fLeads.length) },
          { label: 'Converted', value: String(fLeads.filter((l) => l.status === 'Converted').length) },
        ],
      };
    }

    if (reportType === 'client') {
      const byType = new Map<string, number>();
      fClients.forEach((c) => byType.set(c.clientType, (byType.get(c.clientType) || 0) + 1));
      return {
        headers: ['Client ID', 'Client Name', 'Type', 'Status', 'City', 'RM', 'Registered'],
        rows: fClients.map((c) => [c.code, c.clientName, c.clientType, c.status, c.city, c.assignedToName, c.registrationDate]),
        chart: Array.from(byType.entries()).map(([name, total]) => ({ name, total, secondary: 0 })),
        summary: [
          { label: 'Total Clients', value: String(fClients.length) },
          { label: 'Active Clients', value: String(fClients.filter((c) => c.status === 'Active').length) },
          { label: 'Corporate', value: String(fClients.filter((c) => c.clientType === 'Corporate').length) },
          { label: 'Converted from Leads', value: String(fClients.filter((c) => Boolean(c.sourceLeadId)).length) },
        ],
      };
    }

    if (reportType === 'followup' || reportType === 'overdue-followup') {
      const rows = reportType === 'overdue-followup' ? fFollowUps.filter((f) => isFollowUpOverdue(f, today)) : fFollowUps;
      return {
        headers: ['ID', 'Related', 'Type', 'Date', 'Time', 'Status', 'Assigned'],
        rows: rows.map((f) => [f.code, f.relatedName, f.followUpType, f.followUpDate, f.followUpTime, f.status, f.assignedToName]),
        chart: [
          { name: 'Pending', total: fFollowUps.filter((f) => f.status === 'Pending').length, secondary: 0 },
          { name: 'Overdue', total: fFollowUps.filter((f) => isFollowUpOverdue(f, today)).length, secondary: 0 },
          { name: 'Completed', total: fFollowUps.filter((f) => f.status === 'Completed').length, secondary: 0 },
          { name: 'Rescheduled', total: fFollowUps.filter((f) => f.status === 'Rescheduled').length, secondary: 0 },
        ],
        summary: [
          { label: 'Total Follow-ups', value: String(rows.length) },
          { label: 'Overdue', value: String(fFollowUps.filter((f) => isFollowUpOverdue(f, today)).length) },
          { label: 'Completed', value: String(fFollowUps.filter((f) => f.status === 'Completed').length) },
          { label: 'Completion Rate', value: `${fFollowUps.length ? Math.round((fFollowUps.filter((f) => f.status === 'Completed').length / fFollowUps.length) * 100) : 0}%` },
        ],
      };
    }

    if (reportType === 'task' || reportType === 'task-completion') {
      const rows = reportType === 'task-completion' ? fTasks.filter((t) => t.status === 'Completed') : fTasks;
      return {
        headers: ['Task ID', 'Title', 'Related', 'Assignee', 'Due Date', 'Priority', 'Status'],
        rows: rows.map((t) => [t.code, t.title, t.relatedName, t.assignedToName, t.dueDate, t.priority, t.status]),
        chart: [
          { name: 'To Do', total: fTasks.filter((t) => t.status === 'To Do').length, secondary: 0 },
          { name: 'In Progress', total: fTasks.filter((t) => t.status === 'In Progress').length, secondary: 0 },
          { name: 'Pending', total: fTasks.filter((t) => t.status === 'Pending').length, secondary: 0 },
          { name: 'Completed', total: fTasks.filter((t) => t.status === 'Completed').length, secondary: 0 },
        ],
        summary: [
          { label: 'Tasks in Report', value: String(rows.length) },
          { label: 'Completed', value: String(fTasks.filter((t) => t.status === 'Completed').length) },
          { label: 'Completion Rate', value: `${fTasks.length ? Math.round((fTasks.filter((t) => t.status === 'Completed').length / fTasks.length) * 100) : 0}%` },
          { label: 'Overdue', value: String(fTasks.filter((t) => t.dueDate < today && t.status !== 'Completed').length) },
        ],
      };
    }

    if (reportType === 'activity') {
      const byType = new Map<string, number>();
      fActivities.forEach((a) => byType.set(a.activityType, (byType.get(a.activityType) || 0) + 1));
      return {
        headers: ['ID', 'Type', 'Related', 'Date', 'Time', 'Logged By', 'Outcome'],
        rows: fActivities.map((a) => [a.code, a.activityType, a.relatedName, a.activityDate, a.activityTime, a.createdByName, a.outcome]),
        chart: Array.from(byType.entries()).map(([name, total]) => ({ name, total, secondary: 0 })),
        summary: [
          { label: 'Total Activities', value: String(fActivities.length) },
          { label: 'Calls & WhatsApp', value: String(fActivities.filter((a) => /Call|WhatsApp/i.test(a.activityType)).length) },
          { label: 'Meetings & Visits', value: String(fActivities.filter((a) => /Meeting|Visit/i.test(a.activityType)).length) },
          { label: 'Emails', value: String(fActivities.filter((a) => /Email/i.test(a.activityType)).length) },
        ],
      };
    }

    if (reportType === 'meeting') {
      return {
        headers: ['ID', 'Title', 'Related', 'Type', 'Date', 'Time', 'Status'],
        rows: fMeetings.map((m) => [m.code, m.title, m.relatedName, m.meetingType, m.meetingDate, `${m.startTime}-${m.endTime}`, m.status]),
        chart: [
          { name: 'Upcoming', total: fMeetings.filter((m) => m.status === 'Upcoming').length, secondary: 0 },
          { name: 'Completed', total: fMeetings.filter((m) => m.status === 'Completed').length, secondary: 0 },
          { name: 'Cancelled', total: fMeetings.filter((m) => m.status === 'Cancelled').length, secondary: 0 },
        ],
        summary: [
          { label: 'Total Meetings', value: String(fMeetings.length) },
          { label: 'Upcoming', value: String(fMeetings.filter((m) => m.status === 'Upcoming').length) },
          { label: 'Completed', value: String(fMeetings.filter((m) => m.status === 'Completed').length) },
          { label: 'Cancelled', value: String(fMeetings.filter((m) => m.status === 'Cancelled').length) },
        ],
      };
    }

    const perf = computeEmployeePerformance({
      employees,
      leads: fLeads,
      clients: fClients,
      tasks: fTasks,
      followUps: fFollowUps,
      activities: fActivities,
      opportunities,
    });
    return {
      headers: ['Employee', 'Role', 'Leads', 'Converted', 'Clients', 'Tasks Done', 'Activities', 'Closed Won'],
      rows: perf.map((p) => [p.name, p.role, p.leadsCount, p.convertedCount, p.clientsCount, p.tasksCompleted, p.activitiesLogged, p.closedWonValue]),
      chart: perf.map((p) => ({ name: p.name.split(' ')[0], total: p.leadsCount, secondary: p.convertedCount })),
      summary: [
        { label: 'Active Employees', value: String(perf.length) },
        { label: 'Total Leads', value: String(fLeads.length) },
        { label: 'Total Tasks Done', value: String(perf.reduce((s, p) => s + p.tasksCompleted, 0)) },
        { label: 'Closed Won', value: formatCurrency(perf.reduce((s, p) => s + p.closedWonValue, 0), settings.currency) },
      ],
    };
  }, [reportType, leads, clients, followUps, tasks, activities, meetings, opportunities, employees, employeeFilter, dateFrom, dateTo, today, settings.currency]);

  const exportFile = (excelCompatible: boolean) => {
    if (!hasPermission('export')) {
      pushToast('error', 'Your role does not allow exporting reports.');
      return;
    }
    const csv = buildCsvContent(reportData.headers, reportData.rows);
    const bom = excelCompatible ? '\uFEFF' : '';
    const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm-${reportType}-report-${today}.${excelCompatible ? 'excel.csv' : 'csv'}`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', `Exported ${excelCompatible ? 'Excel-compatible' : 'CSV'} report.`);
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 flex-1">
          <select
            aria-label="Select report type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium"
          >
            {REPORT_LIST.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
          <select
            aria-label="Filter report by employee"
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
          >
            <option value="All">All Employees</option>
            {employees.map((e) => <option key={e.uid} value={e.uid}>{e.name}</option>)}
          </select>
          <input aria-label="Start date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs" />
          <input aria-label="End date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs" />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasPermission('export') && (
            <>
              <button type="button" onClick={() => exportFile(false)} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium whitespace-nowrap">
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button type="button" onClick={() => exportFile(true)} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium whitespace-nowrap">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel Export
              </button>
            </>
          )}
          {hasPermission('print') && (
            <button type="button" onClick={() => window.print()} className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3.5 text-xs font-semibold text-white whitespace-nowrap">
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {reportData.summary.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      {reportData.chart.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-sm font-bold">
              {REPORT_LIST.find((r) => r.id === reportType)?.label} Breakdown
            </h2>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-700 inline-block" aria-hidden="true" />
                Total
              </span>
              {reportData.chart.some((d) => d.secondary > 0) && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-green-600 inline-block" aria-hidden="true" />
                  Converted
                </span>
              )}
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData.chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" name="Count" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                {reportData.chart.some((d) => d.secondary > 0) && (
                  <Bar dataKey="secondary" name="Converted" fill="#16a34a" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
              {reportData.headers.map((h) => {
                const isNumericHeader = /Value|Won|Leads|Converted|Clients|Tasks|Activities|%/i.test(h) && !/ID|Name|Source/i.test(h);
                return (
                  <th
                    key={h}
                    className={`py-3 px-4 font-semibold whitespace-nowrap ${isNumericHeader ? 'text-right' : ''}`}
                  >
                    {h}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {reportData.rows.length === 0 ? (
              <tr>
                <td colSpan={reportData.headers.length} className="py-8 text-center text-slate-500">
                  No records found for this filter criteria.
                </td>
              </tr>
            ) : (
              reportData.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  {row.map((cell, ci) => {
                    const header = reportData.headers[ci] || '';
                    const isCurrency = /Est\. Value|Closed Won/i.test(header);
                    const isCode = /ID$/i.test(header);
                    const isNumeric = isCurrency || (typeof cell === 'number') || /%$/i.test(header);
                    const displayValue = isCurrency && typeof cell === 'number'
                      ? formatCurrency(cell, settings.currency)
                      : String(cell ?? '—');
                    return (
                      <td
                        key={ci}
                        className={`py-3 px-4 tabular-nums whitespace-nowrap ${
                          isCode || isCurrency ? 'font-mono' : ''
                        } ${isNumeric ? 'text-right font-medium' : ''}`}
                      >
                        {displayValue}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};
