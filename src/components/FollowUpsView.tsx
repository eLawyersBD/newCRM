import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, Clock, Phone, Plus, RotateCcw } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { FollowUp, QuickAddType } from '../types/crm';
import { buildTelHref, getTodayIsoDate, isFollowUpOverdue } from '../utils/crmLogic';

type FollowUpFilter = 'today' | 'upcoming' | 'overdue' | 'completed' | 'rescheduled' | 'calendar';

export const FollowUpsView: React.FC<{ onOpenQuickAdd: (type: QuickAddType) => void }> = ({
  onOpenQuickAdd,
}) => {
  const { followUps, leads, clients, updateFollowUp, hasPermission } = useCrm();
  const [filter, setFilter] = useState<FollowUpFilter>('today');
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('10:00');

  const today = getTodayIsoDate();

  const filtered = useMemo(() => {
    return followUps
      .filter((f) => {
        if (filter === 'today') return f.followUpDate === today && f.status !== 'Completed' && f.status !== 'Cancelled';
        if (filter === 'upcoming') return f.followUpDate > today && f.status !== 'Completed' && f.status !== 'Cancelled';
        if (filter === 'overdue') return isFollowUpOverdue(f, today);
        if (filter === 'completed') return f.status === 'Completed';
        if (filter === 'rescheduled') return f.status === 'Rescheduled';
        return true;
      })
      .sort((a, b) => `${a.followUpDate} ${a.followUpTime}`.localeCompare(`${b.followUpDate} ${b.followUpTime}`));
  }, [followUps, filter, today]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, FollowUp[]>();
    for (const f of filtered) {
      const list = map.get(f.followUpDate) || [];
      list.push(f);
      map.set(f.followUpDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const snoozeOneDay = async (fu: FollowUp) => {
    const d = new Date(`${fu.followUpDate}T12:00:00`);
    d.setDate(d.getDate() + 1);
    await updateFollowUp(fu.id, {
      followUpDate: getTodayIsoDate(d),
      status: 'Rescheduled',
    });
  };

  const tabs: { id: FollowUpFilter; label: string }[] = [
    { id: 'today', label: "Today's" },
    { id: 'overdue', label: 'Overdue' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'rescheduled', label: 'Rescheduled' },
    { id: 'completed', label: 'Completed' },
    { id: 'calendar', label: 'Calendar' },
  ];

  const renderCard = (fu: FollowUp) => {
    const overdue = isFollowUpOverdue(fu, today);
    const leadMatch = leads.find((l) => l.id === fu.relatedId);
    const clientMatch = clients.find((c) => c.id === fu.relatedId);
    const telHref = buildTelHref(leadMatch?.phone || clientMatch?.phone || '');

    return (
      <li key={fu.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {fu.relatedName || fu.followUpType} — {fu.followUpType}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
            <span className="font-mono">{fu.code}</span>
            <span aria-hidden="true">·</span>
            <span className={overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
              {fu.followUpDate} at {fu.followUpTime}
            </span>
            <span aria-hidden="true">·</span>
            <span>Reminder: {fu.reminderOption}</span>
            <span aria-hidden="true">·</span>
            <span>{fu.status}</span>
          </p>
          {fu.description && <p className="text-xs text-slate-600 dark:text-slate-300">{fu.description}</p>}
          {fu.nextAction && <p className="text-xs text-slate-500">Next Action: {fu.nextAction}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {telHref && (
            <a href={telHref} aria-label={`Call ${fu.relatedName}`} className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-3 text-xs font-semibold text-white">
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
          )}
          {hasPermission('edit') && fu.status !== 'Completed' && (
            <>
              <button
                type="button"
                onClick={() => void snoozeOneDay(fu)}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium"
              >
                <Clock className="h-3.5 w-3.5" /> Snooze +1d
              </button>
              <button
                type="button"
                onClick={() => {
                  setRescheduleTarget(fu);
                  setNewDate(fu.followUpDate);
                  setNewTime(fu.followUpTime);
                }}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reschedule
              </button>
              <button
                type="button"
                onClick={() => void updateFollowUp(fu.id, { status: 'Completed' })}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete
              </button>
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
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                filter === t.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {hasPermission('create') && (
          <button type="button" onClick={() => onOpenQuickAdd('followup')} className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap">
            <Plus className="h-4 w-4" /> Schedule Follow-up
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No follow-ups in this category.
        </div>
      ) : filter === 'calendar' ? (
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

      {rescheduleTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold">Reschedule Follow-up ({rescheduleTarget.code})</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="resch-date" className="block text-xs font-medium mb-1">New Date</label>
                <input id="resch-date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="resch-time" className="block text-xs font-medium mb-1">New Time</label>
                <input id="resch-time" type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await updateFollowUp(rescheduleTarget.id, {
                    followUpDate: newDate,
                    followUpTime: newTime,
                    status: 'Rescheduled',
                  });
                  setRescheduleTarget(null);
                }}
                className="min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
