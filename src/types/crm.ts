export type UserRole = 'Super Admin' | 'Admin' | 'Manager' | 'Employee' | 'Viewer';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'assign'
  | 'approve'
  | 'export'
  | 'print';

export type VisibilityScope =
  | 'Own Records'
  | 'Assigned Records'
  | 'Department Records'
  | 'All Records';

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Interested',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Converted',
  'Lost',
  'On Hold',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = [
  'Website',
  'Facebook',
  'LinkedIn',
  'Google',
  'Referral',
  'Direct Contact',
  'Email Campaign',
  'Advertisement',
  'Other',
] as const;
export type LeadSource = string;

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CLIENT_TYPES = [
  'Individual',
  'Corporate',
  'Partnership',
  'Government',
  'Organization',
] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const CLIENT_STATUSES = [
  'Active',
  'Inactive',
  'Potential',
  'Suspended',
  'Blacklisted',
] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const FOLLOWUP_STATUSES = [
  'Pending',
  'Completed',
  'Rescheduled',
  'Cancelled',
  'Overdue',
] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];

export const REMINDER_OPTIONS = [
  '15 Minutes Before',
  '30 Minutes Before',
  '1 Hour Before',
  '1 Day Before',
  'Custom Reminder',
] as const;
export type ReminderOption = (typeof REMINDER_OPTIONS)[number];

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Pending',
  'Completed',
  'Cancelled',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const ACTIVITY_TYPES = [
  'Incoming Call',
  'Outgoing Call',
  'WhatsApp Communication',
  'Email Sent',
  'Email Received',
  'Client Meeting',
  'Office Visit',
  'Online Meeting',
  'Proposal Discussion',
  'General Discussion',
  'Other Activities',
] as const;
export type ActivityType = string;

export const MEETING_TYPES = [
  'In-Person',
  'Online Video',
  'Phone Call',
  'Office Visit',
  'Site Visit',
] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

export const MEETING_STATUSES = ['Upcoming', 'Completed', 'Cancelled'] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const OPPORTUNITY_STAGES = [
  'Discovery',
  'Proposal',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export const NOTIFICATION_TYPES = [
  'New Lead Assigned',
  'New Task Assigned',
  'Follow-up Reminder',
  'Meeting Reminder',
  'Overdue Task',
  'Client Update',
  'Task Completed',
  'Important Announcement',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface UserProfile {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  department: string;
  designation: string;
  visibilityScope: VisibilityScope;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  code: string;
  leadName: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  altPhone: string;
  email: string;
  whatsapp: string;
  website: string;
  address: string;
  country: string;
  city: string;
  industry: string;
  leadSource: LeadSource;
  leadCategory: string;
  interestedProduct: string;
  status: LeadStatus;
  priority: Priority;
  estimatedValue: number;
  assignedToUid: string;
  assignedToName: string;
  description: string;
  notes: string;
  nextFollowUpDate: string;
  convertedClientId?: string;
  ownerId: string;
  version: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Client {
  id: string;
  code: string;
  clientName: string;
  companyName: string;
  clientType: ClientType;
  contactPerson: string;
  phone: string;
  altPhone: string;
  email: string;
  whatsapp: string;
  website: string;
  billingAddress: string;
  officeAddress: string;
  country: string;
  city: string;
  industry: string;
  tin: string;
  binVat: string;
  clientCategory: string;
  status: ClientStatus;
  assignedToUid: string;
  assignedToName: string;
  registrationDate: string;
  sourceLeadId?: string;
  notes: string;
  ownerId: string;
  version: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  code: string;
  clientId: string;
  contactName: string;
  designation: string;
  department: string;
  phone: string;
  email: string;
  whatsapp: string;
  linkedin: string;
  isPrimary: boolean;
  notes: string;
  ownerId: string;
  assignedToUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUp {
  id: string;
  code: string;
  relatedType: 'Lead' | 'Client';
  relatedId: string;
  relatedName: string;
  followUpType: string;
  followUpDate: string;
  followUpTime: string;
  assignedToUid: string;
  assignedToName: string;
  previousDiscussion: string;
  description: string;
  nextAction: string;
  reminderOption: ReminderOption;
  status: FollowUpStatus;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  code: string;
  title: string;
  description: string;
  relatedType: 'Lead' | 'Client' | 'General';
  relatedId: string;
  relatedName: string;
  assignedToUid: string;
  assignedToName: string;
  startDate: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  completionDate: string;
  completionNotes: string;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  code: string;
  activityType: ActivityType;
  relatedType: 'Lead' | 'Client';
  relatedId: string;
  relatedName: string;
  activityDate: string;
  activityTime: string;
  description: string;
  outcome: string;
  nextAction: string;
  nextFollowUpDate: string;
  ownerId: string;
  assignedToUid: string;
  createdByName: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  code: string;
  title: string;
  relatedType: 'Lead' | 'Client' | 'Internal';
  relatedId: string;
  relatedName: string;
  meetingType: MeetingType;
  meetingDate: string;
  startTime: string;
  endTime: string;
  location: string;
  meetingLink: string;
  participants: string;
  assignedToUid: string;
  assignedToName: string;
  agenda: string;
  minutes: string;
  outcome: string;
  nextMeetingDate: string;
  status: MeetingStatus;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Opportunity {
  id: string;
  code: string;
  title: string;
  relatedType: 'Lead' | 'Client';
  relatedId: string;
  relatedName: string;
  value: number;
  stage: OpportunityStage;
  probability: number;
  expectedCloseDate: string;
  assignedToUid: string;
  assignedToName: string;
  notes: string;
  ownerId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  relatedType: 'Lead' | 'Client' | 'Task' | 'Company';
  relatedId: string;
  relatedName: string;
  category: string;
  notes: string;
  ownerId: string;
  assignedToUid: string;
  uploadedByName: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  recipientUid: string;
  relatedType?: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
  dateFormat: string;
  timeFormat: '12h' | '24h';
  departments: string[];
  designations: string[];
  leadSources: string[];
  leadCategories: string[];
  clientCategories: string[];
  activityTypes: string[];
  notificationPrefs: {
    leadAssigned: boolean;
    taskAssigned: boolean;
    followUpReminder: boolean;
    meetingReminder: boolean;
    overdueTask: boolean;
    pushEnabled: boolean;
  };
  updatedAt: string;
}

export interface OfflineSyncItem {
  id: string;
  idempotencyKey: string;
  entityType: 'task' | 'followup' | 'note';
  operation: 'create' | 'update';
  targetId?: string;
  expectedVersion?: number;
  payload: Record<string, unknown>;
  status: 'pending' | 'syncing' | 'synced' | 'conflict' | 'error';
  conflictDetails?: string;
  createdAt: string;
}

export type AppSection =
  | 'dashboard'
  | 'leads'
  | 'clients'
  | 'tasks'
  | 'more'
  | 'followups'
  | 'activities'
  | 'meetings'
  | 'opportunities'
  | 'documents'
  | 'reports'
  | 'employees'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'help';

export type QuickAddType = 'lead' | 'client' | 'task' | 'followup' | 'meeting' | 'activity';
