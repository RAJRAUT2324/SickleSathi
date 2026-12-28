import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, Users, CheckSquare, MoreHorizontal, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { getPendingQueueCount } from '../lib/db';
import { BrandMark } from './ui';

export function Layout() {
  const { t, i18n } = useTranslation();

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshQueueCount = async () => {
    setPendingCount(await getPendingQueueCount());
  };

  const handleSync = async () => {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    try {
      await api.syncQueue();
      await refreshQueueCount();
      window.dispatchEvent(new CustomEvent('sicklesathi:synced'));
    } catch {
      // keep queue intact
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    refreshQueueCount();
    const onOnline = () => {
      setIsOnline(true);
      handleSync();
    };
    const onOffline = () => setIsOnline(false);
    const onQueueUpdated = () => refreshQueueCount();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('sicklesathi:queue-updated', onQueueUpdated);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('sicklesathi:queue-updated', onQueueUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeLanguage = (lang: 'en' | 'mr' | 'hi') => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  const tabs = [
    { to: '/', label: t('tabToday', 'Today'), icon: CalendarCheck, end: true },
    { to: '/patients', label: t('tabPatients', 'Patients'), icon: Users, end: false },
    { to: '/tasks', label: t('tabTasks', 'Tasks'), icon: CheckSquare, end: false },
    { to: '/more', label: t('tabMore', 'More'), icon: MoreHorizontal, end: false },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Simple Top App Bar — NO nav links */}
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={32} />
            <span className="font-heading text-lg font-bold tracking-tight text-ink truncate">
              {t('appName')}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact offline status chip */}
            <button
              type="button"
              onClick={pendingCount > 0 && isOnline ? handleSync : undefined}
              className={`ss-transition inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap ${
                !isOnline
                  ? 'border-amber-300 bg-risk-moderateBg text-amber-900'
                  : pendingCount > 0
                  ? 'border-brand bg-brand-tint text-brand'
                  : 'border-border bg-surface text-ink-secondary'
              }`}
              title={isOnline ? t('online') : t('offline')}
            >
              {syncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-risk-low" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-risk-moderate" />
              )}
              <span>
                {!isOnline
                  ? t('offline')
                  : pendingCount > 0
                  ? `${pendingCount} ${t('pendingSyncShort', 'pending')}`
                  : t('online')}
              </span>
            </button>

            {/* Language switcher */}
            <div className="flex items-center rounded-control border border-border bg-surface p-0.5" role="group" aria-label="Language">
              {(['en', 'mr', 'hi'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLanguage(lang)}
                  className={`ss-transition min-h-[32px] rounded-[6px] px-2 text-xs sm:text-sm font-medium leading-snug ${
                    i18n.language === lang ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content (padded for fixed bottom tab bar) */}
      <main className="mx-auto w-full max-w-content flex-1 px-4 sm:px-6 pt-6 pb-28">
        <Outlet />
      </main>

      {/* Safety Footer (above bottom tab bar on scroll end) */}
      <footer className="border-t border-border bg-white px-4 pt-4 pb-24 text-center text-sm text-ink-secondary">
        <p className="font-medium text-ink">{t('footerDisclaimer')}</p>
        <p className="mt-1 text-xs">{t('weightsDisclaimer')}</p>
      </footer>

      {/* Fixed Bottom Tab Bar (4 tabs: Today, Patients, Tasks, More) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-white"
      >
        <div className="mx-auto grid max-w-content grid-cols-4">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `ss-transition relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-semibold leading-tight text-center ${
                  isActive ? 'text-brand' : 'text-ink-secondary hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-brand" aria-hidden="true" />
                  )}
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="break-words">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
