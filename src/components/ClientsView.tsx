import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import {
  CLIENT_STATUSES,
  CLIENT_TYPES,
  type Client,
  type ClientStatus,
  type ClientType,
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

type ClientTab =
  | 'overview'
  | 'contacts'
  | 'activities'
  | 'followups'
  | 'tasks'
  | 'meetings'
  | 'documents'
  | 'notes'
  | 'service';

export const ClientsView: React.FC = () => {
  const {
    currentUser,
    employees,
    clients,
    contacts,
    activities,
    followUps,
    tasks,
    meetings,
    documents,
    opportunities,
    settings,
    hasPermission,
    createClient,
    updateClient,
    deleteClient,
    createContact,
    setPrimaryContact,
    deleteContact,
    createDocument,
    pushToast,
  } = useCrm();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ClientTab>('overview');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);

  const [clientForm, setClientForm] = useState({
    clientName: '',
    companyName: '',
    clientType: 'Corporate' as ClientType,
    contactPerson: '',
    phone: '',
    altPhone: '',
    email: '',
    whatsapp: '',
    website: '',
    billingAddress: '',
    officeAddress: '',
    country: '',
    city: '',
    industry: '',
    tin: '',
    binVat: '',
    clientCategory: 'Retainer',
    status: 'Active' as ClientStatus,
    assignedToUid: currentUser?.uid || '',
    notes: '',
  });
  const [formError, setFormError] = useState('');

  // Inline Contact form
  const [contactOpen, setContactOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    contactName: '',
    designation: '',
    department: '',
    phone: '',
    email: '',
    whatsapp: '',
    linkedin: '',
    isPrimary: false,
    notes: '',
  });

  // Inline Note edit
  const [noteDraft, setNoteDraft] = useState('');

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (typeFilter !== 'All' && c.clientType !== typeFilter) return false;
      if (!q) return true;
      return (
        c.clientName.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [clients, search, statusFilter, typeFilter]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const openCreateModal = () => {
    setEditingClient(null);
    setClientForm({
      clientName: '',
      companyName: '',
      clientType: 'Corporate',
      contactPerson: '',
      phone: '',
      altPhone: '',
      email: '',
      whatsapp: '',
      website: '',
      billingAddress: '',
      officeAddress: '',
      country: '',
      city: '',
      industry: '',
      tin: '',
      binVat: '',
      clientCategory: 'Retainer',
      status: 'Active',
      assignedToUid: currentUser?.uid || '',
      notes: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (c: Client) => {
    setEditingClient(c);
    setClientForm({
      clientName: c.clientName,
      companyName: c.companyName,
      clientType: c.clientType,
      contactPerson: c.contactPerson,
      phone: c.phone,
      altPhone: c.altPhone,
      email: c.email,
      whatsapp: c.whatsapp,
      website: c.website,
      billingAddress: c.billingAddress,
      officeAddress: c.officeAddress,
      country: c.country,
      city: c.city,
      industry: c.industry,
      tin: c.tin,
      binVat: c.binVat,
      clientCategory: c.clientCategory,
      status: c.status,
      assignedToUid: c.assignedToUid,
      notes: c.notes,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientForm.clientName.trim()) {
      setFormError('Client Name is required.');
      return;
    }
    const assignee = employees.find((emp) => emp.uid === clientForm.assignedToUid) || currentUser;
    if (editingClient) {
      await updateClient(editingClient.id, {
        ...clientForm,
        clientName: clientForm.clientName.trim(),
        assignedToName: assignee?.name || '',
      });
    } else {
      await createClient({
        ...clientForm,
        clientName: clientForm.clientName.trim(),
        assignedToName: assignee?.name || '',
        registrationDate: getTodayIsoDate(),
      });
    }
    setModalOpen(false);
  };

  // --- Full 9-Tab Client Detail Profile ---
  if (selectedClient) {
    const clientContacts = contacts.filter((cn) => cn.clientId === selectedClient.id);
    const clientActivities = activities.filter(
      (a) =>
        (a.relatedType === 'Client' && a.relatedId === selectedClient.id) ||
        (selectedClient.sourceLeadId && a.relatedType === 'Lead' && a.relatedId === selectedClient.sourceLeadId)
    );
    const clientFollowUps = followUps.filter(
      (f) => f.relatedType === 'Client' && f.relatedId === selectedClient.id
    );
    const clientTasks = tasks.filter(
      (t) => t.relatedType === 'Client' && t.relatedId === selectedClient.id
    );
    const clientMeetings = meetings.filter(
      (m) => m.relatedType === 'Client' && m.relatedId === selectedClient.id
    );
    const clientDocs = documents.filter(
      (d) => d.relatedType === 'Client' && d.relatedId === selectedClient.id
    );
    const clientOpps = opportunities.filter(
      (o) => o.relatedType === 'Client' && o.relatedId === selectedClient.id
    );

    const telHref = buildTelHref(selectedClient.phone);
    const waHref = buildWhatsAppHref(selectedClient.whatsapp || selectedClient.phone);
    const mailHref = buildMailtoHref(selectedClient.email);
    const webHref = sanitizeHttpUrl(selectedClient.website);

    const tabs: { id: ClientTab; label: string }[] = [
      { id: 'overview', label: 'Overview' },
      { id: 'contacts', label: `Contacts (${clientContacts.length})` },
      { id: 'activities', label: `Activities (${clientActivities.length})` },
      { id: 'followups', label: `Follow-ups (${clientFollowUps.length})` },
      { id: 'tasks', label: `Tasks (${clientTasks.length})` },
      { id: 'meetings', label: `Meetings (${clientMeetings.length})` },
      { id: 'documents', label: `Documents (${clientDocs.length})` },
      { id: 'notes', label: 'Notes' },
      { id: 'service', label: `Service History (${clientOpps.length})` },
    ];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedClientId(null)}
            className="min-h-[40px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Clients</span>
          </button>
          <div className="flex items-center gap-2">
            {hasPermission('edit') && (
              <button
                type="button"
                onClick={() => openEditModal(selectedClient)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-medium"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Client
              </button>
            )}
            {hasPermission('delete') && (
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedClient)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900 px-3 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 tabular-nums">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{selectedClient.code}</span>
            <span aria-hidden="true">·</span>
            <span className={selectedClient.status === 'Active' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-amber-700 dark:text-amber-400'}>
              {selectedClient.status}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedClient.clientType}</span>
            <span aria-hidden="true">·</span>
            <span>RM: {selectedClient.assignedToName}</span>
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {selectedClient.clientName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {selectedClient.industry || 'General Business'} {selectedClient.city ? `· ${selectedClient.city}` : ''}
          </p>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            {telHref && (
              <a href={telHref} className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white">
                <Phone className="h-4 w-4" /> Call
              </a>
            )}
            {waHref && (
              <a href={waHref} target="_blank" rel="noopener noreferrer" className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
            {mailHref && (
              <a href={mailHref} className="min-h-[42px] inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">
                <Mail className="h-4 w-4" /> Email
              </a>
            )}
          </div>
        </section>

        {/* 9-Tab Bar */}
        <div role="tablist" aria-label="Client profile sections" className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'notes') setNoteDraft(selectedClient.notes || '');
              }}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {activeTab === 'overview' && (
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div><dt className="text-slate-500">Company</dt><dd className="mt-0.5 font-medium">{selectedClient.companyName || '—'}</dd></div>
              <div><dt className="text-slate-500">Primary Contact</dt><dd className="mt-0.5 font-medium">{selectedClient.contactPerson || '—'}</dd></div>
              <div><dt className="text-slate-500">Registration Date</dt><dd className="mt-0.5 font-mono tabular-nums">{selectedClient.registrationDate || '—'}</dd></div>
              <div><dt className="text-slate-500">Phone</dt><dd className="mt-0.5 font-mono tabular-nums">{selectedClient.phone || '—'}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd className="mt-0.5 font-medium break-all">{selectedClient.email || '—'}</dd></div>
              <div><dt className="text-slate-500">Category</dt><dd className="mt-0.5 font-medium">{selectedClient.clientCategory || '—'}</dd></div>
              <div><dt className="text-slate-500">TIN</dt><dd className="mt-0.5 font-mono">{selectedClient.tin || '—'}</dd></div>
              <div><dt className="text-slate-500">BIN / VAT Number</dt><dd className="mt-0.5 font-mono">{selectedClient.binVat || '—'}</dd></div>
              <div>
                <dt className="text-slate-500">Website</dt>
                <dd className="mt-0.5">
                  {webHref ? <a href={webHref} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-400 hover:underline">{webHref}</a> : '—'}
                </dd>
              </div>
              <div className="sm:col-span-3"><dt className="text-slate-500">Billing Address</dt><dd className="mt-0.5 font-medium">{selectedClient.billingAddress || '—'}</dd></div>
              <div className="sm:col-span-3"><dt className="text-slate-500">Office Address</dt><dd className="mt-0.5 font-medium">{selectedClient.officeAddress || '—'}</dd></div>
            </dl>
          )}

          {activeTab === 'contacts' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Client Contact Persons</h3>
                {hasPermission('create') && (
                  <button
                    type="button"
                    onClick={() => setContactOpen((v) => !v)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 text-xs font-semibold text-white"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Add Contact
                  </button>
                )}
              </div>

              {contactOpen && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!contactForm.contactName.trim()) return;
                    await createContact({
                      clientId: selectedClient.id,
                      ...contactForm,
                      contactName: contactForm.contactName.trim(),
                    });
                    setContactForm({ contactName: '', designation: '', department: '', phone: '', email: '', whatsapp: '', linkedin: '', isPrimary: false, notes: '' });
                    setContactOpen(false);
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" required placeholder="Contact Name *" value={contactForm.contactName} onChange={(e) => setContactForm({ ...contactForm, contactName: e.target.value })} className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs" />
                    <input type="text" placeholder="Designation" value={contactForm.designation} onChange={(e) => setContactForm({ ...contactForm, designation: e.target.value })} className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs" />
                    <input type="text" placeholder="Department" value={contactForm.department} onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })} className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs" />
                    <input type="tel" placeholder="Phone / WhatsApp" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value, whatsapp: e.target.value })} className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs" />
                    <input type="email" placeholder="Email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs" />
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={contactForm.isPrimary} onChange={(e) => setContactForm({ ...contactForm, isPrimary: e.target.checked })} />
                      Set as Primary Contact
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setContactOpen(false)} className="px-3 py-1.5 text-xs">Cancel</button>
                    <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Contact</button>
                  </div>
                </form>
              )}

              {clientContacts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No additional contacts recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {clientContacts.map((cn) => (
                    <li key={cn.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {cn.contactName}{' '}
                          {cn.isPrimary && (
                            <span className="text-xs font-medium text-blue-700 dark:text-blue-400">· Primary</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {cn.code} · {cn.designation || 'Contact'} {cn.department ? `(${cn.department})` : ''} · {cn.phone || cn.email || 'No direct info'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!cn.isPrimary && hasPermission('edit') && (
                          <button
                            type="button"
                            onClick={() => void setPrimaryContact(selectedClient.id, cn.id)}
                            className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium"
                          >
                            <Star className="h-3.5 w-3.5" /> Make Primary
                          </button>
                        )}
                        {hasPermission('delete') && (
                          <button
                            type="button"
                            aria-label={`Delete contact ${cn.contactName}`}
                            onClick={() => void deleteContact(cn.id)}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'activities' && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientActivities.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500">No activities recorded for this client.</li>
              ) : (
                clientActivities.map((a) => (
                  <li key={a.id} className="py-3 text-xs space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{a.activityType} · {a.createdByName}</p>
                    <p className="text-slate-600 dark:text-slate-300">{a.description}</p>
                    <p className="font-mono text-slate-400 tabular-nums">{a.code} · {a.activityDate} {a.activityTime}</p>
                  </li>
                ))
              )}
            </ul>
          )}

          {activeTab === 'followups' && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientFollowUps.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500">No follow-ups scheduled for this client.</li>
              ) : (
                clientFollowUps.map((f) => (
                  <li key={f.id} className="py-3 text-xs space-y-1">
                    <p className="font-semibold">{f.followUpType} · {f.status}</p>
                    <p className="text-slate-600 dark:text-slate-300">{f.description || f.nextAction}</p>
                    <p className="font-mono text-slate-400 tabular-nums">{f.code} · {f.followUpDate} {f.followUpTime}</p>
                  </li>
                ))
              )}
            </ul>
          )}

          {activeTab === 'tasks' && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientTasks.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500">No tasks linked to this client.</li>
              ) : (
                clientTasks.map((t) => (
                  <li key={t.id} className="py-3 text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{t.title}</p>
                      <p className="text-slate-500 tabular-nums">{t.code} · {t.status} · Due {t.dueDate}</p>
                    </div>
                    <span className="text-slate-500">{t.priority}</span>
                  </li>
                ))
              )}
            </ul>
          )}

          {activeTab === 'meetings' && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientMeetings.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500">No meetings linked to this client.</li>
              ) : (
                clientMeetings.map((m) => (
                  <li key={m.id} className="py-3 text-xs space-y-1">
                    <p className="font-semibold text-sm">{m.title}</p>
                    <p className="text-slate-500 tabular-nums">{m.code} · {m.meetingDate} {m.startTime}–{m.endTime} · {m.status}</p>
                    {m.outcome && <p className="text-slate-600 dark:text-slate-300">Outcome: {m.outcome}</p>}
                  </li>
                ))
              )}
            </ul>
          )}

          {activeTab === 'documents' && (
            <div className="space-y-3">
              {hasPermission('create') && (
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>Attach Client Document</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const err = validateAttachmentFile(file);
                      if (err) { pushToast('error', err); return; }
                      await createDocument({
                        fileName: file.name,
                        mimeType: file.type || 'application/octet-stream',
                        sizeBytes: file.size,
                        relatedType: 'Client',
                        relatedId: selectedClient.id,
                        relatedName: selectedClient.clientName,
                        category: 'Client Contract',
                        notes: `Attached to ${selectedClient.code}`,
                      });
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
              {clientDocs.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No client documents attached.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {clientDocs.map((d) => (
                    <li key={d.id} className="py-2.5 text-xs flex items-center justify-between">
                      <span className="font-medium">{d.fileName}</span>
                      <span className="font-mono text-slate-500 tabular-nums">{(d.sizeBytes / 1024).toFixed(0)} KB</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                disabled={!hasPermission('edit')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm"
              />
              {hasPermission('edit') && (
                <button
                  type="button"
                  onClick={() => void updateClient(selectedClient.id, { notes: noteDraft })}
                  className="min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white"
                >
                  Save Client Notes
                </button>
              )}
            </div>
          )}

          {activeTab === 'service' && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clientOpps.length === 0 ? (
                <li className="py-6 text-center text-xs text-slate-500">No contracts or service history entries yet.</li>
              ) : (
                clientOpps.map((o) => (
                  <li key={o.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-sm">{o.title}</p>
                      <p className="text-slate-500 tabular-nums">{o.code} · {o.stage} · Expected {o.expectedCloseDate}</p>
                    </div>
                    <span className="font-mono font-bold tabular-nums">{formatCurrency(o.value, settings.currency)}</span>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Client"
          description={`Permanently delete ${deleteTarget?.clientName} (${deleteTarget?.code})?`}
          confirmLabel="Delete Client"
          destructive
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            if (deleteTarget) {
              await deleteClient(deleteTarget.id);
              setDeleteTarget(null);
              setSelectedClientId(null);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search clients"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients by name, ID, contact, email..."
            className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter client status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs">
            <option value="All">All Statuses</option>
            {CLIENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select aria-label="Filter client type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs">
            <option value="All">All Types</option>
            {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          {hasPermission('create') && (
            <button type="button" onClick={openCreateModal} className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap">
              <Plus className="h-4 w-4" /> New Client
            </button>
          )}
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No clients found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredClients.map((client) => {
            const tel = buildTelHref(client.phone);
            const wa = buildWhatsAppHref(client.whatsapp || client.phone);
            const contactCount = contacts.filter((c) => c.clientId === client.id).length;
            return (
              <article key={client.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-blue-500 transition-colors">
                <div>
                  <button
                    type="button"
                    onClick={() => { setSelectedClientId(client.id); setActiveTab('overview'); }}
                    className="text-left group"
                  >
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400">
                      {client.clientName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {client.contactPerson || 'Primary Account'} {client.industry ? `· ${client.industry}` : ''}
                    </p>
                  </button>
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                    <span className="font-mono text-slate-700 dark:text-slate-300">{client.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className={client.status === 'Active' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-amber-700 dark:text-amber-400'}>
                      {client.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{client.clientType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{contactCount} contact{contactCount === 1 ? '' : 's'}</span>
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate">RM: {client.assignedToName}</span>
                  <div className="flex items-center gap-1.5">
                    {tel && (
                      <a href={tel} aria-label={`Call ${client.clientName}`} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${client.clientName}`} className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400">
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => { setSelectedClientId(client.id); setActiveTab('overview'); }}
                      className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium"
                    >
                      Profile
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Client Modal */}
      {modalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="client-modal-title" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h2 id="client-modal-title" className="font-display text-base font-bold">
                {editingClient ? `Edit Client (${editingClient.code})` : 'Register New Client'}
              </h2>
              <button type="button" aria-label="Close modal" onClick={() => setModalOpen(false)} className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveClient(e)} className="p-5 space-y-4">
              {formError && <p role="alert" className="text-xs text-rose-600 font-medium">{formError}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cl-name" className="block text-xs font-medium mb-1">Client Name *</label>
                  <input id="cl-name" type="text" value={clientForm.clientName} onChange={(e) => setClientForm({ ...clientForm, clientName: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-company" className="block text-xs font-medium mb-1">Company Name</label>
                  <input id="cl-company" type="text" value={clientForm.companyName} onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-type" className="block text-xs font-medium mb-1">Client Type</label>
                  <select id="cl-type" value={clientForm.clientType} onChange={(e) => setClientForm({ ...clientForm, clientType: e.target.value as ClientType })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cl-status" className="block text-xs font-medium mb-1">Status</label>
                  <select id="cl-status" value={clientForm.status} onChange={(e) => setClientForm({ ...clientForm, status: e.target.value as ClientStatus })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {CLIENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cl-person" className="block text-xs font-medium mb-1">Contact Person</label>
                  <input id="cl-person" type="text" value={clientForm.contactPerson} onChange={(e) => setClientForm({ ...clientForm, contactPerson: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-phone" className="block text-xs font-medium mb-1">Phone</label>
                  <input id="cl-phone" type="tel" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value, whatsapp: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-email" className="block text-xs font-medium mb-1">Email</label>
                  <input id="cl-email" type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-rm" className="block text-xs font-medium mb-1">Relationship Manager</label>
                  <select id="cl-rm" value={clientForm.assignedToUid} onChange={(e) => setClientForm({ ...clientForm, assignedToUid: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
                    {employees.map((e) => <option key={e.uid} value={e.uid}>{e.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="cl-tin" className="block text-xs font-medium mb-1">TIN</label>
                  <input id="cl-tin" type="text" value={clientForm.tin} onChange={(e) => setClientForm({ ...clientForm, tin: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div>
                  <label htmlFor="cl-vat" className="block text-xs font-medium mb-1">BIN / VAT Registration</label>
                  <input id="cl-vat" type="text" value={clientForm.binVat} onChange={(e) => setClientForm({ ...clientForm, binVat: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="cl-addr" className="block text-xs font-medium mb-1">Billing / Office Address</label>
                  <input id="cl-addr" type="text" value={clientForm.billingAddress} onChange={(e) => setClientForm({ ...clientForm, billingAddress: e.target.value, officeAddress: e.target.value })} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium">Cancel</button>
                <button type="submit" className="min-h-[42px] rounded-lg bg-blue-700 hover:bg-blue-800 px-5 text-sm font-semibold text-white">Save Client</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
