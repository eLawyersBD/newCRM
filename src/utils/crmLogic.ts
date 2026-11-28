import type {
  Activity,
  Client,
  FollowUp,
  Lead,
  Meeting,
  OfflineSyncItem,
  Opportunity,
  PermissionAction,
  Task,
  UserProfile,
  UserRole,
} from '../types/crm';

export const ROLE_PERMISSIONS: Record<UserRole, PermissionAction[]> = {
  'Super Admin': ['view', 'create', 'edit', 'delete', 'assign', 'approve', 'export', 'print'],
  Admin: ['view', 'create', 'edit', 'delete', 'assign', 'approve', 'export', 'print'],
  Manager: ['view', 'create', 'edit', 'assign', 'approve', 'export', 'print'],
  Employee: ['view', 'create', 'edit', 'print'],
  Viewer: ['view', 'print'],
};

export function canPerform(role: UserRole, action: PermissionAction): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}

export function formatBusinessCode(prefix: string, sequence: number): string {
  const safeNum = Math.max(1, Math.floor(sequence));
  return `${prefix.toUpperCase()}-${String(safeNum).padStart(6, '0')}`;
}

export function nextBusinessCode(prefix: string, existingCodes: string[]): string {
  const upperPrefix = `${prefix.toUpperCase()}-`;
  let maxNum = 0;
  for (const code of existingCodes) {
    if (code.startsWith(upperPrefix)) {
      const parsed = Number.parseInt(code.slice(upperPrefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return formatBusinessCode(prefix, maxNum + 1);
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function findDuplicateLead(
  leads: Lead[],
  candidate: { email?: string; phone?: string; companyName?: string },
  excludeLeadId?: string
): Lead | null {
  const targetEmail = (candidate.email || '').trim().toLowerCase();
  const targetPhone = normalizePhone(candidate.phone || '');

  for (const lead of leads) {
    if (lead.isDeleted) continue;
    if (excludeLeadId && lead.id === excludeLeadId) continue;

    if (targetEmail && lead.email.trim().toLowerCase() === targetEmail) {
      return lead;
    }
    if (targetPhone.length >= 7 && normalizePhone(lead.phone) === targetPhone) {
      return lead;
    }
  }
  return null;
}

export function filterRecordsByVisibility<
  T extends { ownerId: string; assignedToUid: string; isDeleted?: boolean }
>(records: T[], currentUser: UserProfile | null, allUsers: UserProfile[] = []): T[] {
  const active = records.filter((r) => !r.isDeleted);
  if (!currentUser) return [];
  if (
    currentUser.role === 'Super Admin' ||
    currentUser.role === 'Admin' ||
    currentUser.visibilityScope === 'All Records'
  ) {
    return active;
  }
  if (currentUser.visibilityScope === 'Department Records') {
    const deptUids = new Set(
      allUsers.filter((u) => u.department === currentUser.department).map((u) => u.uid)
    );
    deptUids.add(currentUser.uid);
    return active.filter((r) => deptUids.has(r.ownerId) || deptUids.has(r.assignedToUid));
  }
  if (currentUser.visibilityScope === 'Assigned Records') {
    return active.filter((r) => r.assignedToUid === currentUser.uid);
  }
  return active.filter((r) => r.ownerId === currentUser.uid || r.assignedToUid === currentUser.uid);
}

export interface DashboardMetrics {
  totalLeads: number;
  newLeads: number;
  activeLeads: number;
  convertedLeads: number;
  conversionRate: number;
  totalClients: number;
  activeClients: number;
  todaysTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  todaysFollowUps: number;
  overdueFollowUps: number;
  upcomingMeetings: number;
  monthlySalesTotal: number;
  openPipelineTotal: number;
}

export function getTodayIsoDate(referenceDate = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isFollowUpOverdue(followUp: FollowUp, todayIso: string): boolean {
  if (followUp.status === 'Completed' || followUp.status === 'Cancelled') return false;
  return followUp.status === 'Overdue' || followUp.followUpDate < todayIso;
}

export function isTaskOverdue(task: Task, todayIso: string): boolean {
  if (task.status === 'Completed' || task.status === 'Cancelled') return false;
  return task.dueDate < todayIso;
}

export function computeDashboardMetrics(params: {
  leads: Lead[];
  clients: Client[];
  tasks: Task[];
  followUps: FollowUp[];
  meetings: Meeting[];
  opportunities: Opportunity[];
  todayIso?: string;
}): DashboardMetrics {
  const today = params.todayIso || getTodayIsoDate();
  const currentMonthPrefix = today.slice(0, 7);

  const activeLeadRecords = params.leads.filter((l) => !l.isDeleted);
  const totalLeads = activeLeadRecords.length;
  const newLeads = activeLeadRecords.filter((l) => l.status === 'New').length;
  const convertedLeads = activeLeadRecords.filter((l) => l.status === 'Converted').length;
  const activeLeads = activeLeadRecords.filter(
    (l) => !['Converted', 'Lost', 'On Hold'].includes(l.status)
  ).length;
  const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0;

  const activeClientRecords = params.clients.filter((c) => !c.isDeleted);
  const totalClients = activeClientRecords.length;
  const activeClients = activeClientRecords.filter((c) => c.status === 'Active').length;

  const todaysTasks = params.tasks.filter(
    (t) => t.dueDate === today && t.status !== 'Cancelled'
  ).length;
  const pendingTasks = params.tasks.filter(
    (t) => t.status === 'To Do' || t.status === 'In Progress' || t.status === 'Pending'
  ).length;
  const overdueTasks = params.tasks.filter((t) => isTaskOverdue(t, today)).length;

  const todaysFollowUps = params.followUps.filter(
    (f) => f.followUpDate === today && f.status !== 'Cancelled' && f.status !== 'Completed'
  ).length;
  const overdueFollowUps = params.followUps.filter((f) => isFollowUpOverdue(f, today)).length;

  const upcomingMeetings = params.meetings.filter(
    (m) => m.status === 'Upcoming' && m.meetingDate >= today
  ).length;

  const monthlySalesTotal = params.opportunities
    .filter(
      (o) =>
        o.stage === 'Closed Won' &&
        (o.expectedCloseDate.startsWith(currentMonthPrefix) ||
          o.updatedAt.startsWith(currentMonthPrefix))
    )
    .reduce((sum, o) => sum + (Number(o.value) || 0), 0);

  const openPipelineTotal = params.opportunities
    .filter((o) => !['Closed Won', 'Closed Lost'].includes(o.stage))
    .reduce((sum, o) => sum + (Number(o.value) || 0), 0);

  return {
    totalLeads,
    newLeads,
    activeLeads,
    convertedLeads,
    conversionRate,
    totalClients,
    activeClients,
    todaysTasks,
    pendingTasks,
    overdueTasks,
    todaysFollowUps,
    overdueFollowUps,
    upcomingMeetings,
    monthlySalesTotal,
    openPipelineTotal,
  };
}

export interface EmployeeWorkSummary {
  uid: string;
  name: string;
  role: UserRole;
  leadsCount: number;
  convertedCount: number;
  clientsCount: number;
  tasksCompleted: number;
  tasksPending: number;
  followUpsCompleted: number;
  activitiesLogged: number;
  closedWonValue: number;
}

export function computeEmployeePerformance(params: {
  employees: UserProfile[];
  leads: Lead[];
  clients: Client[];
  tasks: Task[];
  followUps: FollowUp[];
  activities: Activity[];
  opportunities: Opportunity[];
}): EmployeeWorkSummary[] {
  return params.employees.map((emp) => {
    const empLeads = params.leads.filter((l) => !l.isDeleted && l.assignedToUid === emp.uid);
    const empClients = params.clients.filter((c) => !c.isDeleted && c.assignedToUid === emp.uid);
    const empTasks = params.tasks.filter((t) => t.assignedToUid === emp.uid);
    const empFollowUps = params.followUps.filter((f) => f.assignedToUid === emp.uid);
    const empActivities = params.activities.filter(
      (a) => a.ownerId === emp.uid || a.assignedToUid === emp.uid
    );
    const empOpps = params.opportunities.filter(
      (o) => o.assignedToUid === emp.uid && o.stage === 'Closed Won'
    );

    return {
      uid: emp.uid,
      name: emp.name,
      role: emp.role,
      leadsCount: empLeads.length,
      convertedCount: empLeads.filter((l) => l.status === 'Converted').length,
      clientsCount: empClients.length,
      tasksCompleted: empTasks.filter((t) => t.status === 'Completed').length,
      tasksPending: empTasks.filter((t) => !['Completed', 'Cancelled'].includes(t.status)).length,
      followUpsCompleted: empFollowUps.filter((f) => f.status === 'Completed').length,
      activitiesLogged: empActivities.length,
      closedWonValue: empOpps.reduce((sum, o) => sum + o.value, 0),
    };
  });
}

export function computeLeadSourceBreakdown(leads: Lead[]): { source: string; count: number; converted: number }[] {
  const map = new Map<string, { count: number; converted: number }>();
  for (const lead of leads) {
    if (lead.isDeleted) continue;
    const entry = map.get(lead.leadSource) || { count: 0, converted: 0 };
    entry.count += 1;
    if (lead.status === 'Converted') entry.converted += 1;
    map.set(lead.leadSource, entry);
  }
  return Array.from(map.entries())
    .map(([source, stats]) => ({ source, ...stats }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Escapes CSV cell values and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function sanitizeHttpUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildTelHref(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.length >= 5 ? `tel:${cleaned}` : null;
}

export function buildWhatsAppHref(whatsapp: string, message?: string): string | null {
  const digits = normalizePhone(whatsapp);
  if (digits.length < 7) return null;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function buildMailtoHref(email: string, subject?: string): string | null {
  const trimmed = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : '';
  return `mailto:${trimmed}${query}`;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount || 0);
  } catch {
    return `${currency} ${(amount || 0).toLocaleString()}`;
  }
}

export function detectVersionConflict(expectedVersion: number | undefined, serverVersion: number): boolean {
  if (expectedVersion === undefined) return false;
  return serverVersion !== expectedVersion;
}

export function dedupeSyncQueue(items: OfflineSyncItem[]): OfflineSyncItem[] {
  const seen = new Set<string>();
  const result: OfflineSyncItem[] = [];
  for (const item of items) {
    if (!seen.has(item.idempotencyKey)) {
      seen.add(item.idempotencyKey);
      result.push(item);
    }
  }
  return result;
}

export function validateAttachmentFile(file: { name: string; type: string; size: number }): string | null {
  const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
  const ALLOWED_EXTENSIONS = /\.(pdf|doc|docx|xls|xlsx|csv|png|jpg|jpeg|webp|txt)$/i;
  if (!file.name || !ALLOWED_EXTENSIONS.test(file.name)) {
    return 'Unsupported file type. Allowed: PDF, Word, Excel, CSV, TXT, PNG, JPG, WEBP.';
  }
  if (file.size > MAX_SIZE) {
    return 'File exceeds the 10 MB maximum upload limit.';
  }
  return null;
}
