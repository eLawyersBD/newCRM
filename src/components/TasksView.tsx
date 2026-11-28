import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import { TASK_STATUSES, type QuickAddType, type Task, type TaskStatus } from '../types/crm';
import { getTodayIsoDate, isTaskOverdue } from '../utils/crmLogic';
import { ConfirmDialog } from './ConfirmDialog';

type TaskSegment = 'my' | 'assigned' | 'team' | 'today' | 'upcoming' | 'overdue' | 'completed';

export const TasksView: React.FC<{ onOpenQuickAdd: (type: QuickAddType) => void }> = ({
  onOpenQuickAdd,
}) => {
  const { currentUser, tasks, updateTask, deleteTask, hasPermission } = useCrm();
  const [segment, setSegment] = useState<TaskSegment>('team');
  const [completingTask, setCompletingTask] = useState<Task | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const today = getTodayIsoDate();

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (segment === 'my') return t.assignedToUid === currentUser?.uid && t.status !== 'Completed';
        if (segment === 'assigned') return t.ownerId === currentUser?.uid && t.assignedToUid !== currentUser?.uid;
        if (segment === 'today') return t.dueDate === today && t.status !== 'Completed' && t.status !== 'Cancelled';
        if (segment === 'upcoming') return t.dueDate > today && t.status !== 'Completed' && t.status !== 'Cancelled';
        if (segment === 'overdue') return isTaskOverdue(t, today);
        if (segment === 'completed') return t.status === 'Completed';
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [tasks, segment, currentUser, today]);

  const segments: { id: TaskSegment; label: string }[] = [
    { id: 'team', label: 'All Tasks' },
    { id: 'my', label: 'My Tasks' },
    { id: 'today', label: "Today's" },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'assigned', label: 'Assigned by Me' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {segments.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSegment(s.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                segment === s.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {hasPermission('create') && (
          <button
            type="button"
            onClick={() => onOpenQuickAdd('task')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No tasks in this view.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((task) => {
            const overdue = isTaskOverdue(task, today);
            return (
              <li
                key={task.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className={`text-sm font-semibold ${task.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                    {task.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                    <span className="font-mono">{task.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{task.relatedName || task.relatedType}</span>
                    <span aria-hidden="true">·</span>
                    <span>Assignee: {task.assignedToName}</span>
                    <span aria-hidden="true">·</span>
                    <span className={overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>
                      Due {task.dueDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={task.priority === 'Urgent' || task.priority === 'High' ? 'font-semibold text-amber-700 dark:text-amber-400' : ''}>
                      {task.priority}
                    </span>
                  </p>
                  {task.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{task.description}</p>
                  )}
                  {task.completionNotes && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Completion Note ({task.completionDate}): {task.completionNotes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {hasPermission('edit') && (
                    <select
                      aria-label={`Change status for ${task.title}`}
                      value={task.status}
                      onChange={(e) => {
                        const next = e.target.value as TaskStatus;
                        if (next === 'Completed') {
                          setCompletingTask(task);
                          setCompletionNotes('');
                        } else {
                          void updateTask(task.id, { status: next });
                        }
                      }}
                      className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium"
                    >
                      {TASK_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  )}
                  {hasPermission('edit') && task.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCompletingTask(task);
                        setCompletionNotes('');
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                  )}
                  {hasPermission('delete') && (
                    <button
                      type="button"
                      aria-label={`Delete task ${task.title}`}
                      onClick={() => setDeleteTarget(task)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Completion Notes Modal */}
      {completingTask && (
        <div role="dialog" aria-modal="true" aria-labelledby="complete-task-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <h3 id="complete-task-title" className="font-display text-base font-bold">
              Complete Task ({completingTask.code})
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">{completingTask.title}</p>
            <div>
              <label htmlFor="task-comp-notes" className="block text-xs font-medium mb-1">
                Completion Notes
              </label>
              <textarea
                id="task-comp-notes"
                rows={3}
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Summarize outcome or deliverable..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCompletingTask(null)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await updateTask(completingTask.id, {
                    status: 'Completed',
                    completionDate: today,
                    completionNotes: completionNotes.trim() || 'Completed',
                  });
                  setCompletingTask(null);
                }}
                className="min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white"
              >
                Mark Completed
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Task"
        description={`Delete task "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteTask(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
