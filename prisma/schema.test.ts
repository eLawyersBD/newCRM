import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const schemaPath = path.resolve(process.cwd(), 'prisma/schema.prisma');
const schemaText = fs.readFileSync(schemaPath, 'utf8');

test('Prisma schema defines MySQL datasource and core models User, Employee, Lead, and Client', () => {
  assert.match(schemaText, /datasource\s+db\s*\{[\s\S]*provider\s*=\s*"mysql"[\s\S]*url\s*=\s*env\("DATABASE_URL"\)/);
  assert.match(schemaText, /model\s+User\s*\{[\s\S]*@@map\("users"\)/);
  assert.match(schemaText, /model\s+Employee\s*\{[\s\S]*@@map\("employees"\)/);
  assert.match(schemaText, /model\s+Lead\s*\{[\s\S]*@@map\("leads"\)/);
  assert.match(schemaText, /model\s+Client\s*\{[\s\S]*@@map\("clients"\)/);
});

test('Core foreign keys and referential actions connect Users, Employees, Leads, and Clients', () => {
  // Employee -> User (1:1) & Employee -> Manager (self-relation)
  assert.match(schemaText, /user\s+User\s+@relation\(fields:\s*\[userId\],\s*references:\s*\[id\],\s*onDelete:\s*Cascade/);
  assert.match(schemaText, /manager\s+Employee\?\s+@relation\("EmployeeManager",\s*fields:\s*\[managerId\],\s*references:\s*\[id\],\s*onDelete:\s*SetNull/);

  // Lead -> Employee (assignee) & User (creator/updater)
  assert.match(schemaText, /assignedTo\s+Employee\?\s+@relation\("LeadAssignee",\s*fields:\s*\[assignedToId\],\s*references:\s*\[id\],\s*onDelete:\s*SetNull/);
  assert.match(schemaText, /createdBy\s+User\s+@relation\("LeadCreator",\s*fields:\s*\[createdById\],\s*references:\s*\[id\],\s*onDelete:\s*Restrict/);

  // Client -> Employee (RM), Lead (conversion lineage), & User (creator/updater)
  assert.match(schemaText, /assignedTo\s+Employee\?\s+@relation\("ClientRelationshipManager",\s*fields:\s*\[assignedToId\],\s*references:\s*\[id\],\s*onDelete:\s*SetNull/);
  assert.match(schemaText, /sourceLead\s+Lead\?\s+@relation\("LeadToClientConversion",\s*fields:\s*\[sourceLeadId\],\s*references:\s*\[id\],\s*onDelete:\s*SetNull/);
  assert.match(schemaText, /createdBy\s+User\s+@relation\("ClientCreator",\s*fields:\s*\[createdById\],\s*references:\s*\[id\],\s*onDelete:\s*Restrict/);
});

test('Query-driven composite and lookup indexes exist on all four models', () => {
  const requiredIndexes = [
    'idx_users_role_active',
    'idx_employees_dept_status',
    'idx_employees_manager_id',
    'idx_leads_email',
    'idx_leads_phone',
    'idx_leads_status_priority',
    'idx_leads_assignee_status',
    'idx_leads_next_followup_date',
    'idx_clients_email',
    'idx_clients_phone',
    'idx_clients_status_type',
    'idx_clients_assignee_status',
  ];

  for (const idx of requiredIndexes) {
    assert.ok(schemaText.includes(idx), `Expected index "${idx}" to be defined in prisma/schema.prisma`);
  }
});
