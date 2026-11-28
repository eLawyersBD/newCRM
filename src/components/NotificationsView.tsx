import React, { useState } from 'react';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import { useCrm } from '../context/CrmContext';

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    settings,
    markNotificationRead,
    markAllNotificationsRead,
    updateCompanySettings,
    pushToast,
  } = useCrm();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [showPushExplain, setShowPushExplain] = useState(false);

  const visible = notifications.filter((n) => (filter === 'unread' ? !n.read : true));
  const pushSupported = typeof window !== 'undefined' && 'Notification' in window;
  const pushPermission = pushSupported ? Notification.permission : 'unsupported';

  const requestPushAfterExplanation = async () => {
    setShowPushExplain(false);
    if (!pushSupported) {
      pushToast('info', 'Browser push is unavailable on this device. In-app notifications remain active.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === 'granted') {
        await updateCompanySettings({
          notificationPrefs: { ...settings.notificationPrefs, pushEnabled: true },
        });
        pushToast('success', 'Browser notifications enabled.');
      } else {
        pushToast('info', 'Browser push permission not granted. In-app notifications remain active.');
      }
    } catch {
      pushToast('info', 'Using reliable in-app notification center.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium ${filter === 'all' ? 'bg-blue-700 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium ${filter === 'unread' ? 'bg-blue-700 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'}`}
          >
            Unread ({notifications.filter((n) => !n.read).length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => setShowPushExplain(true)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 px-3.5 text-xs font-semibold text-blue-700 dark:text-blue-400"
            >
              <BellRing className="h-4 w-4" /> Enable Push Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => void markAllNotificationsRead()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-medium"
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-sm text-slate-500">
          No notifications to display.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {visible.map((n) => (
            <li key={n.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className={`text-sm ${n.read ? 'font-medium text-slate-700 dark:text-slate-300' : 'font-bold text-slate-900 dark:text-white'}`}>
                  {n.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {n.type} · {n.createdAt.slice(0, 16).replace('T', ' ')} · {n.read ? 'Read' : 'Unread'}
                </p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => void markNotificationRead(n.id)}
                  className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium shrink-0"
                >
                  Mark Read
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Notification Preferences */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="font-display text-sm font-bold">Notification Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(
            [
              ['leadAssigned', 'New Lead Assigned alerts'],
              ['taskAssigned', 'New Task Assigned alerts'],
              ['followUpReminder', 'Follow-up Reminder alerts'],
              ['meetingReminder', 'Meeting Reminder alerts'],
              ['overdueTask', 'Overdue Task & Follow-up alerts'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 dark:border-slate-800 px-3.5 py-2.5">
              <span>{label}</span>
              <input
                type="checkbox"
                checked={settings.notificationPrefs[key]}
                onChange={(e) =>
                  void updateCompanySettings({
                    notificationPrefs: { ...settings.notificationPrefs, [key]: e.target.checked },
                  })
                }
              />
            </label>
          ))}
        </div>
      </section>

      {/* Consent Explanation Dialog before requesting Push Permission */}
      {showPushExplain && (
        <div role="dialog" aria-modal="true" aria-labelledby="push-explain-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 text-blue-700 dark:text-blue-400">
              <Bell className="h-5 w-5" />
              <h3 id="push-explain-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                Why enable CRM Push Alerts?
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Personal Business CRM uses push notifications strictly for upcoming follow-up reminders, assigned leads, meeting alerts, and overdue tasks. You can disable this anytime in Settings.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPushExplain(false)} className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium">
                Not Now
              </button>
              <button type="button" onClick={() => void requestPushAfterExplanation()} className="min-h-[40px] rounded-lg bg-blue-700 hover:bg-blue-800 px-4 text-xs font-semibold text-white">
                Allow Notifications
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
