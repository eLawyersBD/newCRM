import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  cacheMinimalRecords,
  clearOfflineUserData,
  enqueueOfflineOperation,
  getOfflineNotes,
  getOfflineSyncQueue,
  removeSyncQueueItem,
  saveOfflineNote,
  updateSyncQueueItem,
  type OfflineNote,
} from '../lib/offlineDb';
import { createInitialSeedData } from '../data/seedData';
import type {
  Activity,
  AuditLog,
  Client,
  CompanySettings,
  Contact,
  DocumentRecord,
  FollowUp,
  Lead,
  Meeting,
  NotificationItem,
  OfflineSyncItem,
  Opportunity,
  PermissionAction,
  Task,
  UserProfile,
  UserRole,
} from '../types/crm';
import {
  canPerform,
  dedupeSyncQueue,
  detectVersionConflict,
  filterRecordsByVisibility,
  findDuplicateLead,
  formatBusinessCode,
  getTodayIsoDate,
  nextBusinessCode,
} from '../utils/crmLogic';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

interface CrmContextValue {
  mode: 'loading' | 'unauthenticated' | 'firebase' | 'demo';
  firebaseUser: User | null;
  currentUser: UserProfile | null;
  isOnline: boolean;
  simulateOffline: boolean;
  setSimulateOffline: (v: boolean) => void;
  effectiveOnline: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  enterDemoWorkspace: () => void;
  logout: () => Promise<void>;
  switchDemoRole: (role: UserRole) => void;
  hasPermission: (action: PermissionAction) => boolean;

