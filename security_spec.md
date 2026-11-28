# Security Specification — Personal Business CRM (Phase 0 TDD)

## 1. Core Data Invariants
1. **Master Deny**: Any unspecified Firestore path is denied (`allow read, write: if false`).
2. **Verified Identity**: All authenticated reads and mutations require `request.auth != null && request.auth.token.email_verified == true`.
3. **No Privilege Escalation**: Users cannot self-assign `Super Admin` or `Admin` roles on `/users/{uid}` creation or update; only a verified bootstrap admin or existing `/admins/{uid}` document holder can modify roles or `/admins/{adminId}`.
4. **PII Isolation & Query Enforcement**: `/users/{uid}` is readable only by its owner or an admin. Every `allow list` on CRM collections explicitly restricts `resource.data` (`ownerId`, `assignedToUid`, or `recipientUid`) without using `get()`/`exists()` inside list rules.
5. **Path Hardening & Size Caps**: Every document ID on `get`/`create`/`update`/`delete` matches `^[a-zA-Z0-9_-]{1,128}$`, and every string field enforces explicit `.size()` bounds.
6. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
7. **Terminal State Locking**: Converted leads (`status == 'Converted'`) and Completed tasks/follow-ups cannot be silently mutated by non-admins once terminal; Audit Logs are strictly append-only (`update: false`, `delete: false`).
8. **Strict Key Allowlists**: Every `create` enforces `hasAll(...) && hasOnly(...)`; every `update` uses action-based `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Reading `/leads/lead-1` without `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: Matching admin email with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Privilege Escalation**: Creating `/users/attacker` with `role: "Super Admin"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: Creating a Lead with an unexpected field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Owner Spoofing on Create**: Creating a Lead with `ownerId: "victim-uid"` when signed in as `attacker-uid` -> `PERMISSION_DENIED`.
6. **Document ID Poisoning**: Creating `/leads/../../../evil` or a 200-char ID -> `PERMISSION_DENIED`.
7. **Denial-of-Wallet Oversized String**: Creating a Lead with a 50,000-character `leadName` -> `PERMISSION_DENIED`.
8. **Client-Forged Timestamp**: Creating a Task with a past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Owner Tampering**: Updating a Lead's `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
10. **Terminal State Tampering**: Non-admin updating a Lead whose existing `status == "Converted"` -> `PERMISSION_DENIED`.
11. **PII Cross-User Scraping**: Authenticated non-admin reading `/users/other-uid` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering / Deletion**: Attempting `update` or `delete` on `/audit_logs/log-1` -> `PERMISSION_DENIED`.
