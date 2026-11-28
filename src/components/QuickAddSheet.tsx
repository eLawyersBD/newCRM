import React, { useState } from 'react';
import {
  Activity as ActivityIcon,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  UserPlus,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import {
  ACTIVITY_TYPES,
  CLIENT_TYPES,
  LEAD_SOURCES,
  MEETING_TYPES,
  PRIORITIES,
  REMINDER_OPTIONS,
  type QuickAddType,
} from '../types/crm';
import { getTodayIsoDate } from '../utils/crmLogic';
import { VoiceInputButton } from './VoiceInputButton';

interface QuickAddSheetProps {
  open: boolean;
  initialType?: QuickAddType | null;
  onClose: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({ open, initialType = null, onClose }) => {
  const {
    currentUser,
    employees,
    leads,
    clients,
    createLead,
    createClient,
    createTask,
    createFollowUp,
    createMeeting,
    createActivity,
    hasPermission,
  } = useCrm();

  const [selectedType, setSelectedType] = useState<QuickAddType | null>(initialType);
  const [error, setError] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync initialType when sheet opens
  React.useEffect(() => {
    if (open) {
      setSelectedType(initialType);
      setError('');
      setDuplicateWarning(null);
    }
  }, [open, initialType]);

  const today = getTodayIsoDate();

  // Shared form fields
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [leadSource, setLeadSource] = useState<string>(LEAD_SOURCES[0]);
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>('Medium');
  const [estimatedValue, setEstimatedValue] = useState('15000');
  const [clientType, setClientType] = useState<(typeof CLIENT_TYPES)[number]>('Corporate');
  const [relatedType, setRelatedType] = useState<'Lead' | 'Client'>('Lead');
  const [relatedId, setRelatedId] = useState('');
  const [dateVal, setDateVal] = useState(today);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [followUpType, setFollowUpType] = useState('Phone Call');
  const [reminderOption, setReminderOption] = useState<(typeof REMINDER_OPTIONS)[number]>('30 Minutes Before');
  const [activityType, setActivityType] = useState<string>(ACTIVITY_TYPES[1]);
  const [meetingType, setMeetingType] = useState<(typeof MEETING_TYPES)[number]>('Online Video');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [outcome, setOutcome] = useState('');
  const [assignedToUid, setAssignedToUid] = useState(currentUser?.uid || '');

  if (!open) return null;

  const resetFields = () => {
    setName('');
    setCompanyName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setNotes('');
    setOutcome('');
    setLocation('');
    setError('');
    setDuplicateWarning(null);
  };

  const resolveAssignee = () => {
    const uid = assignedToUid || currentUser?.uid || 'demo-super-admin';
    const emp = employees.find((e) => e.uid === uid) || currentUser;
    return { uid, name: emp?.name || 'Assigned User' };
  };

  const resolveRelated = () => {
    if (relatedType === 'Lead') {
      const target = leads.find((l) => l.id === relatedId) || leads[0];
      return { id: target?.id || '', name: target?.leadName || 'General' };
    }
    const target = clients.find((c) => c.id === relatedId) || clients[0];
    return { id: target?.id || '', name: target?.clientName || 'General' };
  };

  const handleSubmit = async (e: React.FormEvent, allowDuplicate = false) => {
    e.preventDefault();
    if (!hasPermission('create')) {
      setError('Your role does not permit creating records.');
      return;
    }
    setError('');
    setSubmitting(true);
    const assignee = resolveAssignee();

    try {
      if (selectedType === 'lead') {
        if (!name.trim()) {
          setError('Lead Name is required.');
          setSubmitting(false);
          return;
        }
        const res = await createLead(
          {
            leadName: name.trim(),
            companyName: companyName.trim(),
            contactPerson: contactPerson.trim(),
            phone: phone.trim(),
            altPhone: '',
            email: email.trim(),
            whatsapp: phone.trim(),
            website: '',
            address: '',
            country: '',
            city: '',
            industry: '',
            leadSource,
            leadCategory: 'Commercial',
            interestedProduct: '',
            status: 'New',
            priority,
            estimatedValue: Number(estimatedValue) || 0,
            assignedToUid: assignee.uid,
            assignedToName: assignee.name,
            description: notes.trim(),
            notes: '',
            nextFollowUpDate: dateVal,
          },
          allowDuplicate
        );
        if (!res.ok && res.duplicate) {
          setDuplicateWarning(
            `Possible duplicate detected: ${res.duplicate.leadName} (${res.duplicate.code}) matches this email or phone.`
          );
          setSubmitting(false);
          return;
        }
        if (!res.ok) {
          setError(res.error || 'Failed to create lead.');
          setSubmitting(false);
          return;
        }
      } else if (selectedType === 'client') {
        if (!name.trim()) {
          setError('Client Name is required.');
          setSubmitting(false);
          return;
        }
        await createClient({
          clientName: name.trim(),
          companyName: companyName.trim() || name.trim(),
          clientType,
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          altPhone: '',
          email: email.trim(),
          whatsapp: phone.trim(),
          website: '',
          billingAddress: '',
          officeAddress: '',
          country: '',
          city: '',
          industry: '',
          tin: '',
          binVat: '',
          clientCategory: 'Standard',
          status: 'Active',
          assignedToUid: assignee.uid,
          assignedToName: assignee.name,
          registrationDate: today,
          notes: notes.trim(),
        });
      } else if (selectedType === 'task') {
        if (!name.trim()) {
          setError('Task Title is required.');
          setSubmitting(false);
          return;
        }
        const rel = resolveRelated();
        await createTask({
          title: name.trim(),
          description: notes.trim(),
          relatedType: rel.id ? relatedType : 'General',
          relatedId: rel.id,
          relatedName: rel.name,
          assignedToUid: assignee.uid,
          assignedToName: assignee.name,
          startDate: today,
          dueDate: dateVal || today,
          priority,
          status: 'To Do',
          completionDate: '',
          completionNotes: '',
        });
      } else if (selectedType === 'followup') {
        const rel = resolveRelated();
        if (!rel.id) {
          setError('Please create a Lead or Client first before scheduling a follow-up.');
          setSubmitting(false);
          return;
        }
        await createFollowUp({
          relatedType,
          relatedId: rel.id,
          relatedName: rel.name,
          followUpType,
          followUpDate: dateVal || today,
          followUpTime: startTime || '10:00',
          assignedToUid: assignee.uid,
          assignedToName: assignee.name,
          previousDiscussion: '',
          description: notes.trim(),
          nextAction: outcome.trim() || 'Follow up on discussion',
          reminderOption,
          status: 'Pending',
        });
      } else if (selectedType === 'meeting') {
        if (!name.trim()) {
          setError('Meeting Title is required.');
          setSubmitting(false);
          return;
        }
        const rel = resolveRelated();
        await createMeeting({
          title: name.trim(),
          relatedType: rel.id ? relatedType : 'Internal',
          relatedId: rel.id,
          relatedName: rel.name,
          meetingType,
          meetingDate: dateVal || today,
          startTime,
          endTime,
          location: location.trim(),
          meetingLink: '',
          participants: contactPerson.trim(),
          assignedToUid: assignee.uid,
          assignedToName: assignee.name,
          agenda: notes.trim(),
          minutes: '',
          outcome: '',
          nextMeetingDate: '',
          status: 'Upcoming',
        });
      } else if (selectedType === 'activity') {
        const rel = resolveRelated();
        if (!rel.id) {
          setError('Select a related Lead or Client.');
          setSubmitting(false);
          return;
        }
        if (!notes.trim()) {
          setError('Activity description is required.');
          setSubmitting(false);
          return;
        }
        await createActivity({
          activityType,
          relatedType,
          relatedId: rel.id,
          relatedName: rel.name,
          activityDate: dateVal || today,
          activityTime: startTime || '10:00',
          description: notes.trim(),
          outcome: outcome.trim(),
          nextAction: '',
          nextFollowUpDate: '',
        });
      }

      resetFields();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const quickItems: { type: QuickAddType; label: string; desc: string; icon: React.ReactNode }[] = [
    { type: 'lead', label: 'New Lead', desc: 'Capture prospect & pipeline value', icon: <UserPlus className="h-5 w-5" /> },
    { type: 'client', label: 'New Client', desc: 'Register corporate or individual account', icon: <Building2 className="h-5 w-5" /> },
    { type: 'task', label: 'New Task', desc: 'Assign action item with due date', icon: <CheckSquare className="h-5 w-5" /> },
    { type: 'followup', label: 'New Follow-up', desc: 'Schedule call or check-in reminder', icon: <Clock className="h-5 w-5" /> },
    { type: 'meeting', label: 'New Meeting', desc: 'Book video, office, or site meeting', icon: <Calendar className="h-5 w-5" /> },
    { type: 'activity', label: 'New Activity', desc: 'Log call, email, or WhatsApp note', icon: <ActivityIcon className="h-5 w-5" /> },
  ];

  const relatedOptions = relatedType === 'Lead' ? leads : clients;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
          <div>
            <h2 id="quick-add-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              {selectedType ? `Create ${selectedType.charAt(0).toUpperCase() + selectedType.slice(1)}` : 'Quick Add'}
            </h2>
            {selectedType && (
              <button
                type="button"
                onClick={() => {
                  setSelectedType(null);
                  setError('');
                  setDuplicateWarning(null);
                }}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline mt-0.5"
              >
                Change record type
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Add"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!selectedType ? (
          <div className="p-5 grid grid-cols-2 gap-3">
            {quickItems.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => {
                  resetFields();
                  setSelectedType(item.type);
                }}
                className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-left hover:border-blue-600 dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors min-h-[96px]"
              >
                <div className="text-blue-700 dark:text-blue-400">{item.icon}</div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e, false)} className="p-5 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
            {duplicateWarning && (
              <div role="alert" className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2">
                <p className="text-xs font-medium text-amber-800 dark:text-amber-200">{duplicateWarning}</p>
                <button
                  type="button"
                  onClick={(e) => void handleSubmit(e, true)}
                  className="text-xs font-semibold text-amber-900 dark:text-amber-100 underline"
                >
                  Save anyway as new record
                </button>
              </div>
            )}

            {(selectedType === 'lead' || selectedType === 'client' || selectedType === 'task' || selectedType === 'meeting') && (
              <div>
                <label htmlFor="qa-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {selectedType === 'lead'
                    ? 'Lead Name *'
                    : selectedType === 'client'
                      ? 'Client Name *'
                      : selectedType === 'task'
                        ? 'Task Title *'
                        : 'Meeting Title *'}
                </label>
                <input
                  id="qa-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={selectedType === 'lead' ? 'e.g. Summit Cold Logistics' : 'Enter title'}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {(selectedType === 'lead' || selectedType === 'client') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qa-company" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Company Name
                  </label>
                  <input
                    id="qa-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="qa-contact" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Contact Person
                  </label>
                  <input
                    id="qa-contact"
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="qa-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    id="qa-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 010 2000"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="qa-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    id="qa-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contact@company.com"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
              </div>
            )}

            {selectedType === 'lead' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="qa-source" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lead Source
                  </label>
                  <select
                    id="qa-source"
                    value={leadSource}
                    onChange={(e) => setLeadSource(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qa-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    id="qa-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as (typeof PRIORITIES)[number])}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qa-val" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Est. Value
                  </label>
                  <input
                    id="qa-val"
                    type="number"
                    min="0"
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
            )}

            {selectedType === 'client' && (
              <div>
                <label htmlFor="qa-ctype" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Client Type
                </label>
                <select
                  id="qa-ctype"
                  value={clientType}
                  onChange={(e) => setClientType(e.target.value as (typeof CLIENT_TYPES)[number])}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                >
                  {CLIENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}

            {(selectedType === 'task' || selectedType === 'followup' || selectedType === 'meeting' || selectedType === 'activity') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qa-reltype" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Related To
                  </label>
                  <select
                    id="qa-reltype"
                    value={relatedType}
                    onChange={(e) => {
                      setRelatedType(e.target.value as 'Lead' | 'Client');
                      setRelatedId('');
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    <option value="Lead">Lead</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="qa-relid" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Select {relatedType}
                  </label>
                  <select
                    id="qa-relid"
                    value={relatedId || relatedOptions[0]?.id || ''}
                    onChange={(e) => setRelatedId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {relatedOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} — {'leadName' in item ? item.leadName : item.clientName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {selectedType === 'followup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qa-futype" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Follow-up Type
                  </label>
                  <input
                    id="qa-futype"
                    type="text"
                    value={followUpType}
                    onChange={(e) => setFollowUpType(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="qa-rem" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reminder
                  </label>
                  <select
                    id="qa-rem"
                    value={reminderOption}
                    onChange={(e) => setReminderOption(e.target.value as (typeof REMINDER_OPTIONS)[number])}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {REMINDER_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {selectedType === 'activity' && (
              <div>
                <label htmlFor="qa-acttype" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Activity Type
                </label>
                <select
                  id="qa-acttype"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                >
                  {ACTIVITY_TYPES.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
            )}

            {selectedType === 'meeting' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qa-mtype" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Meeting Type
                  </label>
                  <select
                    id="qa-mtype"
                    value={meetingType}
                    onChange={(e) => setMeetingType(e.target.value as (typeof MEETING_TYPES)[number])}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {MEETING_TYPES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qa-loc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location / Room
                  </label>
                  <input
                    id="qa-loc"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Google Meet or Office Room"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="qa-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {selectedType === 'task' ? 'Due Date' : 'Date'}
                </label>
                <input
                  id="qa-date"
                  type="date"
                  value={dateVal}
                  onChange={(e) => setDateVal(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                />
              </div>
              {(selectedType === 'followup' || selectedType === 'meeting' || selectedType === 'activity') && (
                <div>
                  <label htmlFor="qa-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {selectedType === 'meeting' ? 'Start Time' : 'Time'}
                  </label>
                  <input
                    id="qa-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
              )}
              {selectedType === 'meeting' && (
                <div>
                  <label htmlFor="qa-endtime" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    id="qa-endtime"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  />
                </div>
              )}
              {selectedType === 'task' && (
                <div>
                  <label htmlFor="qa-tprio" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    id="qa-tprio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as (typeof PRIORITIES)[number])}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="qa-assign" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Employee
                </label>
                <select
                  id="qa-assign"
                  value={assignedToUid || currentUser?.uid || ''}
                  onChange={(e) => setAssignedToUid(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                >
                  {employees.map((emp) => (
                    <option key={emp.uid} value={emp.uid}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="qa-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {selectedType === 'meeting' ? 'Agenda' : 'Description / Notes'}
                </label>
                <VoiceInputButton
                  onTranscript={(t) => setNotes((prev) => (prev ? `${prev} ${t}` : t))}
                  label="Dictate notes"
                />
              </div>
              <textarea
                id="qa-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add details..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {(selectedType === 'followup' || selectedType === 'activity') && (
              <div>
                <label htmlFor="qa-outcome" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {selectedType === 'followup' ? 'Next Action' : 'Outcome'}
                </label>
                <input
                  id="qa-outcome"
                  type="text"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                {submitting ? 'Saving...' : 'Save Record'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
