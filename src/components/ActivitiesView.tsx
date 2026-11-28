import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { QuickAddType } from '../types/crm';

export const ActivitiesView: React.FC<{ onOpenQuickAdd: (type: QuickAddType) => void }> = ({
  onOpenQuickAdd,
}) => {
  const { activities, settings, hasPermission } = useCrm();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (typeFilter !== 'All' && a.activityType !== typeFilter) return false;
      if (!q) return true;
      return (
        a.description.toLowerCase().includes(q) ||
        a.relatedName.toLowerCase().includes(q) ||
        a.activityType.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q)
      );
    });
  }, [activities, search, typeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search activities"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search activity logs..."
              className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            aria-label="Filter by activity type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs"
          >
            <option value="All">All Activity Types</option>
            {settings.activityTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {hasPermission('create') && (
          <button
            type="button"
            onClick={() => onOpenQuickAdd('activity')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Log Activity
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No activities recorded yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((act) => (
            <li key={act.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {act.activityType} — {act.relatedName}
                </p>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {act.activityDate} {act.activityTime}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">{act.code}</span> · {act.relatedType} · Logged by {act.createdByName}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                {act.description}
              </p>
              {(act.outcome || act.nextAction) && (
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  {act.outcome ? `Outcome: ${act.outcome}` : ''}{act.outcome && act.nextAction ? ' · ' : ''}{act.nextAction ? `Next: ${act.nextAction}` : ''}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
