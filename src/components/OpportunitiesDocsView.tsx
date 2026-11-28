import React, { useState } from 'react';
import { FileText, Paperclip, Plus, Trash2 } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import { OPPORTUNITY_STAGES, type OpportunityStage } from '../types/crm';
import { formatCurrency, getTodayIsoDate, validateAttachmentFile } from '../utils/crmLogic';

export const OpportunitiesView: React.FC = () => {
  const {
    currentUser,
    leads,
    clients,
    opportunities,
    settings,
    hasPermission,
    createOpportunity,
    updateOpportunity,
  } = useCrm();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [relatedType, setRelatedType] = useState<'Client' | 'Lead'>('Client');
  const [relatedId, setRelatedId] = useState('');
  const [value, setValue] = useState('25000');
  const [stage, setStage] = useState<OpportunityStage>('Proposal');
  const [expectedCloseDate, setExpectedCloseDate] = useState(getTodayIsoDate());

  const relatedList = relatedType === 'Client' ? clients : leads;
  const totalOpen = opportunities
    .filter((o) => !['Closed Won', 'Closed Lost'].includes(o.stage))
    .reduce((sum, o) => sum + o.value, 0);
  const totalWon = opportunities
    .filter((o) => o.stage === 'Closed Won')
    .reduce((sum, o) => sum + o.value, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-xs text-slate-500 block">Open Pipeline</span>
            <span className="font-display text-xl font-bold tabular-nums">{formatCurrency(totalOpen, settings.currency)}</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Closed Won</span>
            <span className="font-display text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrency(totalWon, settings.currency)}
            </span>
          </div>
        </div>
        {hasPermission('create') && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> New Opportunity
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const target = relatedList.find((x) => x.id === relatedId) || relatedList[0];
            if (!target) return;
            await createOpportunity({
              title: title.trim(),
              relatedType,
              relatedId: target.id,
              relatedName: 'clientName' in target ? target.clientName : target.leadName,
              value: Number(value) || 0,
              stage,
              probability: stage === 'Closed Won' ? 100 : stage === 'Negotiation' ? 80 : 50,
              expectedCloseDate,
              assignedToUid: currentUser?.uid || '',
              assignedToName: currentUser?.name || '',
              notes: '',
            });
            setTitle('');
            setShowForm(false);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required placeholder="Opportunity Title *" value={title} onChange={(e) => setTitle(e.target.value)} className="sm:col-span-2 min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
            <input type="number" min="0" placeholder="Deal Value" value={value} onChange={(e) => setValue(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm tabular-nums" />
            <select value={relatedType} onChange={(e) => { setRelatedType(e.target.value as 'Client' | 'Lead'); setRelatedId(''); }} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
              <option value="Client">Client</option>
              <option value="Lead">Lead</option>
            </select>
            <select value={relatedId || relatedList[0]?.id || ''} onChange={(e) => setRelatedId(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
              {relatedList.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {'clientName' in r ? r.clientName : r.leadName}
                </option>
              ))}
            </select>
            <select value={stage} onChange={(e) => setStage(e.target.value as OpportunityStage)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
              {OPPORTUNITY_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input type="date" value={expectedCloseDate} onChange={(e) => setExpectedCloseDate(e.target.value)} className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Opportunity</button>
          </div>
        </form>
      )}

      <ul className="space-y-3">
        {opportunities.map((opp) => (
          <li key={opp.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{opp.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                <span className="font-mono">{opp.code}</span> · {opp.relatedName} · Close {opp.expectedCloseDate} · {opp.probability}% probability
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-sm font-bold tabular-nums">{formatCurrency(opp.value, settings.currency)}</span>
              {hasPermission('edit') ? (
                <select
                  aria-label={`Change stage for ${opp.title}`}
                  value={opp.stage}
                  onChange={(e) => {
                    const nextStage = e.target.value as OpportunityStage;
                    void updateOpportunity(opp.id, {
                      stage: nextStage,
                      probability: nextStage === 'Closed Won' ? 100 : nextStage === 'Closed Lost' ? 0 : opp.probability,
                    });
                  }}
                  className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium"
                >
                  {OPPORTUNITY_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              ) : (
                <span className="text-xs font-medium">{opp.stage}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const DocumentsView: React.FC = () => {
  const { documents, clients, createDocument, deleteDocument, hasPermission, pushToast } = useCrm();
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Validated business documents (PDF, Word, Excel, CSV, TXT, PNG/JPG up to 10 MB).
        </p>
        {hasPermission('create') && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Link document to client"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
            >
              <option value="">Company General</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.clientName}</option>
              ))}
            </select>
            <label className="cursor-pointer min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white">
              <Paperclip className="h-4 w-4" />
              <span>Upload Document</span>
              <input
                type="file"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const err = validateAttachmentFile(file);
                  if (err) { pushToast('error', err); return; }
                  const cl = clients.find((c) => c.id === selectedClientId);
                  await createDocument({
                    fileName: file.name,
                    mimeType: file.type || 'application/octet-stream',
                    sizeBytes: file.size,
                    relatedType: cl ? 'Client' : 'Company',
                    relatedId: cl?.id || '',
                    relatedName: cl?.clientName || 'Company Vault',
                    category: cl ? 'Client Record' : 'Internal Document',
                    notes: '',
                  });
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No documents uploaded yet.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {documents.map((d) => (
            <li key={d.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="h-5 w-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{d.fileName}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {d.relatedType}: {d.relatedName || 'Company'} · {(d.sizeBytes / 1024).toFixed(0)} KB · Uploaded by {d.uploadedByName}
                  </p>
                </div>
              </div>
              {hasPermission('delete') && (
                <button
                  type="button"
                  aria-label={`Delete ${d.fileName}`}
                  onClick={() => void deleteDocument(d.id)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
