import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  buildMailtoHref,
  buildTelHref,
  buildWhatsAppHref,
  canPerform,
  computeDashboardMetrics,
  computeLeadSourceBreakdown,
  dedupeSyncQueue,
  detectVersionConflict,
  escapeCsvCell,
  filterRecordsByVisibility,
  findDuplicateLead,
  formatBusinessCode,
  nextBusinessCode,
  sanitizeHttpUrl,
  validateAttachmentFile,
} from './crmLogic';
import type { Client, FollowUp, Lead, Meeting, OfflineSyncItem, Opportunity, Task, UserProfile } from '../types/crm';

test('Sequential business ID formatting prevents collisions and preserves 6-digit format', () => {
  assert.equal(formatBusinessCode('LD', 1), 'LD-000001');
  assert.equal(formatBusinessCode('CL', 42), 'CL-000042');
  assert.equal(nextBusinessCode('LD', ['LD-000001', 'LD-000009', 'LD-000003']), 'LD-000010');
  assert.equal(nextBusinessCode('TS', []), 'TS-000001');
});

test('Duplicate lead detection catches matching email or normalized phone', () => {
  const existing: Lead[] = [
    {
      id: 'l1',
      code: 'LD-000001',
      leadName: 'Nordic Freight',
      companyName: 'Nordic Freight Ltd',
      contactPerson: 'Soren Lind',
      phone: '+1 (555) 234-5678',
      altPhone: '',
      email: 'soren@nordicfreight.io',
      whatsapp: '+15552345678',
      website: '',
      address: '',
      country: 'USA',
      city: 'Seattle',
      industry: 'Logistics',
      leadSource: 'LinkedIn',
      leadCategory: 'Enterprise',
      interestedProduct: 'Fleet Tracking',
      status: 'Qualified',
      priority: 'High',
      estimatedValue: 18000,
      assignedToUid: 'u1',
      assignedToName: 'Alex',
      description: '',
      notes: '',
      nextFollowUpDate: '2026-11-30',
      ownerId: 'u1',
      version: 1,
      isDeleted: false,
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
    },
  ];

  assert.equal(findDuplicateLead(existing, { email: 'SOREN@nordicfreight.io' })?.id, 'l1');
  assert.equal(findDuplicateLead(existing, { phone: '15552345678' })?.id, 'l1');
  assert.equal(findDuplicateLead(existing, { email: 'soren@nordicfreight.io' }, 'l1'), null);
  assert.equal(findDuplicateLead(existing, { email: 'new@company.com', phone: '9998887777' }), null);
});

test('RBAC permission matrix and visibility scoping enforce least privilege', () => {
  assert.equal(canPerform('Super Admin', 'delete'), true);
  assert.equal(canPerform('Manager', 'delete'), false);
  assert.equal(canPerform('Manager', 'approve'), true);
  assert.equal(canPerform('Employee', 'create'), true);
  assert.equal(canPerform('Employee', 'export'), false);
  assert.equal(canPerform('Viewer', 'create'), false);

  const users: UserProfile[] = [
    { id: 'u1', uid: 'u1', name: 'Admin', email: 'a@b.com', phone: '', role: 'Super Admin', department: 'Exec', designation: 'Director', visibilityScope: 'All Records', active: true, createdAt: '', updatedAt: '' },
    { id: 'u2', uid: 'u2', name: 'Rep A', email: 'r1@b.com', phone: '', role: 'Employee', department: 'Sales', designation: 'AE', visibilityScope: 'Own Records', active: true, createdAt: '', updatedAt: '' },
    { id: 'u3', uid: 'u3', name: 'Mgr', email: 'm@b.com', phone: '', role: 'Manager', department: 'Sales', designation: 'Sales Mgr', visibilityScope: 'Department Records', active: true, createdAt: '', updatedAt: '' },
  ];
  const records = [
    { id: '1', ownerId: 'u2', assignedToUid: 'u2' },
    { id: '2', ownerId: 'u1', assignedToUid: 'u1' },
  ];

  assert.equal(filterRecordsByVisibility(records, users[0], users).length, 2);
  assert.equal(filterRecordsByVisibility(records, users[1], users).length, 1);
  assert.equal(filterRecordsByVisibility(records, users[2], users).length, 1);
});

