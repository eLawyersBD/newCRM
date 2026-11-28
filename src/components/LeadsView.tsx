import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightCircle,
  CheckCircle2,
  Edit3,
  LayoutGrid,
  List,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import {
  CLIENT_TYPES,
  LEAD_STATUSES,
  PRIORITIES,
  type ClientType,
  type Lead,
  type LeadStatus,
  type Priority,
} from '../types/crm';
import {
  buildMailtoHref,
  buildTelHref,
  buildWhatsAppHref,
  formatCurrency,
  getTodayIsoDate,
  sanitizeHttpUrl,
  validateAttachmentFile,
} from '../utils/crmLogic';
import { ConfirmDialog } from './ConfirmDialog';
import { VoiceInputButton } from './VoiceInputButton';

const PAGE_SIZE = 8;

const emptyLeadForm = (uid: string, name: string) => ({
  leadName: '',
  companyName: '',
  contactPerson: '',
  phone: '',
  altPhone: '',
  email: '',
  whatsapp: '',
  website: '',
  address: '',
  country: '',
  city: '',
  industry: '',
  leadSource: 'Website',
  leadCategory: 'Commercial',
  interestedProduct: '',
  status: 'New' as LeadStatus,
  priority: 'Medium' as Priority,
  estimatedValue: 0,
  assignedToUid: uid,
  assignedToName: name,
  description: '',
  notes: '',
  nextFollowUpDate: getTodayIsoDate(),
});

