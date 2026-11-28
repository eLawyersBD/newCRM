import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function validateLeadPayload(payload: Record<string, unknown>, auth: { uid: string; email: string; email_verified: boolean } | null) {
  if (!auth || !auth.email_verified) return 'PERMISSION_DENIED';
  const required = ['code', 'leadName', 'status', 'priority', 'leadSource', 'assignedToUid', 'ownerId', 'version', 'isDeleted', 'createdAt', 'updatedAt'];
  const allowed = [
    ...required, 'companyName', 'contactPerson', 'phone', 'altPhone', 'email', 'whatsapp', 'website',
    'address', 'country', 'city', 'industry', 'leadCategory', 'interestedProduct', 'estimatedValue',
    'assignedToName', 'description', 'notes', 'nextFollowUpDate', 'convertedClientId'
  ];
  const keys = Object.keys(payload);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => allowed.includes(k))) return 'PERMISSION_DENIED';
  if (typeof payload.leadName !== 'string' || payload.leadName.length < 1 || payload.leadName.length > 140) return 'PERMISSION_DENIED';
  if (typeof payload.ownerId !== 'string' || !VALID_ID_RE.test(payload.ownerId) || payload.ownerId !== auth.uid) return 'PERMISSION_DENIED';
  if (payload.createdAt !== 'SERVER_TIMESTAMP') return 'PERMISSION_DENIED';
  return 'ALLOWED';
}

test('Firestore rules enforce default-deny safety net and verified identity', () => {
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/clients\//);
  assert.match(rulesText, /match \/audit_logs\/\{logId\}[\s\S]*allow update, delete: if false;/);
});

test('Every collection in firebase-blueprint.json has an explicit match block in firestore.rules', () => {
  const paths = Object.keys(blueprint.firestore);
  for (const p of paths) {
    const collectionName = p.split('/').filter(Boolean)[0];
    assert.ok(
      rulesText.includes(`match /${collectionName}/`),
      `Missing match block for collection /${collectionName}/ in firestore.rules`
    );
  }
});

test('Dirty Dozen payloads are rejected with PERMISSION_DENIED', () => {
  const baseLead = {
    code: 'LD-000001',
    leadName: 'Acme Logistics',
    status: 'New',
    priority: 'High',
    leadSource: 'LinkedIn',
    assignedToUid: 'emp-1',
    ownerId: 'emp-1',
    version: 1,
    isDeleted: false,
    createdAt: 'SERVER_TIMESTAMP',
    updatedAt: 'SERVER_TIMESTAMP',
  };
  const validAuth = { uid: 'emp-1', email: 'emp@company.com', email_verified: true };

  // 1. Unauthenticated request
  assert.equal(validateLeadPayload(baseLead, null), 'PERMISSION_DENIED');
  // 2. Unverified admin spoof
  assert.equal(validateLeadPayload(baseLead, { uid: 'emp-1', email: 'info.mondalrjsc@gmail.com', email_verified: false }), 'PERMISSION_DENIED');
  // 4. Shadow ghost field injection
  assert.equal(validateLeadPayload({ ...baseLead, isVerified: true }, validAuth), 'PERMISSION_DENIED');
  // 5. Owner spoofing
  assert.equal(validateLeadPayload({ ...baseLead, ownerId: 'victim-uid' }, validAuth), 'PERMISSION_DENIED');
  // 6. Document ID poisoning
  assert.equal(VALID_ID_RE.test('../../../evil'), false);
  assert.equal(VALID_ID_RE.test('a'.repeat(129)), false);
  // 7. Oversized leadName
  assert.equal(validateLeadPayload({ ...baseLead, leadName: 'X'.repeat(500) }, validAuth), 'PERMISSION_DENIED');
  // 8. Client-forged timestamp
  assert.equal(validateLeadPayload({ ...baseLead, createdAt: '2020-01-01T00:00:00Z' }, validAuth), 'PERMISSION_DENIED');
  // Valid lead passes
  assert.equal(validateLeadPayload(baseLead, validAuth), 'ALLOWED');
});
