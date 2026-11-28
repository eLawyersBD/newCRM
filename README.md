# Personal Business CRM — Mobile-First PWA

A production-ready, single-company **Personal Business CRM** built as an installable mobile-first Progressive Web Application (PWA) with React, TypeScript, Tailwind CSS, Firebase Authentication, Cloud Firestore, IndexedDB offline caching/sync, and Workbox service worker support.

## Core Modules

1. **Dashboard**: Real-time KPI summary (leads, conversions, active clients, overdue/today follow-ups, pending/overdue tasks, monthly sales), pipeline & source charts, today's follow-ups, upcoming tasks & meetings, recent activity, employee workload summary, and quick actions.
2. **Lead Management (`LD-000001`)**: 9 pipeline statuses, 9 lead sources, list/card views, search/filter/sort/pagination, duplicate phone/email detection, notes, attachments, direct Call/WhatsApp/Email triggers, and atomic Lead-to-Client conversion.
3. **Client Management (`CL-000001`) & Contacts (`CN-000001`)**: 5 client types, 5 statuses, 9-tab client profile (Overview, Contacts, Activities, Follow-ups, Tasks, Meetings, Documents, Notes, Service History), and primary contact management.
4. **Follow-ups (`FU-000001`)**: Today, Upcoming, Overdue, Completed, Rescheduled, and Calendar views with snooze, reschedule, completion notes, and direct calling.
5. **Tasks (`TS-000001`)**: My, Assigned, Team, Today, Upcoming, Overdue, and Completed views with priority levels and completion logging.
6. **Activities (`AC-000001`) & Meetings (`MT-000001`)**: 11 activity types synced to Lead/Client timelines plus meeting scheduler with agenda, minutes, outcomes, and meeting links.
7. **Sales Opportunities (`OP-000001`) & Documents**: Deal pipeline feeding monthly sales summaries plus validated file metadata repository.
8. **Reports & Exports**: 11 business reports with date/employee filters, interactive charts, print layout, and formula-injection-safe CSV/Excel exports.
9. **Notifications, RBAC & Settings**: 8 notification types, role-based access control (`Super Admin`, `Admin`, `Manager`, `Employee`, `Viewer`), Light/Dark theme, Audit Logs, and JSON backup export.

## Architecture & Data Layer

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React.
- **Auth & Cloud Persistence**: Firebase Authentication (Google Sign-In) + Cloud Firestore (15 structured collections defined in `firebase-blueprint.json`, protected by `firestore.rules`).
- **Offline Storage & Sync (`src/lib/offlineDb.ts`)**: IndexedDB (`idb`) caches minimal operational records with a 24-hour TTL, supports offline draft notes and queued mutations with idempotency keys and optimistic version conflict detection, and clears cached data on logout.
- **PWA (`vite.config.ts`, `public/`)**: Web App Manifest (`BizCRM`), Workbox service worker caching app-shell static assets only (excluding live CRM/Firestore API responses), maskable & Apple touch icons, and in-app install prompt (`PWAInstallButton`) with iOS Add-to-Home-Screen guide.

## Security Safeguards

- Server-enforced Firestore security rules (`firestore.rules`) with ownership checks, immutable fields, strict field allowlists, and role validation.
- Safe external URL/phone/email sanitizers (`tel:`, `mailto:`, `https://wa.me/`), CSV formula-injection neutralization, and file type/size validation.
- No secrets or credentials stored in frontend source code; offline cache purged on sign-out.

## Local Development & Verification

```bash
# Install dependencies
npm install

# Run pure domain logic & rules tests
npx tsx --test src/utils/crmLogic.test.ts firestore.rules.test.ts

# Lint Firestore security rules
npx eslint firestore.rules

# Start development server (port 3000)
npm run dev

# Build for production
npm run build
```
