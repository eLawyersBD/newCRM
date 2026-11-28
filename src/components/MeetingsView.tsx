import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, ExternalLink, MapPin, Plus, XCircle } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { Meeting, QuickAddType } from '../types/crm';
import { sanitizeHttpUrl } from '../utils/crmLogic';

type MeetingFilter = 'Upcoming' | 'Completed' | 'Cancelled' | 'Calendar';

export const MeetingsView: React.FC<{ onOpenQuickAdd: (type: QuickAddType) => void }> = ({
  onOpenQuickAdd,
}) => {
  const { meetings, updateMeeting, hasPermission } = useCrm();
  const [filter, setFilter] = useState<MeetingFilter>('Upcoming');
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [minutesDraft, setMinutesDraft] = useState('');
  const [outcomeDraft, setOutcomeDraft] = useState('');

  const filtered = useMemo(() => {
    return meetings
      .filter((m) => (filter === 'Calendar' ? true : m.status === filter))
      .sort((a, b) => `${a.meetingDate} ${a.startTime}`.localeCompare(`${b.meetingDate} ${b.startTime}`));
  }, [meetings, filter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const m of filtered) {
      const list = map.get(m.meetingDate) || [];
      list.push(m);
      map.set(m.meetingDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const openMinutes = (m: Meeting) => {
    setSelectedMeeting(m);
    setMinutesDraft(m.minutes || '');
    setOutcomeDraft(m.outcome || '');
  };

  const renderCard = (m: Meeting) => {
    const safeLink = sanitizeHttpUrl(m.meetingLink);
    return (
      <li key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              <span className="font-mono">{m.code}</span> · {m.relatedName || m.relatedType} · {m.meetingType} · {m.status}
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
            {m.meetingDate} · {m.startTime}–{m.endTime}
          </span>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
          {m.location && (
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{m.location}</span>
            </p>
          )}
          {m.participants && <p>Participants: {m.participants}</p>}
          {m.agenda && <p className="whitespace-pre-line text-slate-500 dark:text-slate-400">Agenda: {m.agenda}</p>}
          {m.outcome && <p className="text-emerald-700 dark:text-emerald-400">Outcome: {m.outcome}</p>}
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          {safeLink && (
            <a href={safeLink} target="_blank" rel="noopener noreferrer" className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 text-xs font-semibold text-white">
              <ExternalLink className="h-3.5 w-3.5" /> Join Link
            </a>
          )}
          {hasPermission('edit') && (
            <>
              <button
                type="button"
                onClick={() => openMinutes(m)}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Minutes &amp; Outcome
              </button>
              {m.status === 'Upcoming' && (
                <button
                  type="button"
                  onClick={() => void updateMeeting(m.id, { status: 'Cancelled' })}
                  className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 px-3 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel
                </button>
              )}
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {(['Upcoming', 'Calendar', 'Completed', 'Cancelled'] as MeetingFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                filter === tab
                  ? 'bg-blue-700 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        {hasPermission('create') && (
          <button type="button" onClick={() => onOpenQuickAdd('meeting')} className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap">
            <Plus className="h-4 w-4" /> Schedule Meeting
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No meetings in this view.
        </div>
      ) : filter === 'Calendar' ? (
        <div className="space-y-5">
          {groupedByDate.map(([date, list]) => (
            <div key={date} className="space-y-2.5">
              <h3 className="flex items-center gap-2 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <CalendarIcon className="h-3.5 w-3.5" />
                {date} ({list.length})
              </h3>
              <ul className="space-y-3">{list.map(renderCard)}</ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="space-y-3">{filtered.map(renderCard)}</ul>
      )}

      {selectedMeeting && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold">Meeting Minutes — {selectedMeeting.title}</h3>
            <div>
              <label htmlFor="mtg-min" className="block text-xs font-medium mb-1">Meeting Minutes</label>
              <textarea id="mtg-min" rows={4} value={minutesDraft} onChange={(e) => setMinutesDraft(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm" />
            </div>
            <div>
              <label htmlFor="mtg-out" className="block text-xs font-medium mb-1">Outcome / Action Items</label>
              <input id="mtg-out" type="text" value={outcomeDraft} onChange={(e) => setOutcomeDraft(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedMeeting(null)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await updateMeeting(selectedMeeting.id, {
                    minutes: minutesDraft.trim(),
                    outcome: outcomeDraft.trim(),
                    status: 'Completed',
                  });
                  setSelectedMeeting(null);
                }}
                className="min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white"
              >
                Save &amp; Mark Completed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