test('Dashboard KPI and source breakdown calculate accurately from records', () => {
  const leads: Lead[] = [
    { id: 'l1', code: 'LD-000001', leadName: 'A', companyName: '', contactPerson: '', phone: '', altPhone: '', email: '', whatsapp: '', website: '', address: '', country: '', city: '', industry: '', leadSource: 'LinkedIn', leadCategory: '', interestedProduct: '', status: 'New', priority: 'High', estimatedValue: 5000, assignedToUid: 'u1', assignedToName: 'A', description: '', notes: '', nextFollowUpDate: '2026-11-28', ownerId: 'u1', version: 1, isDeleted: false, createdAt: '', updatedAt: '' },
    { id: 'l2', code: 'LD-000002', leadName: 'B', companyName: '', contactPerson: '', phone: '', altPhone: '', email: '', whatsapp: '', website: '', address: '', country: '', city: '', industry: '', leadSource: 'LinkedIn', leadCategory: '', interestedProduct: '', status: 'Converted', priority: 'Medium', estimatedValue: 12000, assignedToUid: 'u1', assignedToName: 'A', description: '', notes: '', nextFollowUpDate: '', ownerId: 'u1', version: 2, isDeleted: false, createdAt: '', updatedAt: '' },
  ];
  const clients: Client[] = [
    { id: 'c1', code: 'CL-000001', clientName: 'B Corp', companyName: 'B Corp', clientType: 'Corporate', contactPerson: '', phone: '', altPhone: '', email: '', whatsapp: '', website: '', billingAddress: '', officeAddress: '', country: '', city: '', industry: '', tin: '', binVat: '', clientCategory: '', status: 'Active', assignedToUid: 'u1', assignedToName: 'A', registrationDate: '2026-11-20', notes: '', ownerId: 'u1', version: 1, isDeleted: false, createdAt: '', updatedAt: '' },
  ];
  const tasks: Task[] = [
    { id: 't1', code: 'TS-000001', title: 'Call client', description: '', relatedType: 'Client', relatedId: 'c1', relatedName: 'B Corp', assignedToUid: 'u1', assignedToName: 'A', startDate: '2026-11-28', dueDate: '2026-11-28', priority: 'High', status: 'To Do', completionDate: '', completionNotes: '', ownerId: 'u1', version: 1, createdAt: '', updatedAt: '' },
  ];
  const followUps: FollowUp[] = [
    { id: 'f1', code: 'FU-000001', relatedType: 'Lead', relatedId: 'l1', relatedName: 'A', followUpType: 'Phone Call', followUpDate: '2026-11-25', followUpTime: '10:00', assignedToUid: 'u1', assignedToName: 'A', previousDiscussion: '', description: '', nextAction: '', reminderOption: '30 Minutes Before', status: 'Pending', ownerId: 'u1', version: 1, createdAt: '', updatedAt: '' },
  ];
  const meetings: Meeting[] = [
    { id: 'm1', code: 'MT-000001', title: 'Q4 Review', relatedType: 'Client', relatedId: 'c1', relatedName: 'B Corp', meetingType: 'Online Video', meetingDate: '2026-11-29', startTime: '14:00', endTime: '15:00', location: '', meetingLink: '', participants: '', assignedToUid: 'u1', assignedToName: 'A', agenda: '', minutes: '', outcome: '', nextMeetingDate: '', status: 'Upcoming', ownerId: 'u1', version: 1, createdAt: '', updatedAt: '' },
  ];
  const opportunities: Opportunity[] = [
    { id: 'o1', code: 'OP-000001', title: 'Annual Retainer', relatedType: 'Client', relatedId: 'c1', relatedName: 'B Corp', value: 24500, stage: 'Closed Won', probability: 100, expectedCloseDate: '2026-11-22', assignedToUid: 'u1', assignedToName: 'A', notes: '', ownerId: 'u1', version: 1, createdAt: '', updatedAt: '2026-11-22T12:00:00Z' },
  ];

  const metrics = computeDashboardMetrics({
    leads,
    clients,
    tasks,
    followUps,
    meetings,
    opportunities,
    todayIso: '2026-11-28',
  });

  assert.equal(metrics.totalLeads, 2);
  assert.equal(metrics.newLeads, 1);
  assert.equal(metrics.convertedLeads, 1);
  assert.equal(metrics.conversionRate, 50);
  assert.equal(metrics.activeClients, 1);
  assert.equal(metrics.todaysTasks, 1);
  assert.equal(metrics.overdueFollowUps, 1);
  assert.equal(metrics.upcomingMeetings, 1);
  assert.equal(metrics.monthlySalesTotal, 24500);

  const sources = computeLeadSourceBreakdown(leads);
  assert.equal(sources[0].source, 'LinkedIn');
  assert.equal(sources[0].count, 2);
  assert.equal(sources[0].converted, 1);
});

test('CSV export neutralizes formula injection and URL helpers block unsafe schemes', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('Normal, Text'), '"Normal, Text"');
  const csv = buildCsvContent(['Name', 'Note'], [['Alice', '+SUM(A1:A2)']]);
  assert.equal(csv, "Name,Note\r\nAlice,'+SUM(A1:A2)");

  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,<h1>x</h1>'), null);
  assert.equal(sanitizeHttpUrl('example.com/crm'), 'https://example.com/crm');
  assert.equal(buildTelHref('+1 (555) 010-9999'), 'tel:+15550109999');
  assert.equal(buildWhatsAppHref('+1 (555) 010-9999'), 'https://wa.me/15550109999');
  assert.equal(buildMailtoHref('lead@company.com'), 'mailto:lead@company.com');
  assert.equal(buildMailtoHref('not-an-email'), null);
});

test('Offline sync conflict check, idempotency deduplication, and file validation work safely', () => {
  assert.equal(detectVersionConflict(1, 2), true);
  assert.equal(detectVersionConflict(2, 2), false);

  const queue: OfflineSyncItem[] = [
    { id: '1', idempotencyKey: 'key-a', entityType: 'task', operation: 'create', payload: {}, status: 'pending', createdAt: '' },
    { id: '2', idempotencyKey: 'key-a', entityType: 'task', operation: 'create', payload: {}, status: 'pending', createdAt: '' },
    { id: '3', idempotencyKey: 'key-b', entityType: 'followup', operation: 'create', payload: {}, status: 'pending', createdAt: '' },
  ];
  assert.equal(dedupeSyncQueue(queue).length, 2);

  assert.equal(validateAttachmentFile({ name: 'proposal.pdf', type: 'application/pdf', size: 1024 }), null);
  assert.notEqual(validateAttachmentFile({ name: 'malware.exe', type: 'application/octet-stream', size: 1024 }), null);
  assert.notEqual(validateAttachmentFile({ name: 'huge.pdf', type: 'application/pdf', size: 25 * 1024 * 1024 }), null);
});
