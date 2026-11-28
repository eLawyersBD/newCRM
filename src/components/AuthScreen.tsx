import React from 'react';
import { ArrowRight, Building2, CheckCircle2, Moon, ShieldCheck, Smartphone, Sun } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, enterDemoWorkspace, theme, toggleTheme } = useCrm();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="flex items-center justify-between gap-4 px-5 sm:px-8 h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img src="/icon.svg" alt="Personal Business CRM" className="h-7 w-7 rounded-md" />
          <span className="font-display text-base font-bold tracking-tight">Personal Business CRM</span>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                Single-Company Operations · Mobile-First PWA
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                Manage leads, clients, follow-ups, and team tasks from one workspace.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Built for authorized company employees on Android, iOS, tablet, and desktop. Real-time cloud persistence, role-based access control, and IndexedDB offline drafts with safe conflict resolution.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Smartphone className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Installable PWA</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  One-tap call, WhatsApp, and offline draft sync queue.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Enforced RBAC</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Super Admin, Admin, Manager, Employee, and Viewer scopes.
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Building2 className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>Full Lifecycle</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Atomic Lead-to-Client conversion preserving full history.
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Employee Sign In
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Authenticate with your verified Google company account to access live CRM records.
              </p>

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold px-4 py-3 transition-colors shadow-xs"
                >
                  <span>Sign in with Google</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="relative py-2 flex items-center">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-400">or evaluate locally</span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                </div>

                <button
                  type="button"
                  onClick={enterDemoWorkspace}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium px-4 py-2.5 transition-colors"
                >
                  <span>Open Interactive Demo Workspace</span>
                </button>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Verified session tokens held in memory only</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Local IndexedDB data cleared automatically on logout</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
