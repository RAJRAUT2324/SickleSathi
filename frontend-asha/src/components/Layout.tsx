import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  PlusCircle,
  CheckSquare,
  ArrowRightLeft,
  Users,
  Calculator,
  Wifi,
  WifiOff,
  RefreshCw,
  LogOut,
  Globe,
} from 'lucide-react';
import { api, clearAuth, getStoredAuth } from '../lib/api';
import { getPendingQueueCount } from '../lib/db';

export function Layout() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const auth = getStoredAuth();

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const refreshQueueCount = async () => {
    const count = await getPendingQueueCount();
    setPendingCount(count);
  };

  const handleSync = async () => {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await api.syncQueue();
      await refreshQueueCount();
      if (res.syncedCount > 0 || res.skippedDuplicateCount > 0) {
        setSyncMessage(`${t('syncedSuccess')} (${res.syncedCount})`);
      }
      window.dispatchEvent(new CustomEvent('sicklesathi:synced'));
    } catch {
      // keep pending queue intact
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

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: t('navPriority'), icon: ClipboardList },
    { to: '/events/new', label: t('navAddEvent'), icon: PlusCircle },
    { to: '/tasks', label: t('navTasks'), icon: CheckSquare },
    { to: '/referrals', label: t('navReferrals'), icon: ArrowRightLeft },
    { to: '/households', label: t('navHouseholds'), icon: Users },
    { to: '/counseling', label: t('navCounseling'), icon: Calculator },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-white font-bold text-lg">
              S
            </div>
            <div>
              <div className="text-lg font-semibold leading-tight text-gray-900">{t('appName')}</div>
              <div className="text-sm text-gray-600">{t('portalSubtitle')}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Language toggle */}
            <div className="flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 p-1">
              <Globe className="ml-1.5 h-4 w-4 text-gray-500" />
              {(['en', 'mr', 'hi'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLanguage(lang)}
                  className={`rounded px-2.5 py-1 text-sm font-medium ${
                    i18n.language === lang
                      ? 'bg-primary text-white'
                      : 'text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                </button>
              ))}
            </div>

            {auth && (
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <span className="hidden sm:inline font-medium">{auth.name}</span>
                <span className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-600">
                  {auth.village}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                  title={t('logout')}
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden md:inline">{t('logout')}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Offline / Sync Status Bar */}
        <div
          className={`border-t px-4 py-1.5 text-sm ${
            isOnline
              ? 'border-gray-200 bg-gray-50 text-gray-700'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              {isOnline ? (
                <>
                  <Wifi className="h-4 w-4 text-green-700" />
                  <span>{t('online')}</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-4 w-4 text-amber-800" />
                  <span>{t('offline')}</span>
                </>
              )}
              {pendingCount > 0 && (
                <span className="rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {t('pendingSync')}: {pendingCount}
                </span>
              )}
              {syncMessage && <span className="text-green-800">{syncMessage}</span>}
            </div>
            {pendingCount > 0 && isOnline && (
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded border border-primary bg-white px-2.5 py-0.5 text-sm font-medium text-primary hover:bg-primary-light disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? t('syncing') : t('syncNow')}
              </button>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="border-t border-gray-200 bg-white">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-1.5">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-primary-light text-primary border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-100 border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      {/* Mandatory Safety Footer */}
      <footer className="border-t border-gray-200 bg-gray-50 px-4 py-4 text-center text-sm text-gray-600">
        <p className="font-medium text-gray-800">{t('footerDisclaimer')}</p>
        <p className="mt-1 text-gray-500">{t('weightsDisclaimer')}</p>
      </footer>
    </div>
  );
}