export const LeadsView: React.FC<{ onNavigateClients?: () => void }> = ({ onNavigateClients }) => {
  const {
    currentUser,
    employees,
    leads,
    activities,
    followUps,
    documents,
    settings,
    hasPermission,
    createLead,
    updateLead,
    deleteLead,
    convertLeadToClient,
    createActivity,
    createFollowUp,
    createDocument,
    pushToast,
  } = useCrm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'value' | 'followup'>('newest');
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');
  const [page, setPage] = useState(1);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState(() =>
    emptyLeadForm(currentUser?.uid || '', currentUser?.name || '')
  );
  const [formError, setFormError] = useState('');
  const [duplicateLead, setDuplicateLead] = useState<Lead | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [convertTarget, setConvertTarget] = useState<Lead | null>(null);
  const [convertClientType, setConvertClientType] = useState<ClientType>('Corporate');

  // Detail inline actions
  const [noteInput, setNoteInput] = useState('');
  const [quickFuDate, setQuickFuDate] = useState(getTodayIsoDate());
  const [quickFuTime, setQuickFuTime] = useState('11:00');
  const [quickFuDesc, setQuickFuDesc] = useState('');

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((l) => {
        if (statusFilter !== 'All' && l.status !== statusFilter) return false;
        if (sourceFilter !== 'All' && l.leadSource !== sourceFilter) return false;
        if (priorityFilter !== 'All' && l.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          l.leadName.toLowerCase().includes(q) ||
          l.companyName.toLowerCase().includes(q) ||
          l.contactPerson.toLowerCase().includes(q) ||
          l.code.toLowerCase().includes(q) ||
          l.email.toLowerCase().includes(q) ||
          l.phone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'value') return b.estimatedValue - a.estimatedValue;
        if (sortBy === 'followup') return (a.nextFollowUpDate || '9999').localeCompare(b.nextFollowUpDate || '9999');
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [leads, search, statusFilter, sourceFilter, priorityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const pagedLeads = filteredLeads.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const openCreateModal = () => {
    setEditingLead(null);
    setForm(emptyLeadForm(currentUser?.uid || '', currentUser?.name || ''));
    setFormError('');
    setDuplicateLead(null);
    setModalOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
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
    });
    setFormError('');
    setDuplicateLead(null);
    setModalOpen(true);
  };

  const handleSaveLead = async (e: React.FormEvent, allowDuplicate = false) => {
    e.preventDefault();
    if (!form.leadName.trim()) {
      setFormError('Lead Name is required.');
      return;
    }
    const assignee = employees.find((emp) => emp.uid === form.assignedToUid);
    const payload = {
      ...form,
      leadName: form.leadName.trim(),
      assignedToName: assignee?.name || form.assignedToName || currentUser?.name || '',
      estimatedValue: Number(form.estimatedValue) || 0,
    };

    if (editingLead) {
      await updateLead(editingLead.id, payload);
      setModalOpen(false);
    } else {
      const res = await createLead(payload, allowDuplicate);
      if (!res.ok && res.duplicate) {
        setDuplicateLead(res.duplicate);
        return;
      }
      if (!res.ok) {
        setFormError(res.error || 'Could not create lead.');
        return;
      }
      setModalOpen(false);
    }
  };

  const handleConfirmConvert = async () => {
    if (!convertTarget) return;
    const createdClient = await convertLeadToClient(convertTarget.id, convertClientType);
    setConvertTarget(null);
    if (createdClient && onNavigateClients) {
      setSelectedLeadId(null);
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>, lead: Lead) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateAttachmentFile(file);
    if (validationErr) {
      pushToast('error', validationErr);
      return;
    }
    await createDocument({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      relatedType: 'Lead',
      relatedId: lead.id,
      relatedName: lead.leadName,
      category: 'Lead Attachment',
      notes: `Attached to ${lead.code}`,
    });
    e.target.value = '';
  };

  // --- Lead Detail View ---
  if (selectedLead) {
    const leadActivities = activities.filter(
      (a) => a.relatedType === 'Lead' && a.relatedId === selectedLead.id
    );
    const leadFollowUps = followUps.filter(
      (f) => f.relatedType === 'Lead' && f.relatedId === selectedLead.id
    );
    const leadDocs = documents.filter(
      (d) => d.relatedType === 'Lead' && d.relatedId === selectedLead.id
    );
    const telHref = buildTelHref(selectedLead.phone);
    const waHref = buildWhatsAppHref(selectedLead.whatsapp || selectedLead.phone);
    const mailHref = buildMailtoHref(selectedLead.email, `Follow-up: ${selectedLead.leadName}`);
    const webHref = sanitizeHttpUrl(selectedLead.website);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedLeadId(null)}
            className="min-h-[40px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Leads</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('edit') && selectedLead.status !== 'Converted' && (
              <button
                type="button"
                onClick={() => setConvertTarget(selectedLead)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <ArrowRightCircle className="h-4 w-4" />
                <span>Convert to Client</span>
              </button>
            )}
            {hasPermission('edit') && (
              <button
                type="button"
                onClick={() => openEditModal(selectedLead)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            )}
            {hasPermission('delete') && (
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedLead)}
                aria-label={`Delete lead ${selectedLead.leadName}`}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        {/* Header summary */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 tabular-nums">
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{selectedLead.code}</span>
                <span aria-hidden="true">·</span>
                <span className={selectedLead.status === 'Converted' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-blue-700 dark:text-blue-400'}>
                  {selectedLead.status}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedLead.priority} Priority</span>
                <span aria-hidden="true">·</span>
                <span>Source: {selectedLead.leadSource}</span>
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {selectedLead.leadName}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {selectedLead.companyName || 'Individual Prospect'} {selectedLead.contactPerson ? `· Contact: ${selectedLead.contactPerson}` : ''}
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Value</p>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(selectedLead.estimatedValue, settings.currency)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Owner: {selectedLead.assignedToName}
              </p>
            </div>
          </div>

          {/* One-Tap Mobile Actions */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            {telHref && (
              <a
                href={telHref}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Phone className="h-4 w-4" />
                <span>Call Lead</span>
              </a>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Open WhatsApp</span>
              </a>
            )}
            {mailHref && (
              <a
                href={mailHref}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Mail className="h-4 w-4" />
                <span>Send Email</span>
              </a>
            )}
            {hasPermission('edit') && selectedLead.status !== 'Converted' && (
              <select
                aria-label="Update lead status"
                value={selectedLead.status}
                onChange={(e) => void updateLead(selectedLead.id, { status: e.target.value as LeadStatus })}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-medium"
              >
                {LEAD_STATUSES.filter((s) => s !== 'Converted').map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Details Column */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Lead Information</h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">{selectedLead.phone || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-0.5 font-medium break-all">{selectedLead.email || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Industry</dt>
                  <dd className="mt-0.5 font-medium">{selectedLead.industry || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Category</dt>
                  <dd className="mt-0.5 font-medium">{selectedLead.leadCategory || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Location</dt>
                  <dd className="mt-0.5 font-medium">{[selectedLead.city, selectedLead.country].filter(Boolean).join(', ') || '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Next Follow-up</dt>
                  <dd className="mt-0.5 font-mono tabular-nums">{selectedLead.nextFollowUpDate || '—'}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500">Interested Product / Service</dt>
                  <dd className="mt-0.5 font-medium">{selectedLead.interestedProduct || '—'}</dd>
                </div>
                {webHref && (
                  <div className="col-span-2">
                    <dt className="text-slate-500">Website</dt>
                    <dd className="mt-0.5">
                      <a href={webHref} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-400 hover:underline break-all">
                        {webHref}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
              {selectedLead.description && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-xs text-slate-500 mb-1">Description</p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedLead.description}</p>
                </div>
              )}
            </section>

            {/* Attachments */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Documents ({leadDocs.length})
                </h3>
                {hasPermission('create') && (
                  <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline">
                    <Paperclip className="h-3.5 w-3.5" />
                    <span>Attach File</span>
                    <input type="file" className="hidden" onChange={(e) => void handleAttachFile(e, selectedLead)} />
                  </label>
                )}
              </div>
              {leadDocs.length === 0 ? (
                <p className="text-xs text-slate-500">No documents attached yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {leadDocs.map((d) => (
                    <li key={d.id} className="py-2.5 text-xs flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{d.fileName}</span>
                      <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                        {(d.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Activity Timeline + Quick Note + Quick Follow-up */}
          <div className="lg:col-span-7 space-y-5">
            {hasPermission('create') && (
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Log Note or Schedule Follow-up</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="lead-note-input" className="text-xs text-slate-500">Add Timeline Note</label>
                    <VoiceInputButton onTranscript={(t) => setNoteInput((p) => (p ? `${p} ${t}` : t))} />
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="lead-note-input"
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Record call summary or prospect feedback..."
                      className="flex-1 min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!noteInput.trim()) return;
                        await createActivity({
                          activityType: 'General Discussion',
                          relatedType: 'Lead',
                          relatedId: selectedLead.id,
                          relatedName: selectedLead.leadName,
                          activityDate: getTodayIsoDate(),
                          activityTime: new Date().toTimeString().slice(0, 5),
                          description: noteInput.trim(),
                          outcome: '',
                          nextAction: '',
                          nextFollowUpDate: '',
                        });
                        setNoteInput('');
                      }}
                      className="min-h-[42px] rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Add Note
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    aria-label="Follow-up date"
                    type="date"
                    value={quickFuDate}
                    onChange={(e) => setQuickFuDate(e.target.value)}
                    className="sm:col-span-3 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                  />
                  <input
                    aria-label="Follow-up time"
                    type="time"
                    value={quickFuTime}
                    onChange={(e) => setQuickFuTime(e.target.value)}
                    className="sm:col-span-2 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                  />
                  <input
                    aria-label="Follow-up description"
                    type="text"
                    value={quickFuDesc}
                    onChange={(e) => setQuickFuDesc(e.target.value)}
                    placeholder="Next follow-up action..."
                    className="sm:col-span-5 min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!quickFuDesc.trim()) return;
                      await createFollowUp({
                        relatedType: 'Lead',
                        relatedId: selectedLead.id,
                        relatedName: selectedLead.leadName,
                        followUpType: 'Follow-up Call',
                        followUpDate: quickFuDate,
                        followUpTime: quickFuTime,
                        assignedToUid: selectedLead.assignedToUid,
                        assignedToName: selectedLead.assignedToName,
                        previousDiscussion: '',
                        description: quickFuDesc.trim(),
                        nextAction: quickFuDesc.trim(),
                        reminderOption: '30 Minutes Before',
                        status: 'Pending',
                      });
                      setQuickFuDesc('');
                    }}
                    className="sm:col-span-2 min-h-[40px] rounded-lg border border-blue-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-semibold whitespace-nowrap"
                  >
                    Schedule
                  </button>
                </div>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
                Lead Activity &amp; Follow-up Timeline ({leadActivities.length + leadFollowUps.length})
              </h3>
              {leadActivities.length === 0 && leadFollowUps.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No timeline entries yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {leadFollowUps.map((f) => (
                    <li key={f.id} className="py-3 text-xs space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Follow-up ({f.status}) · {f.followUpType}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{f.description || f.nextAction}</p>
                      <p className="text-slate-400 font-mono tabular-nums">{f.code} · {f.followUpDate} {f.followUpTime}</p>
                    </li>
                  ))}
                  {leadActivities.map((a) => (
                    <li key={a.id} className="py-3 text-xs space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {a.activityType} · {a.createdByName}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{a.description}</p>
                      {a.outcome && <p className="text-slate-500">Outcome: {a.outcome}</p>}
                      <p className="text-slate-400 font-mono tabular-nums">{a.code} · {a.activityDate} {a.activityTime}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Convert Modal */}
        {convertTarget && (
          <div role="dialog" aria-modal="true" aria-labelledby="convert-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
              <h3 id="convert-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                Convert Lead to Client
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Atomically convert <strong>{convertTarget.leadName}</strong> ({convertTarget.code}) into an active Client record with a primary contact and preserved lead history.
              </p>
              <div>
                <label htmlFor="convert-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Client Type
                </label>
                <select
                  id="convert-type"
                  value={convertClientType}
                  onChange={(e) => setConvertClientType(e.target.value as ClientType)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
                >
                  {CLIENT_TYPES.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertTarget(null)}
                  className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmConvert()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-sm font-semibold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Conversion
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Lead"
          description={`Permanently delete ${deleteTarget?.leadName} (${deleteTarget?.code})?`}
          confirmLabel="Delete Lead"
          destructive
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            if (deleteTarget) {
              await deleteLead(deleteTarget.id);
              setDeleteTarget(null);
              setSelectedLeadId(null);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search leads"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search leads by name, ID, phone, email..."
            className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              aria-label="Card view"
              onClick={() => setViewMode('card')}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md ${
                viewMode === 'card' ? 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400' : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md ${
                viewMode === 'list' ? 'bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400' : 'text-slate-500'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {hasPermission('create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>New Lead</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <select
          aria-label="Filter by lead status"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
        >
          <option value="All">All Statuses</option>
          {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          aria-label="Filter by lead source"
          value={sourceFilter}
          onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}
          className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
        >
          <option value="All">All Sources</option>
          {settings.leadSources.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
          className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
        >
          <option value="All">All Priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select
          aria-label="Sort leads"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'value' | 'followup')}
          className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
        >
          <option value="newest">Sort: Newest</option>
          <option value="value">Sort: Highest Value</option>
          <option value="followup">Sort: Next Follow-up</option>
        </select>
      </div>

      {/* Results */}
      {pagedLeads.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No leads match your current filter.</p>
          {hasPermission('create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Create First Lead
            </button>
          )}
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pagedLeads.map((lead) => {
            const tel = buildTelHref(lead.phone);
            const wa = buildWhatsAppHref(lead.whatsapp || lead.phone);
            return (
              <article
                key={lead.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-blue-500 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="text-left group min-w-0"
                    >
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                        {lead.leadName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {lead.companyName || lead.contactPerson || 'Direct Prospect'}
                      </p>
                    </button>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                      {formatCurrency(lead.estimatedValue, settings.currency)}
                    </span>
                  </div>

                  {/* Zero-Pill Unboxed Metadata */}
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-1 tabular-nums">
                    <span className="font-mono text-slate-700 dark:text-slate-300">{lead.code}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        lead.status === 'Converted'
                          ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                          : lead.status === 'Lost'
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'font-semibold text-blue-700 dark:text-blue-400'
                      }
                    >
                      {lead.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lead.priority}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lead.leadSource}</span>
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {lead.assignedToName} {lead.nextFollowUpDate ? `· Next ${lead.nextFollowUpDate}` : ''}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {tel && (
                      <a href={tel} aria-label={`Call ${lead.leadName}`} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${lead.leadName}`} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Open
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">ID</th>
                <th className="py-3 px-4 font-medium">Lead / Company</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Source</th>
                <th className="py-3 px-4 font-medium">Owner</th>
                <th className="py-3 px-4 font-medium text-right">Est. Value</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pagedLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 font-mono text-xs tabular-nums">{lead.code}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{lead.leadName}</div>
                    <div className="text-xs text-slate-500">{lead.contactPerson || lead.companyName}</div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">{lead.status}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">{lead.leadSource}</td>
                  <td className="py-3 px-4 text-xs">{lead.assignedToName}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {formatCurrency(lead.estimatedValue, settings.currency)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredLeads.length)} of {filteredLeads.length}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Lead Modal */}
      {modalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="lead-modal-title" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h2 id="lead-modal-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingLead ? `Edit Lead (${editingLead.code})` : 'Create New Lead'}
              </h2>
              <button type="button" aria-label="Close modal" onClick={() => setModalOpen(false)} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveLead(e, false)} className="p-5 space-y-4">
              {formError && (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}
              {duplicateLead && (
                <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2">
                  <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
                    Duplicate Lead Warning: <strong>{duplicateLead.leadName}</strong> ({duplicateLead.code}) already uses this email or phone.
                  </p>
                  <button
                    type="button"
                    onClick={(e) => void handleSaveLead(e, true)}
                    className="text-xs font-semibold text-amber-900 dark:text-amber-100 underline"
                  >
                    Create anyway
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lead-name" className="block text-xs font-medium mb-1">Lead Name *</label>
                  <input id="lead-name" type="text" value={form.leadName} onChange={(e) => setForm({ ...form, leadName: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-company" className="block text-xs font-medium mb-1">Company Name</label>
                  <input id="lead-company" type="text" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-person" className="block text-xs font-medium mb-1">Contact Person</label>
                  <input id="lead-person" type="text" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-phone" className="block text-xs font-medium mb-1">Phone Number</label>
                  <input id="lead-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-email" className="block text-xs font-medium mb-1">Email Address</label>
                  <input id="lead-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-wa" className="block text-xs font-medium mb-1">WhatsApp Number</label>
                  <input id="lead-wa" type="tel" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-source" className="block text-xs font-medium mb-1">Lead Source</label>
                  <select id="lead-source" value={form.leadSource} onChange={(e) => setForm({ ...form, leadSource: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {settings.leadSources.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lead-status" className="block text-xs font-medium mb-1">Lead Status</label>
                  <select id="lead-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lead-prio" className="block text-xs font-medium mb-1">Priority</label>
                  <select id="lead-prio" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lead-val" className="block text-xs font-medium mb-1">Estimated Deal Value</label>
                  <input id="lead-val" type="number" min="0" value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: Number(e.target.value) })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm tabular-nums" />
                </div>
                <div>
                  <label htmlFor="lead-city" className="block text-xs font-medium mb-1">City / Country</label>
                  <input id="lead-city" type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-assign" className="block text-xs font-medium mb-1">Assigned Employee</label>
                  <select id="lead-assign" value={form.assignedToUid} onChange={(e) => setForm({ ...form, assignedToUid: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {employees.map((emp) => <option key={emp.uid} value={emp.uid}>{emp.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="lead-prod" className="block text-xs font-medium mb-1">Interested Product / Service</label>
                  <input id="lead-prod" type="text" value={form.interestedProduct} onChange={(e) => setForm({ ...form, interestedProduct: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="lead-fu" className="block text-xs font-medium mb-1">Next Follow-up Date</label>
                  <input id="lead-fu" type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="lead-desc" className="block text-xs font-medium">Description &amp; Notes</label>
                  <VoiceInputButton onTranscript={(t) => setForm((f) => ({ ...f, description: f.description ? `${f.description} ${t}` : t }))} />
                </div>
                <textarea id="lead-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium">
                  Cancel
                </button>
                <button type="submit" className="min-h-[42px] rounded-lg bg-blue-700 hover:bg-blue-800 px-5 text-sm font-semibold text-white">
                  {editingLead ? 'Save Changes' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