  // Visible CRM datasets
  employees: UserProfile[];
  leads: Lead[];
  clients: Client[];
  contacts: Contact[];
  followUps: FollowUp[];
  tasks: Task[];
  activities: Activity[];
  meetings: Meeting[];
  opportunities: Opportunity[];
  documents: DocumentRecord[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  settings: CompanySettings;

  // Offline state
  syncQueue: OfflineSyncItem[];
  offlineNotes: OfflineNote[];
  isSyncing: boolean;
  processSyncQueue: () => Promise<void>;
  resolveConflictKeepLocal: (itemId: string) => Promise<void>;
  resolveConflictDiscardLocal: (itemId: string) => Promise<void>;
  addOfflineNote: (note: Omit<OfflineNote, 'id' | 'createdAt' | 'synced'>) => Promise<void>;

  // CRUD actions
  createLead: (data: Omit<Lead, 'id' | 'code' | 'ownerId' | 'version' | 'isDeleted' | 'createdAt' | 'updatedAt'>, allowDuplicate?: boolean) => Promise<{ ok: boolean; duplicate?: Lead; lead?: Lead; error?: string }>;
  updateLead: (id: string, patch: Partial<Lead>) => Promise<void>;
  deleteLead: (id: string) => Promise<void>;
  convertLeadToClient: (leadId: string, clientType: Client['clientType']) => Promise<Client | null>;

  createClient: (data: Omit<Client, 'id' | 'code' | 'ownerId' | 'version' | 'isDeleted' | 'createdAt' | 'updatedAt'>) => Promise<Client>;
  updateClient: (id: string, patch: Partial<Client>) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;

  createContact: (data: Omit<Contact, 'id' | 'code' | 'ownerId' | 'assignedToUid' | 'createdAt' | 'updatedAt'>) => Promise<Contact>;
  setPrimaryContact: (clientId: string, contactId: string) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;

  createFollowUp: (data: Omit<FollowUp, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateFollowUp: (id: string, patch: Partial<FollowUp>) => Promise<void>;
  deleteFollowUp: (id: string) => Promise<void>;

  createTask: (data: Omit<Task, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  createActivity: (data: Omit<Activity, 'id' | 'code' | 'ownerId' | 'assignedToUid' | 'createdByName' | 'createdAt'>) => Promise<void>;

  createMeeting: (data: Omit<Meeting, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateMeeting: (id: string, patch: Partial<Meeting>) => Promise<void>;
  deleteMeeting: (id: string) => Promise<void>;

  createOpportunity: (data: Omit<Opportunity, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateOpportunity: (id: string, patch: Partial<Opportunity>) => Promise<void>;

  createDocument: (data: Omit<DocumentRecord, 'id' | 'ownerId' | 'assignedToUid' | 'uploadedByName' | 'createdAt'>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateEmployeeRole: (uid: string, role: UserRole, visibilityScope: UserProfile['visibilityScope']) => Promise<void>;
  updateCompanySettings: (patch: Partial<CompanySettings>) => Promise<void>;
  updateMyProfile: (patch: { name: string; phone: string; department: string; designation: string }) => Promise<void>;
  seedCloudSampleData: () => Promise<void>;
}

const CrmContext = createContext<CrmContextValue | null>(null);

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export const CrmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const effectiveOnline = isOnline && !simulateOffline;

  const [mode, setMode] = useState<'loading' | 'unauthenticated' | 'firebase' | 'demo'>('loading');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = window.localStorage.getItem('crm_theme_pref');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = makeSafeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Core data state
  const initialSeed = useMemo(() => createInitialSeedData(), []);
  const [employees, setEmployees] = useState<UserProfile[]>(initialSeed.employees);
  const [allLeads, setAllLeads] = useState<Lead[]>([]);
  const [allClients, setAllClients] = useState<Client[]>([]);
  const [allContacts, setAllContacts] = useState<Contact[]>([]);
  const [allFollowUps, setAllFollowUps] = useState<FollowUp[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [allActivities, setAllActivities] = useState<Activity[]>([]);
  const [allMeetings, setAllMeetings] = useState<Meeting[]>([]);
  const [allOpportunities, setAllOpportunities] = useState<Opportunity[]>([]);
  const [allDocuments, setAllDocuments] = useState<DocumentRecord[]>([]);
  const [allNotifications, setAllNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<CompanySettings>(initialSeed.settings);

  const [syncQueue, setSyncQueue] = useState<OfflineSyncItem[]>([]);
  const [offlineNotes, setOfflineNotes] = useState<OfflineNote[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Sync HTML dark class
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('crm_theme_pref', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Boot Firestore connection check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Load IndexedDB queue & notes
  const refreshOfflineStores = useCallback(async () => {
    const [q, n] = await Promise.all([getOfflineSyncQueue(), getOfflineNotes()]);
    setSyncQueue(dedupeSyncQueue(q));
    setOfflineNotes(n);
  }, []);

  useEffect(() => {
    void refreshOfflineStores();
  }, [refreshOfflineStores]);

  // Enter Demo Workspace helper
  const enterDemoWorkspace = useCallback(() => {
    const seed = createInitialSeedData();
    setEmployees(seed.employees);
    setCurrentUser(seed.employees[0]);
    setAllLeads(seed.leads);
    setAllClients(seed.clients);
    setAllContacts(seed.contacts);
    setAllFollowUps(seed.followUps);
    setAllTasks(seed.tasks);
    setAllActivities(seed.activities);
    setAllMeetings(seed.meetings);
    setAllOpportunities(seed.opportunities);
    setAllDocuments(seed.documents);
    setAllNotifications(seed.notifications);
    setAuditLogs(seed.auditLogs);
    setSettings(seed.settings);
    setMode('demo');
    void cacheMinimalRecords(
      seed.leads.map((l) => ({
        id: l.id,
        code: l.code,
        leadName: l.leadName,
        companyName: l.companyName,
        phone: l.phone,
        status: l.status,
        nextFollowUpDate: l.nextFollowUpDate,
      })),
      seed.clients.map((c) => ({
        id: c.id,
        code: c.code,
        clientName: c.clientName,
        companyName: c.companyName,
        phone: c.phone,
        status: c.status,
      }))
    );
  }, []);

  // Firebase Auth listener + ?autostart=1 support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser(user);
        try {
          const userRef = doc(db, 'users', user.uid);
          const snap = await getDoc(userRef);
          const isBootstrap = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
          if (snap.exists()) {
            const d = snap.data();
            const profile: UserProfile = {
              id: snap.id,
              uid: d.uid,
              name: d.name,
              email: d.email,
              phone: d.phone || '',
              role: d.role,
              department: d.department || 'Sales',
              designation: d.designation || 'Team Member',
              visibilityScope: d.visibilityScope,
              active: Boolean(d.active),
              createdAt: tsToIso(d.createdAt),
              updatedAt: tsToIso(d.updatedAt),
            };
            setCurrentUser(profile);
          } else {
            const nowIso = new Date().toISOString();
            const newProfile: UserProfile = {
              id: user.uid,
              uid: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Company User',
              email: user.email || '',
              phone: '',
              role: isBootstrap ? 'Super Admin' : 'Employee',
              department: isBootstrap ? 'Executive' : 'Sales',
              designation: isBootstrap ? 'Managing Director' : 'Account Executive',
              visibilityScope: isBootstrap ? 'All Records' : 'Own Records',
              active: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            await setDoc(userRef, {
              uid: newProfile.uid,
              name: newProfile.name,
              email: newProfile.email,
              phone: newProfile.phone,
              role: newProfile.role,
              department: newProfile.department,
              designation: newProfile.designation,
              visibilityScope: newProfile.visibilityScope,
              active: newProfile.active,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setCurrentUser(newProfile);
          }
          setMode('firebase');
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      } else {
        setFirebaseUser(null);
        if (autoStart) {
          enterDemoWorkspace();
        } else {
          setCurrentUser(null);
          setMode('unauthenticated');
        }
      }
    });

    return () => unsub();
  }, [enterDemoWorkspace]);

  // Real-time Firestore listeners when signed in to Firebase
  useEffect(() => {
    if (mode !== 'firebase' || !firebaseUser || !currentUser) return;

    const isBootstrap =
      (firebaseUser.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const uid = firebaseUser.uid;

    const buildScopedQuery = (colName: string) => {
      const colRef = collection(db, colName);
      if (isBootstrap) return query(colRef);
      return query(colRef, where('ownerId', '==', uid));
    };

    const unsubs: (() => void)[] = [];

    // Users
    unsubs.push(
      onSnapshot(
        isBootstrap ? query(collection(db, 'users')) : query(collection(db, 'users'), where('uid', '==', uid)),
        (snap) => {
          setEmployees(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                uid: v.uid,
                name: v.name,
                email: v.email,
                phone: v.phone || '',
                role: v.role,
                department: v.department || '',
                designation: v.designation || '',
                visibilityScope: v.visibilityScope,
                active: Boolean(v.active),
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'users')
      )
    );

    // Leads
    unsubs.push(
      onSnapshot(
        buildScopedQuery('leads'),
        (snap) => {
          const rows: Lead[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              code: v.code,
              leadName: v.leadName,
              companyName: v.companyName || '',
              contactPerson: v.contactPerson || '',
              phone: v.phone || '',
              altPhone: v.altPhone || '',
              email: v.email || '',
              whatsapp: v.whatsapp || '',
              website: v.website || '',
              address: v.address || '',
              country: v.country || '',
              city: v.city || '',
              industry: v.industry || '',
              leadSource: v.leadSource,
              leadCategory: v.leadCategory || '',
              interestedProduct: v.interestedProduct || '',
              status: v.status,
              priority: v.priority,
              estimatedValue: Number(v.estimatedValue) || 0,
              assignedToUid: v.assignedToUid,
              assignedToName: v.assignedToName || '',
              description: v.description || '',
              notes: v.notes || '',
              nextFollowUpDate: v.nextFollowUpDate || '',
              convertedClientId: v.convertedClientId,
              ownerId: v.ownerId,
              version: Number(v.version) || 1,
              isDeleted: Boolean(v.isDeleted),
              createdAt: tsToIso(v.createdAt),
              updatedAt: tsToIso(v.updatedAt),
            };
          });
          setAllLeads(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'leads')
      )
    );

    // Clients
    unsubs.push(
      onSnapshot(
        buildScopedQuery('clients'),
        (snap) => {
          setAllClients(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                clientName: v.clientName,
                companyName: v.companyName || '',
                clientType: v.clientType,
                contactPerson: v.contactPerson || '',
                phone: v.phone || '',
                altPhone: v.altPhone || '',
                email: v.email || '',
                whatsapp: v.whatsapp || '',
                website: v.website || '',
                billingAddress: v.billingAddress || '',
                officeAddress: v.officeAddress || '',
                country: v.country || '',
                city: v.city || '',
                industry: v.industry || '',
                tin: v.tin || '',
                binVat: v.binVat || '',
                clientCategory: v.clientCategory || '',
                status: v.status,
                assignedToUid: v.assignedToUid,
                assignedToName: v.assignedToName || '',
                registrationDate: v.registrationDate || getTodayIsoDate(),
                sourceLeadId: v.sourceLeadId,
                notes: v.notes || '',
                ownerId: v.ownerId,
                version: Number(v.version) || 1,
                isDeleted: Boolean(v.isDeleted),
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'clients')
      )
    );

    // Contacts
    unsubs.push(
      onSnapshot(
        buildScopedQuery('contacts'),
        (snap) => {
          setAllContacts(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                clientId: v.clientId,
                contactName: v.contactName,
                designation: v.designation || '',
                department: v.department || '',
                phone: v.phone || '',
                email: v.email || '',
                whatsapp: v.whatsapp || '',
                linkedin: v.linkedin || '',
                isPrimary: Boolean(v.isPrimary),
                notes: v.notes || '',
                ownerId: v.ownerId,
                assignedToUid: v.assignedToUid,
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'contacts')
      )
    );

    // FollowUps
    unsubs.push(
      onSnapshot(
        buildScopedQuery('followups'),
        (snap) => {
          setAllFollowUps(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                relatedType: v.relatedType,
                relatedId: v.relatedId,
                relatedName: v.relatedName || '',
                followUpType: v.followUpType,
                followUpDate: v.followUpDate,
                followUpTime: v.followUpTime,
                assignedToUid: v.assignedToUid,
                assignedToName: v.assignedToName || '',
                previousDiscussion: v.previousDiscussion || '',
                description: v.description || '',
                nextAction: v.nextAction || '',
                reminderOption: v.reminderOption,
                status: v.status,
                ownerId: v.ownerId,
                version: Number(v.version) || 1,
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'followups')
      )
    );

    // Tasks
    unsubs.push(
      onSnapshot(
        buildScopedQuery('tasks'),
        (snap) => {
          setAllTasks(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                title: v.title,
                description: v.description || '',
                relatedType: v.relatedType,
                relatedId: v.relatedId || '',
                relatedName: v.relatedName || '',
                assignedToUid: v.assignedToUid,
                assignedToName: v.assignedToName || '',
                startDate: v.startDate || '',
                dueDate: v.dueDate,
                priority: v.priority,
                status: v.status,
                completionDate: v.completionDate || '',
                completionNotes: v.completionNotes || '',
                ownerId: v.ownerId,
                version: Number(v.version) || 1,
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'tasks')
      )
    );

    // Activities
    unsubs.push(
      onSnapshot(
        buildScopedQuery('activities'),
        (snap) => {
          setAllActivities(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                activityType: v.activityType,
                relatedType: v.relatedType,
                relatedId: v.relatedId,
                relatedName: v.relatedName || '',
                activityDate: v.activityDate,
                activityTime: v.activityTime,
                description: v.description,
                outcome: v.outcome || '',
                nextAction: v.nextAction || '',
                nextFollowUpDate: v.nextFollowUpDate || '',
                ownerId: v.ownerId,
                assignedToUid: v.assignedToUid,
                createdByName: v.createdByName || '',
                createdAt: tsToIso(v.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'activities')
      )
    );

    // Meetings
    unsubs.push(
      onSnapshot(
        buildScopedQuery('meetings'),
        (snap) => {
          setAllMeetings(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                title: v.title,
                relatedType: v.relatedType,
                relatedId: v.relatedId || '',
                relatedName: v.relatedName || '',
                meetingType: v.meetingType,
                meetingDate: v.meetingDate,
                startTime: v.startTime,
                endTime: v.endTime,
                location: v.location || '',
                meetingLink: v.meetingLink || '',
                participants: v.participants || '',
                assignedToUid: v.assignedToUid,
                assignedToName: v.assignedToName || '',
                agenda: v.agenda || '',
                minutes: v.minutes || '',
                outcome: v.outcome || '',
                nextMeetingDate: v.nextMeetingDate || '',
                status: v.status,
                ownerId: v.ownerId,
                version: Number(v.version) || 1,
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'meetings')
      )
    );

    // Opportunities
    unsubs.push(
      onSnapshot(
        buildScopedQuery('opportunities'),
        (snap) => {
          setAllOpportunities(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                code: v.code,
                title: v.title,
                relatedType: v.relatedType,
                relatedId: v.relatedId,
                relatedName: v.relatedName || '',
                value: Number(v.value) || 0,
                stage: v.stage,
                probability: Number(v.probability) || 0,
                expectedCloseDate: v.expectedCloseDate,
                assignedToUid: v.assignedToUid,
                assignedToName: v.assignedToName || '',
                notes: v.notes || '',
                ownerId: v.ownerId,
                version: Number(v.version) || 1,
                createdAt: tsToIso(v.createdAt),
                updatedAt: tsToIso(v.updatedAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'opportunities')
      )
    );

    // Documents
    unsubs.push(
      onSnapshot(
        buildScopedQuery('documents'),
        (snap) => {
          setAllDocuments(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                fileName: v.fileName,
                mimeType: v.mimeType,
                sizeBytes: Number(v.sizeBytes) || 0,
                relatedType: v.relatedType,
                relatedId: v.relatedId || '',
                relatedName: v.relatedName || '',
                category: v.category || 'General',
                notes: v.notes || '',
                ownerId: v.ownerId,
                assignedToUid: v.assignedToUid,
                uploadedByName: v.uploadedByName || '',
                createdAt: tsToIso(v.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'documents')
      )
    );

    // Notifications
    unsubs.push(
      onSnapshot(
        isBootstrap
          ? query(collection(db, 'notifications'))
          : query(collection(db, 'notifications'), where('recipientUid', '==', uid)),
        (snap) => {
          setAllNotifications(
            snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                type: v.type,
                title: v.title,
                message: v.message,
                recipientUid: v.recipientUid,
                relatedType: v.relatedType,
                relatedId: v.relatedId,
                read: Boolean(v.read),
                createdAt: tsToIso(v.createdAt),
              };
            })
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
      )
    );

    // Audit Logs (Admin)
    if (isBootstrap) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'audit_logs')),
          (snap) => {
            setAuditLogs(
              snap.docs
                .map((d) => {
                  const v = d.data();
                  return {
                    id: d.id,
                    action: v.action,
                    entityType: v.entityType,
                    entityId: v.entityId,
                    summary: v.summary,
                    actorUid: v.actorUid,
                    actorName: v.actorName || '',
                    createdAt: tsToIso(v.createdAt),
                  };
                })
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'audit_logs')
        )
      );
    }

    // Company settings doc
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'company'),
        (snap) => {
          if (snap.exists()) {
            const v = snap.data();
            setSettings((prev) => ({
              ...prev,
              companyName: v.companyName || prev.companyName,
              tagline: v.tagline ?? prev.tagline,
              email: v.email ?? prev.email,
              phone: v.phone ?? prev.phone,
              address: v.address ?? prev.address,
              currency: v.currency || prev.currency,
              dateFormat: v.dateFormat || prev.dateFormat,
              timeFormat: v.timeFormat || prev.timeFormat,
              updatedAt: tsToIso(v.updatedAt),
            }));
          }
        },
        () => {
          // Settings doc may not be created yet on fresh workspace
        }
      )
    );

    return () => {
      for (const u of unsubs) u();
    };
  }, [mode, firebaseUser, currentUser]);

  // Cache minimal Lead/Client snapshots into IndexedDB whenever lists update
  useEffect(() => {
    if (mode !== 'firebase' && mode !== 'demo') return;
    void cacheMinimalRecords(
      allLeads
        .filter((l) => !l.isDeleted)
        .map((l) => ({
          id: l.id,
          code: l.code,
          leadName: l.leadName,
          companyName: l.companyName,
          phone: l.phone,
          status: l.status,
          nextFollowUpDate: l.nextFollowUpDate,
        })),
      allClients
        .filter((c) => !c.isDeleted)
        .map((c) => ({
          id: c.id,
          code: c.code,
          clientName: c.clientName,
          companyName: c.companyName,
          phone: c.phone,
          status: c.status,
        }))
    );
  }, [allLeads, allClients, mode]);

  // Atomic Firestore counter helper
  const allocateBusinessCode = useCallback(
    async (prefix: string, existingCodes: string[]): Promise<string> => {
      if (mode !== 'firebase') {
        return nextBusinessCode(prefix, existingCodes);
      }
      const counterRef = doc(db, 'counters', prefix.toUpperCase());
      try {
        const seq = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterRef);
          const nextVal = snap.exists() ? (Number(snap.data().value) || 0) + 1 : 1;
          if (snap.exists()) {
            tx.update(counterRef, { value: nextVal, updatedAt: serverTimestamp() });
          } else {
            tx.set(counterRef, { prefix: prefix.toUpperCase(), value: 1, updatedAt: serverTimestamp() });
          }
          return nextVal;
        });
        return formatBusinessCode(prefix, seq);
      } catch {
        return nextBusinessCode(prefix, existingCodes);
      }
    },
    [mode]
  );

  const appendAuditLog = useCallback(
    async (action: string, entityType: string, entityId: string, summary: string) => {
      if (!currentUser) return;
      const logId = makeSafeId('audit');
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'audit_logs', logId), {
            action,
            entityType,
            entityId,
            summary,
            actorUid: currentUser.uid,
            actorName: currentUser.name,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
        }
      } else {
        setAuditLogs((prev) => [
          {
            id: logId,
            action,
            entityType,
            entityId,
            summary,
            actorUid: currentUser.uid,
            actorName: currentUser.name,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      }
    },
    [currentUser, mode]
  );

  const hasPermission = useCallback(
    (action: PermissionAction) => {
      if (!currentUser) return false;
      return canPerform(currentUser.role, action);
    },
    [currentUser]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('success', 'Signed in with Google.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      pushToast('error', message);
    }
  }, [pushToast]);

  const logout = useCallback(async () => {
    await clearOfflineUserData();
    setSyncQueue([]);
    setOfflineNotes([]);
    if (mode === 'firebase') {
      await signOut(auth);
    }
    setCurrentUser(null);
    setMode('unauthenticated');
    pushToast('info', 'Signed out and cleared local offline data.');
  }, [mode, pushToast]);

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      if (mode !== 'demo' || !currentUser) return;
      const scopeMap: Record<UserRole, UserProfile['visibilityScope']> = {
        'Super Admin': 'All Records',
        Admin: 'All Records',
        Manager: 'Department Records',
        Employee: 'Own Records',
        Viewer: 'All Records',
      };
      setCurrentUser({ ...currentUser, role, visibilityScope: scopeMap[role] });
      pushToast('info', `Previewing workspace as ${role}`);
    },
    [mode, currentUser, pushToast]
  );

  // --- CRUD Handlers ---

  const createLead: CrmContextValue['createLead'] = useCallback(
    async (data, allowDuplicate = false) => {
      if (!currentUser || !hasPermission('create')) {
        return { ok: false, error: 'You do not have permission to create leads.' };
      }
      if (!allowDuplicate) {
        const dup = findDuplicateLead(allLeads, { email: data.email, phone: data.phone });
        if (dup) {
          return { ok: false, duplicate: dup };
        }
      }
      const code = await allocateBusinessCode('LD', allLeads.map((l) => l.code));
      const id = makeSafeId('lead');
      const nowIso = new Date().toISOString();
      const lead: Lead = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        version: 1,
        isDeleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'leads', id), {
            code: lead.code,
            leadName: lead.leadName,
            companyName: lead.companyName,
            contactPerson: lead.contactPerson,
            phone: lead.phone,
            altPhone: lead.altPhone,
            email: lead.email,
            whatsapp: lead.whatsapp,
            website: lead.website,
            address: lead.address,
            country: lead.country,
            city: lead.city,
            industry: lead.industry,
            leadSource: lead.leadSource,
            leadCategory: lead.leadCategory,
            interestedProduct: lead.interestedProduct,
            status: lead.status,
            priority: lead.priority,
            estimatedValue: lead.estimatedValue,
            assignedToUid: lead.assignedToUid,
            assignedToName: lead.assignedToName,
            description: lead.description,
            notes: lead.notes,
            nextFollowUpDate: lead.nextFollowUpDate,
            ownerId: currentUser.uid,
            version: 1,
            isDeleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `leads/${id}`);
        }
      } else {
        setAllLeads((prev) => [lead, ...prev]);
      }
      await appendAuditLog('LEAD_CREATED', 'Lead', code, `Created lead ${lead.leadName} (${code})`);
      pushToast('success', `Lead ${code} created.`);
      return { ok: true, lead };
    },
    [allLeads, allocateBusinessCode, appendAuditLog, currentUser, hasPermission, mode, pushToast]
  );

  const updateLead = useCallback(
    async (id: string, patch: Partial<Lead>) => {
      if (!currentUser || !hasPermission('edit')) {
        pushToast('error', 'Permission denied: cannot edit leads.');
        return;
      }
      const existingLead = allLeads.find((l) => l.id === id);
      if (!existingLead) return;
      const nextVersion = existingLead.version + 1;
      const nowIso = new Date().toISOString();

      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'leads', id), {
            ...patch,
            version: nextVersion,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `leads/${id}`);
        }
      } else {
        setAllLeads((prev) =>
          prev.map((l) => (l.id === id ? { ...l, ...patch, version: nextVersion, updatedAt: nowIso } : l))
        );
      }
      await appendAuditLog('LEAD_UPDATED', 'Lead', existingLead.code, `Updated lead ${existingLead.leadName}`);
      pushToast('success', `Lead ${existingLead.code} updated.`);
    },
    [allLeads, appendAuditLog, currentUser, hasPermission, mode, pushToast]
  );

  const deleteLead = useCallback(
    async (id: string) => {
      if (!currentUser || !hasPermission('delete')) {
        pushToast('error', 'Permission denied: cannot delete leads.');
        return;
      }
      const existingLead = allLeads.find((l) => l.id === id);
      if (!existingLead) return;
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'leads', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `leads/${id}`);
        }
      } else {
        setAllLeads((prev) => prev.filter((l) => l.id !== id));
      }
      await appendAuditLog('LEAD_DELETED', 'Lead', existingLead.code, `Deleted lead ${existingLead.leadName}`);
      pushToast('info', `Lead ${existingLead.code} removed.`);
    },
    [allLeads, appendAuditLog, currentUser, hasPermission, mode, pushToast]
  );

  const convertLeadToClient = useCallback(
    async (leadId: string, clientType: Client['clientType']): Promise<Client | null> => {
      if (!currentUser || !hasPermission('edit')) {
        pushToast('error', 'Permission denied: cannot convert leads.');
        return null;
      }
      const lead = allLeads.find((l) => l.id === leadId);
      if (!lead || lead.status === 'Converted') {
        pushToast('warning', 'This lead is already converted or unavailable.');
        return null;
      }

      const clientCode = await allocateBusinessCode('CL', allClients.map((c) => c.code));
      const contactCode = await allocateBusinessCode('CN', allContacts.map((c) => c.code));
      const actCode = await allocateBusinessCode('AC', allActivities.map((a) => a.code));

      const clientId = makeSafeId('client');
      const contactId = makeSafeId('contact');
      const actId = makeSafeId('act');
      const auditId = makeSafeId('audit');
      const today = getTodayIsoDate();
      const nowIso = new Date().toISOString();

      const newClient: Client = {
        id: clientId,
        code: clientCode,
        clientName: lead.companyName || lead.leadName,
        companyName: lead.companyName || lead.leadName,
        clientType,
        contactPerson: lead.contactPerson || lead.leadName,
        phone: lead.phone,
        altPhone: lead.altPhone,
        email: lead.email,
        whatsapp: lead.whatsapp,
        website: lead.website,
        billingAddress: lead.address,
        officeAddress: lead.address,
        country: lead.country,
        city: lead.city,
        industry: lead.industry,
        tin: '',
        binVat: '',
        clientCategory: lead.leadCategory || 'Standard',
        status: 'Active',
        assignedToUid: lead.assignedToUid,
        assignedToName: lead.assignedToName,
        registrationDate: today,
        sourceLeadId: lead.id,
        notes: `Converted from Lead ${lead.code}.\n${lead.notes || ''}`.trim(),
        ownerId: currentUser.uid,
        version: 1,
        isDeleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const primaryContact: Contact = {
        id: contactId,
        code: contactCode,
        clientId,
        contactName: lead.contactPerson || lead.leadName,
        designation: 'Primary Contact',
        department: '',
        phone: lead.phone,
        email: lead.email,
        whatsapp: lead.whatsapp,
        linkedin: '',
        isPrimary: true,
        notes: `Auto-created from Lead ${lead.code} conversion.`,
        ownerId: currentUser.uid,
        assignedToUid: lead.assignedToUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const conversionActivity: Activity = {
        id: actId,
        code: actCode,
        activityType: 'General Discussion',
        relatedType: 'Client',
        relatedId: clientId,
        relatedName: newClient.clientName,
        activityDate: today,
        activityTime: new Date().toTimeString().slice(0, 5),
        description: `Lead ${lead.code} (${lead.leadName}) converted into Client ${clientCode}. Full lead history preserved.`,
        outcome: 'Client account activated.',
        nextAction: 'Schedule onboarding welcome call.',
        nextFollowUpDate: '',
        ownerId: currentUser.uid,
        assignedToUid: lead.assignedToUid,
        createdByName: currentUser.name,
        createdAt: nowIso,
      };

      if (mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'clients', clientId), {
            code: newClient.code,
            clientName: newClient.clientName,
            companyName: newClient.companyName,
            clientType: newClient.clientType,
            contactPerson: newClient.contactPerson,
            phone: newClient.phone,
            altPhone: newClient.altPhone,
            email: newClient.email,
            whatsapp: newClient.whatsapp,
            website: newClient.website,
            billingAddress: newClient.billingAddress,
            officeAddress: newClient.officeAddress,
            country: newClient.country,
            city: newClient.city,
            industry: newClient.industry,
            tin: '',
            binVat: '',
            clientCategory: newClient.clientCategory,
            status: 'Active',
            assignedToUid: newClient.assignedToUid,
            assignedToName: newClient.assignedToName,
            registrationDate: today,
            sourceLeadId: lead.id,
            notes: newClient.notes,
            ownerId: currentUser.uid,
            version: 1,
            isDeleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'leads', lead.id), {
            status: 'Converted',
            convertedClientId: clientId,
            version: lead.version + 1,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'contacts', contactId), {
            code: contactCode,
            clientId,
            contactName: primaryContact.contactName,
            designation: primaryContact.designation,
            department: '',
            phone: primaryContact.phone,
            email: primaryContact.email,
            whatsapp: primaryContact.whatsapp,
            linkedin: '',
            isPrimary: true,
            notes: primaryContact.notes,
            ownerId: currentUser.uid,
            assignedToUid: lead.assignedToUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'activities', actId), {
            code: actCode,
            activityType: conversionActivity.activityType,
            relatedType: 'Client',
            relatedId: clientId,
            relatedName: newClient.clientName,
            activityDate: today,
            activityTime: conversionActivity.activityTime,
            description: conversionActivity.description,
            outcome: conversionActivity.outcome,
            nextAction: conversionActivity.nextAction,
            nextFollowUpDate: '',
            ownerId: currentUser.uid,
            assignedToUid: lead.assignedToUid,
            createdByName: currentUser.name,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'audit_logs', auditId), {
            action: 'LEAD_CONVERTED',
            entityType: 'Lead',
            entityId: lead.code,
            summary: `Atomically converted ${lead.code} to Client ${clientCode}.`,
            actorUid: currentUser.uid,
            actorName: currentUser.name,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `leads/${lead.id}`);
        }
      } else {
        setAllClients((prev) => [newClient, ...prev]);
        setAllContacts((prev) => [primaryContact, ...prev]);
        setAllActivities((prev) => [conversionActivity, ...prev]);
        setAllLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? { ...l, status: 'Converted', convertedClientId: clientId, version: l.version + 1, updatedAt: nowIso }
              : l
          )
        );
        setAuditLogs((prev) => [
          {
            id: auditId,
            action: 'LEAD_CONVERTED',
            entityType: 'Lead',
            entityId: lead.code,
            summary: `Atomically converted ${lead.code} to Client ${clientCode}.`,
            actorUid: currentUser.uid,
            actorName: currentUser.name,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      }

      pushToast('success', `Converted ${lead.code} into Client ${clientCode}.`);
      return newClient;
    },
    [allActivities, allClients, allContacts, allLeads, allocateBusinessCode, currentUser, hasPermission, mode, pushToast]
  );

  const createClient: CrmContextValue['createClient'] = useCallback(
    async (data) => {
      const code = await allocateBusinessCode('CL', allClients.map((c) => c.code));
      const id = makeSafeId('client');
      const nowIso = new Date().toISOString();
      const client: Client = {
        ...data,
        id,
        code,
        ownerId: currentUser?.uid || 'demo-super-admin',
        version: 1,
        isDeleted: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase' && currentUser) {
        try {
          await setDoc(doc(db, 'clients', id), {
            code: client.code,
            clientName: client.clientName,
            companyName: client.companyName,
            clientType: client.clientType,
            contactPerson: client.contactPerson,
            phone: client.phone,
            altPhone: client.altPhone,
            email: client.email,
            whatsapp: client.whatsapp,
            website: client.website,
            billingAddress: client.billingAddress,
            officeAddress: client.officeAddress,
            country: client.country,
            city: client.city,
            industry: client.industry,
            tin: client.tin,
            binVat: client.binVat,
            clientCategory: client.clientCategory,
            status: client.status,
            assignedToUid: client.assignedToUid,
            assignedToName: client.assignedToName,
            registrationDate: client.registrationDate,
            notes: client.notes,
            ownerId: currentUser.uid,
            version: 1,
            isDeleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `clients/${id}`);
        }
      } else {
        setAllClients((prev) => [client, ...prev]);
      }
      await appendAuditLog('CLIENT_CREATED', 'Client', code, `Created client ${client.clientName}`);
      pushToast('success', `Client ${code} created.`);
      return client;
    },
    [allClients, allocateBusinessCode, appendAuditLog, currentUser, mode, pushToast]
  );

  const updateClient = useCallback(
    async (id: string, patch: Partial<Client>) => {
      if (!currentUser || !hasPermission('edit')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const existing = allClients.find((c) => c.id === id);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'clients', id), {
            ...patch,
            version: existing.version + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `clients/${id}`);
        }
      } else {
        setAllClients((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...patch, version: existing.version + 1, updatedAt: nowIso } : c))
        );
      }
      await appendAuditLog('CLIENT_UPDATED', 'Client', existing.code, `Updated client ${existing.clientName}`);
      pushToast('success', `Client ${existing.code} updated.`);
    },
    [allClients, appendAuditLog, currentUser, hasPermission, mode, pushToast]
  );

  const deleteClient = useCallback(
    async (id: string) => {
      if (!currentUser || !hasPermission('delete')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const existing = allClients.find((c) => c.id === id);
      if (!existing) return;
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'clients', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `clients/${id}`);
        }
      } else {
        setAllClients((prev) => prev.filter((c) => c.id !== id));
      }
      await appendAuditLog('CLIENT_DELETED', 'Client', existing.code, `Deleted client ${existing.clientName}`);
      pushToast('info', `Client ${existing.code} deleted.`);
    },
    [allClients, appendAuditLog, currentUser, hasPermission, mode, pushToast]
  );

  const createContact: CrmContextValue['createContact'] = useCallback(
    async (data) => {
      const code = await allocateBusinessCode('CN', allContacts.map((c) => c.code));
      const id = makeSafeId('contact');
      const nowIso = new Date().toISOString();
      const contact: Contact = {
        ...data,
        id,
        code,
        ownerId: currentUser?.uid || 'demo-super-admin',
        assignedToUid: currentUser?.uid || 'demo-super-admin',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase' && currentUser) {
        try {
          await setDoc(doc(db, 'contacts', id), {
            code: contact.code,
            clientId: contact.clientId,
            contactName: contact.contactName,
            designation: contact.designation,
            department: contact.department,
            phone: contact.phone,
            email: contact.email,
            whatsapp: contact.whatsapp,
            linkedin: contact.linkedin,
            isPrimary: contact.isPrimary,
            notes: contact.notes,
            ownerId: currentUser.uid,
            assignedToUid: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `contacts/${id}`);
        }
      } else {
        setAllContacts((prev) => {
          const updated = contact.isPrimary
            ? prev.map((c) => (c.clientId === contact.clientId ? { ...c, isPrimary: false } : c))
            : prev;
          return [contact, ...updated];
        });
      }
      pushToast('success', `Contact ${contact.contactName} added.`);
      return contact;
    },
    [allContacts, allocateBusinessCode, currentUser, mode, pushToast]
  );

  const setPrimaryContact = useCallback(
    async (clientId: string, contactId: string) => {
      if (mode === 'firebase') {
        try {
          const batch = writeBatch(db);
          allContacts
            .filter((c) => c.clientId === clientId)
            .forEach((c) => {
              batch.update(doc(db, 'contacts', c.id), {
                isPrimary: c.id === contactId,
                updatedAt: serverTimestamp(),
              });
            });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `contacts/${contactId}`);
        }
      } else {
        setAllContacts((prev) =>
          prev.map((c) => (c.clientId === clientId ? { ...c, isPrimary: c.id === contactId } : c))
        );
      }
      pushToast('success', 'Primary contact updated.');
    },
    [allContacts, mode, pushToast]
  );

  const deleteContact = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'contacts', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `contacts/${id}`);
        }
      } else {
        setAllContacts((prev) => prev.filter((c) => c.id !== id));
      }
      pushToast('info', 'Contact removed.');
    },
    [mode, pushToast]
  );

  // Follow-ups (supports Offline Queue when offline!)
  const createFollowUp: CrmContextValue['createFollowUp'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      if (!effectiveOnline) {
        const queueItem: OfflineSyncItem = {
          id: makeSafeId('sync'),
          idempotencyKey: `fu-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          entityType: 'followup',
          operation: 'create',
          payload: data as unknown as Record<string, unknown>,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        await enqueueOfflineOperation(queueItem);
        await refreshOfflineStores();
        pushToast('warning', 'Saved as Draft Follow-up in local sync queue. Will sync when online.');
        return;
      }

      const code = await allocateBusinessCode('FU', allFollowUps.map((f) => f.code));
      const id = makeSafeId('fu');
      const nowIso = new Date().toISOString();
      const item: FollowUp = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'followups', id), {
            ...data,
            code,
            ownerId: currentUser.uid,
            version: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `followups/${id}`);
        }
      } else {
        setAllFollowUps((prev) => [item, ...prev]);
      }
      pushToast('success', `Follow-up ${code} scheduled.`);
    },
    [allFollowUps, allocateBusinessCode, currentUser, effectiveOnline, hasPermission, mode, pushToast, refreshOfflineStores]
  );

  const updateFollowUp = useCallback(
    async (id: string, patch: Partial<FollowUp>) => {
      const existing = allFollowUps.find((f) => f.id === id);
      if (!existing) return;
      if (!effectiveOnline) {
        await enqueueOfflineOperation({
          id: makeSafeId('sync'),
          idempotencyKey: `fu-update-${id}-${Date.now()}`,
          entityType: 'followup',
          operation: 'update',
          targetId: id,
          expectedVersion: existing.version,
          payload: patch as Record<string, unknown>,
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        await refreshOfflineStores();
        pushToast('warning', 'Follow-up update queued locally until back online.');
        return;
      }
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'followups', id), {
            ...patch,
            version: existing.version + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `followups/${id}`);
        }
      } else {
        setAllFollowUps((prev) =>
          prev.map((f) => (f.id === id ? { ...f, ...patch, version: existing.version + 1, updatedAt: nowIso } : f))
        );
      }
      pushToast('success', `Follow-up ${existing.code} updated.`);
    },
    [allFollowUps, effectiveOnline, mode, pushToast, refreshOfflineStores]
  );

  const deleteFollowUp = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'followups', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `followups/${id}`);
        }
      } else {
        setAllFollowUps((prev) => prev.filter((f) => f.id !== id));
      }
      pushToast('info', 'Follow-up removed.');
    },
    [mode, pushToast]
  );

  // Tasks (supports Offline Queue when offline!)
  const createTask: CrmContextValue['createTask'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      if (!effectiveOnline) {
        await enqueueOfflineOperation({
          id: makeSafeId('sync'),
          idempotencyKey: `task-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          entityType: 'task',
          operation: 'create',
          payload: data as unknown as Record<string, unknown>,
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        await refreshOfflineStores();
        pushToast('warning', 'Saved as Draft Task in IndexedDB. Will sync once connectivity returns.');
        return;
      }
      const code = await allocateBusinessCode('TS', allTasks.map((t) => t.code));
      const id = makeSafeId('task');
      const nowIso = new Date().toISOString();
      const task: Task = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'tasks', id), {
            ...data,
            code,
            ownerId: currentUser.uid,
            version: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `tasks/${id}`);
        }
      } else {
        setAllTasks((prev) => [task, ...prev]);
      }
      pushToast('success', `Task ${code} created.`);
    },
    [allTasks, allocateBusinessCode, currentUser, effectiveOnline, hasPermission, mode, pushToast, refreshOfflineStores]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
      const existing = allTasks.find((t) => t.id === id);
      if (!existing) return;
      if (!effectiveOnline) {
        await enqueueOfflineOperation({
          id: makeSafeId('sync'),
          idempotencyKey: `task-update-${id}-${Date.now()}`,
          entityType: 'task',
          operation: 'update',
          targetId: id,
          expectedVersion: existing.version,
          payload: patch as Record<string, unknown>,
          status: 'pending',
          createdAt: new Date().toISOString(),
        });
        await refreshOfflineStores();
        pushToast('warning', 'Task change saved to offline sync queue.');
        return;
      }
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'tasks', id), {
            ...patch,
            version: existing.version + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `tasks/${id}`);
        }
      } else {
        setAllTasks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, ...patch, version: existing.version + 1, updatedAt: nowIso } : t))
        );
      }
      pushToast('success', `Task ${existing.code} updated.`);
    },
    [allTasks, effectiveOnline, mode, pushToast, refreshOfflineStores]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'tasks', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `tasks/${id}`);
        }
      } else {
        setAllTasks((prev) => prev.filter((t) => t.id !== id));
      }
      pushToast('info', 'Task deleted.');
    },
    [mode, pushToast]
  );

  const createActivity: CrmContextValue['createActivity'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const code = await allocateBusinessCode('AC', allActivities.map((a) => a.code));
      const id = makeSafeId('act');
      const nowIso = new Date().toISOString();
      const item: Activity = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        assignedToUid: currentUser.uid,
        createdByName: currentUser.name,
        createdAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'activities', id), {
            ...data,
            code,
            ownerId: currentUser.uid,
            assignedToUid: currentUser.uid,
            createdByName: currentUser.name,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `activities/${id}`);
        }
      } else {
        setAllActivities((prev) => [item, ...prev]);
      }
      pushToast('success', `Activity ${code} logged.`);
    },
    [allActivities, allocateBusinessCode, currentUser, hasPermission, mode, pushToast]
  );

  const createMeeting: CrmContextValue['createMeeting'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const code = await allocateBusinessCode('MT', allMeetings.map((m) => m.code));
      const id = makeSafeId('mtg');
      const nowIso = new Date().toISOString();
      const item: Meeting = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'meetings', id), {
            ...data,
            code,
            ownerId: currentUser.uid,
            version: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `meetings/${id}`);
        }
      } else {
        setAllMeetings((prev) => [item, ...prev]);
      }
      pushToast('success', `Meeting ${code} scheduled.`);
    },
    [allMeetings, allocateBusinessCode, currentUser, hasPermission, mode, pushToast]
  );

  const updateMeeting = useCallback(
    async (id: string, patch: Partial<Meeting>) => {
      const existing = allMeetings.find((m) => m.id === id);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'meetings', id), {
            ...patch,
            version: existing.version + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `meetings/${id}`);
        }
      } else {
        setAllMeetings((prev) =>
          prev.map((m) => (m.id === id ? { ...m, ...patch, version: existing.version + 1, updatedAt: nowIso } : m))
        );
      }
      pushToast('success', `Meeting ${existing.code} updated.`);
    },
    [allMeetings, mode, pushToast]
  );

  const deleteMeeting = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'meetings', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `meetings/${id}`);
        }
      } else {
        setAllMeetings((prev) => prev.filter((m) => m.id !== id));
      }
      pushToast('info', 'Meeting deleted.');
    },
    [mode, pushToast]
  );

  const createOpportunity: CrmContextValue['createOpportunity'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const code = await allocateBusinessCode('OP', allOpportunities.map((o) => o.code));
      const id = makeSafeId('opp');
      const nowIso = new Date().toISOString();
      const item: Opportunity = {
        ...data,
        id,
        code,
        ownerId: currentUser.uid,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'opportunities', id), {
            ...data,
            code,
            ownerId: currentUser.uid,
            version: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `opportunities/${id}`);
        }
      } else {
        setAllOpportunities((prev) => [item, ...prev]);
      }
      pushToast('success', `Opportunity ${code} created.`);
    },
    [allOpportunities, allocateBusinessCode, currentUser, hasPermission, mode, pushToast]
  );

  const updateOpportunity = useCallback(
    async (id: string, patch: Partial<Opportunity>) => {
      const existing = allOpportunities.find((o) => o.id === id);
      if (!existing) return;
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'opportunities', id), {
            ...patch,
            version: existing.version + 1,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `opportunities/${id}`);
        }
      } else {
        setAllOpportunities((prev) =>
          prev.map((o) => (o.id === id ? { ...o, ...patch, version: existing.version + 1, updatedAt: nowIso } : o))
        );
      }
      pushToast('success', `Opportunity ${existing.code} updated.`);
    },
    [allOpportunities, mode, pushToast]
  );

  const createDocument: CrmContextValue['createDocument'] = useCallback(
    async (data) => {
      if (!currentUser || !hasPermission('create')) {
        pushToast('error', 'Permission denied.');
        return;
      }
      const id = makeSafeId('doc');
      const nowIso = new Date().toISOString();
      const item: DocumentRecord = {
        ...data,
        id,
        ownerId: currentUser.uid,
        assignedToUid: currentUser.uid,
        uploadedByName: currentUser.name,
        createdAt: nowIso,
      };
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'documents', id), {
            ...data,
            ownerId: currentUser.uid,
            assignedToUid: currentUser.uid,
            uploadedByName: currentUser.name,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `documents/${id}`);
        }
      } else {
        setAllDocuments((prev) => [item, ...prev]);
      }
      pushToast('success', `Document "${data.fileName}" attached.`);
    },
    [currentUser, hasPermission, mode, pushToast]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await deleteDoc(doc(db, 'documents', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `documents/${id}`);
        }
      } else {
        setAllDocuments((prev) => prev.filter((d) => d.id !== id));
      }
      pushToast('info', 'Document removed.');
    },
    [mode, pushToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'notifications', id), { read: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
        }
      } else {
        setAllNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      }
    },
    [mode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (mode === 'firebase') {
      try {
        const batch = writeBatch(db);
        allNotifications
          .filter((n) => !n.read)
          .forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'notifications');
      }
    } else {
      setAllNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
    pushToast('success', 'All notifications marked as read.');
  }, [allNotifications, mode, pushToast]);

  const updateEmployeeRole = useCallback(
    async (uid: string, role: UserRole, visibilityScope: UserProfile['visibilityScope']) => {
      if (!currentUser || (currentUser.role !== 'Super Admin' && currentUser.role !== 'Admin')) {
        pushToast('error', 'Only administrators can change roles.');
        return;
      }
      const nowIso = new Date().toISOString();
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'users', uid), { role, visibilityScope, updatedAt: serverTimestamp() });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      } else {
        setEmployees((prev) =>
          prev.map((e) => (e.uid === uid ? { ...e, role, visibilityScope, updatedAt: nowIso } : e))
        );
      }
      await appendAuditLog('ROLE_UPDATED', 'User', uid, `Assigned role ${role} (${visibilityScope})`);
      pushToast('success', `Updated employee permissions to ${role}.`);
    },
    [appendAuditLog, currentUser, mode, pushToast]
  );

  const updateCompanySettings = useCallback(
    async (patch: Partial<CompanySettings>) => {
      const nowIso = new Date().toISOString();
      const next = { ...settings, ...patch, updatedAt: nowIso };
      setSettings(next);
      if (mode === 'firebase') {
        try {
          await setDoc(doc(db, 'settings', 'company'), {
            companyName: next.companyName,
            tagline: next.tagline,
            email: next.email,
            phone: next.phone,
            address: next.address,
            currency: next.currency,
            dateFormat: next.dateFormat,
            timeFormat: next.timeFormat,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'settings/company');
        }
      }
      pushToast('success', 'Company settings saved.');
    },
    [mode, pushToast, settings]
  );

  const updateMyProfile = useCallback(
    async (patch: { name: string; phone: string; department: string; designation: string }) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const updated = { ...currentUser, ...patch, updatedAt: nowIso };
      setCurrentUser(updated);
      setEmployees((prev) => prev.map((e) => (e.uid === currentUser.uid ? updated : e)));
      if (mode === 'firebase') {
        try {
          await updateDoc(doc(db, 'users', currentUser.uid), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
        }
      }
      pushToast('success', 'Profile updated.');
    },
    [currentUser, mode, pushToast]
  );

  // Offline Notes + Sync Queue processing with optimistic version checks
  const addOfflineNote: CrmContextValue['addOfflineNote'] = useCallback(
    async (note) => {
      const fullNote: OfflineNote = {
        ...note,
        id: makeSafeId('note'),
        createdAt: new Date().toISOString(),
        synced: false,
      };
      await saveOfflineNote(fullNote);
      await enqueueOfflineOperation({
        id: makeSafeId('sync'),
        idempotencyKey: `note-${fullNote.id}`,
        entityType: 'note',
        operation: 'create',
        payload: fullNote as unknown as Record<string, unknown>,
        status: 'pending',
        createdAt: fullNote.createdAt,
      });
      await refreshOfflineStores();
      pushToast('info', 'Offline note saved to local IndexedDB queue.');
    },
    [pushToast, refreshOfflineStores]
  );

  const processSyncQueue = useCallback(async () => {
    if (!effectiveOnline || isSyncing || !currentUser) return;
    const queue = dedupeSyncQueue(await getOfflineSyncQueue());
    const pending = queue.filter((q) => q.status === 'pending' || q.status === 'error');
    if (pending.length === 0) return;

    setIsSyncing(true);
    let syncedCount = 0;
    let conflictCount = 0;

    for (const item of pending) {
      await updateSyncQueueItem({ ...item, status: 'syncing' });
      try {
        if (item.entityType === 'task' && item.operation === 'create') {
          await createTask(item.payload as unknown as Omit<Task, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>);
          await removeSyncQueueItem(item.id);
          syncedCount++;
        } else if (item.entityType === 'task' && item.operation === 'update' && item.targetId) {
          const current = allTasks.find((t) => t.id === item.targetId);
          if (current && detectVersionConflict(item.expectedVersion, current.version)) {
            await updateSyncQueueItem({
              ...item,
              status: 'conflict',
              conflictDetails: `Server version (${current.version}) changed since offline edit (v${item.expectedVersion}).`,
            });
            conflictCount++;
          } else {
            await updateTask(item.targetId, item.payload as Partial<Task>);
            await removeSyncQueueItem(item.id);
            syncedCount++;
          }
        } else if (item.entityType === 'followup' && item.operation === 'create') {
          await createFollowUp(item.payload as unknown as Omit<FollowUp, 'id' | 'code' | 'ownerId' | 'version' | 'createdAt' | 'updatedAt'>);
          await removeSyncQueueItem(item.id);
          syncedCount++;
        } else if (item.entityType === 'followup' && item.operation === 'update' && item.targetId) {
          const current = allFollowUps.find((f) => f.id === item.targetId);
          if (current && detectVersionConflict(item.expectedVersion, current.version)) {
            await updateSyncQueueItem({
              ...item,
              status: 'conflict',
              conflictDetails: `Server version (${current.version}) changed since offline edit (v${item.expectedVersion}).`,
            });
            conflictCount++;
          } else {
            await updateFollowUp(item.targetId, item.payload as Partial<FollowUp>);
            await removeSyncQueueItem(item.id);
            syncedCount++;
          }
        } else if (item.entityType === 'note') {
          const notePayload = item.payload as unknown as OfflineNote;
          if (notePayload.relatedType !== 'General' && notePayload.relatedId) {
            await createActivity({
              activityType: 'General Discussion',
              relatedType: notePayload.relatedType,
              relatedId: notePayload.relatedId,
              relatedName: notePayload.relatedName,
              activityDate: getTodayIsoDate(),
              activityTime: new Date().toTimeString().slice(0, 5),
              description: `[Synced Offline Note] ${notePayload.content}`,
              outcome: 'Synced from offline storage',
              nextAction: '',
              nextFollowUpDate: '',
            });
          }
          await saveOfflineNote({ ...notePayload, synced: true });
          await removeSyncQueueItem(item.id);
          syncedCount++;
        }
      } catch {
        await updateSyncQueueItem({ ...item, status: 'error' });
      }
    }

    await refreshOfflineStores();
    setIsSyncing(false);
    if (syncedCount > 0) {
      pushToast('success', `Synchronized ${syncedCount} offline operation(s) to database.`);
    }
    if (conflictCount > 0) {
      pushToast('warning', `${conflictCount} conflict(s) detected. Review in Settings -> Offline Sync.`);
    }
  }, [allFollowUps, allTasks, createActivity, createFollowUp, createTask, currentUser, effectiveOnline, isSyncing, pushToast, refreshOfflineStores, updateFollowUp, updateTask]);

  // Automatically trigger sync when returning online
  useEffect(() => {
    if (effectiveOnline && (mode === 'firebase' || mode === 'demo') && syncQueue.some((i) => i.status === 'pending')) {
      void processSyncQueue();
    }
  }, [effectiveOnline, mode, syncQueue, processSyncQueue]);

  const resolveConflictKeepLocal = useCallback(
    async (itemId: string) => {
      const item = syncQueue.find((i) => i.id === itemId);
      if (!item || !item.targetId) return;
      if (item.entityType === 'task') {
        await updateTask(item.targetId, item.payload as Partial<Task>);
      } else if (item.entityType === 'followup') {
        await updateFollowUp(item.targetId, item.payload as Partial<FollowUp>);
      }
      await removeSyncQueueItem(itemId);
      await refreshOfflineStores();
      pushToast('success', 'Conflict resolved: applied local changes.');
    },
    [pushToast, refreshOfflineStores, syncQueue, updateFollowUp, updateTask]
  );

  const resolveConflictDiscardLocal = useCallback(
    async (itemId: string) => {
      await removeSyncQueueItem(itemId);
      await refreshOfflineStores();
      pushToast('info', 'Conflict resolved: kept server version and discarded local edit.');
    },
    [pushToast, refreshOfflineStores]
  );

  // Allow first-time cloud admin to populate starter records into Firestore cleanly
  const seedCloudSampleData = useCallback(async () => {
    if (mode !== 'firebase' || !currentUser) return;
    const seed = createInitialSeedData(currentUser.uid, currentUser.name, currentUser.email);
    try {
      const batch = writeBatch(db);
      for (const lead of seed.leads) {
        batch.set(doc(db, 'leads', lead.id), {
          ...lead,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const client of seed.clients) {
        batch.set(doc(db, 'clients', client.id), {
          ...client,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const fu of seed.followUps) {
        batch.set(doc(db, 'followups', fu.id), {
          ...fu,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const t of seed.tasks) {
        batch.set(doc(db, 'tasks', t.id), {
          ...t,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const a of seed.activities) {
        batch.set(doc(db, 'activities', a.id), {
          ...a,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          createdByName: currentUser.name,
          createdAt: serverTimestamp(),
        });
      }
      for (const m of seed.meetings) {
        batch.set(doc(db, 'meetings', m.id), {
          ...m,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const o of seed.opportunities) {
        batch.set(doc(db, 'opportunities', o.id), {
          ...o,
          ownerId: currentUser.uid,
          assignedToUid: currentUser.uid,
          assignedToName: currentUser.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      pushToast('success', 'Loaded sample CRM records into your Cloud Firestore database.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [currentUser, mode, pushToast]);

  // Apply visibility filters consistently
  const leads = useMemo(
    () => filterRecordsByVisibility(allLeads, currentUser, employees),
    [allLeads, currentUser, employees]
  );
  const clients = useMemo(
    () => filterRecordsByVisibility(allClients, currentUser, employees),
    [allClients, currentUser, employees]
  );
  const contacts = useMemo(
    () => filterRecordsByVisibility(allContacts, currentUser, employees),
    [allContacts, currentUser, employees]
  );
  const followUps = useMemo(
    () => filterRecordsByVisibility(allFollowUps, currentUser, employees),
    [allFollowUps, currentUser, employees]
  );
  const tasks = useMemo(
    () => filterRecordsByVisibility(allTasks, currentUser, employees),
    [allTasks, currentUser, employees]
  );
  const activities = useMemo(
    () =>
      filterRecordsByVisibility(allActivities, currentUser, employees).sort((a, b) =>
        `${b.activityDate} ${b.activityTime}`.localeCompare(`${a.activityDate} ${a.activityTime}`)
      ),
    [allActivities, currentUser, employees]
  );
  const meetings = useMemo(
    () => filterRecordsByVisibility(allMeetings, currentUser, employees),
    [allMeetings, currentUser, employees]
  );
  const opportunities = useMemo(
    () => filterRecordsByVisibility(allOpportunities, currentUser, employees),
    [allOpportunities, currentUser, employees]
  );
  const documents = useMemo(
    () => filterRecordsByVisibility(allDocuments, currentUser, employees),
    [allDocuments, currentUser, employees]
  );
  const notifications = useMemo(
    () =>
      allNotifications
        .filter((n) => !currentUser || currentUser.role === 'Super Admin' || n.recipientUid === currentUser.uid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allNotifications, currentUser]
  );

  const value: CrmContextValue = {
    mode,
    firebaseUser,
    currentUser,
    isOnline,
    simulateOffline,
    setSimulateOffline,
    effectiveOnline,
    theme,
    toggleTheme,
    toasts,
    pushToast,
    dismissToast,
    signInWithGoogle,
    enterDemoWorkspace,
    logout,
    switchDemoRole,
    hasPermission,
    employees,
    leads,
    clients,
    contacts,
    followUps,
    tasks,
    activities,
    meetings,
    opportunities,
    documents,
    notifications,
    auditLogs,
    settings,
    syncQueue,
    offlineNotes,
    isSyncing,
    processSyncQueue,
    resolveConflictKeepLocal,
    resolveConflictDiscardLocal,
    addOfflineNote,
    createLead,
    updateLead,
    deleteLead,
    convertLeadToClient,
    createClient,
    updateClient,
    deleteClient,
    createContact,
    setPrimaryContact,
    deleteContact,
    createFollowUp,
    updateFollowUp,
    deleteFollowUp,
    createTask,
    updateTask,
    deleteTask,
    createActivity,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    createOpportunity,
    updateOpportunity,
    createDocument,
    deleteDocument,
    markNotificationRead,
    markAllNotificationsRead,
    updateEmployeeRole,
    updateCompanySettings,
    updateMyProfile,
    seedCloudSampleData,
  };

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
};

export function useCrm() {
  const ctx = useContext(CrmContext);
  if (!ctx) throw new Error('useCrm must be used inside CrmProvider');
  return ctx;
}
