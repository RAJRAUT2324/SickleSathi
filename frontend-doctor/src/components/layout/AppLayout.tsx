import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Plane, Sun, WifiOff, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { homeRouteForRole, loginRouteForPortal, useAuth } from '@/lib/auth';
import { LanguageToggle } from '@/components/LanguageToggle';
import type { UserRole } from '@/types/contract';

function PeaceBrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="#F0FDFA" stroke="#0F766E" strokeWidth="1.2" strokeOpacity="0.4" />
      <path d="M18 6.5L27 10.2V17.4C27 23.1 23.1 27.6 18 29.5C12.9 27.6 9 23.1 9 17.4V10.2L18 6.5Z" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M18 13.5V22.5M13.5 18H22.5" stroke="#B91C1C" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

interface NavTab {
  key: string;
  to: string;
  labelKey: string;
  fallback: string;
  isMatch: (pathname: string, search: string) => boolean;
}

const ROLE_TABS: Record<Exclude<UserRole, 'ASHA'>, NavTab[]> = {
  PHC_NURSE: [
    { key: 'phc-alerts', to: '/phc?tab=alerts', labelKey: 'tabs.alertQueue', fallback: 'Alert Queue', isMatch: (p, s) => p === '/phc' && (!s || s.includes('tab=alerts')) },
    { key: 'phc-inventory', to: '/phc?tab=inventory', labelKey: 'tabs.inventoryRouting', fallback: 'Inventory & Routing', isMatch: (p, s) => p === '/phc' && s.includes('tab=inventory') },
    { key: 'phc-conflicts', to: '/phc?tab=conflicts', labelKey: 'tabs.syncConflicts', fallback: 'Sync Conflicts', isMatch: (p, s) => p === '/phc' && s.includes('tab=conflicts') },
    { key: 'phc-referrals', to: '/referrals', labelKey: 'tabs.referrals', fallback: 'Referrals', isMatch: (p) => p === '/referrals' || p === '/handover' },
    { key: 'phc-alert-log', to: '/alert-log', labelKey: 'tabs.alertLog', fallback: 'Alert Log', isMatch: (p) => p === '/alert-log' },
  ],
  // Rules tab completely removed for Doctor role; plain language labels used everywhere
  DOCTOR: [
    { key: 'doc-overview', to: '/', labelKey: 'tabs.overview', fallback: 'Overview', isMatch: (p) => p === '/' },
    { key: 'doc-requests', to: '/doctor?tab=triage', labelKey: 'tabs.waitingRequests', fallback: 'Waiting Requests', isMatch: (p, s) => p === '/doctor' && !s.includes('tab=counseling') },
    { key: 'doc-patients', to: '/handover', labelKey: 'tabs.patientsSummary', fallback: 'Patients & Summary', isMatch: (p) => p === '/handover' || p === '/referrals' },
    { key: 'doc-counseling', to: '/doctor?tab=counseling', labelKey: 'tabs.carrierCounseling', fallback: 'Carrier Counseling', isMatch: (p, s) => p === '/doctor' && s.includes('tab=counseling') },
    { key: 'doc-alert-log', to: '/alert-log', labelKey: 'tabs.alertLog', fallback: 'Alert Log', isMatch: (p) => p === '/alert-log' },
  ],
  ADMIN: [
    { key: 'adm-overview', to: '/admin', labelKey: 'adminPortal.navOverview', fallback: 'Overview', isMatch: (p) => p === '/admin' },
    { key: 'adm-regions', to: '/admin/regions', labelKey: 'adminPortal.navRegions', fallback: 'Regions', isMatch: (p) => p === '/admin/regions' },
    { key: 'adm-patients', to: '/admin/patients', labelKey: 'adminPortal.navPatients', fallback: 'Patients', isMatch: (p) => p.startsWith('/admin/patients') },
    { key: 'adm-asha', to: '/admin/asha', labelKey: 'adminPortal.navAsha', fallback: 'ASHA Access', isMatch: (p) => p === '/admin/asha' },
    { key: 'adm-alert-log', to: '/admin/alert-log', labelKey: 'tabs.alertLog', fallback: 'Alert Log', isMatch: (p) => p === '/admin/alert-log' },
  ],
};

const ROLE_BADGE: Record<Exclude<UserRole, 'ASHA'>, string> = {
  PHC_NURSE: 'PHC NURSE',
  DOCTOR: 'DOCTOR',
  ADMIN: 'DISTRICT ADMIN',
};

const THEME_KEY = 'sicklesathi_theme';
const SIM_OFFLINE_KEY = 'sicklesathi_sim_offline';

export function AppLayout() {
  const { t } = useTranslation();
  const { portal, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [oledMode, setOledMode] = useState(() => localStorage.getItem(THEME_KEY) === 'oled');
  const [simOffline, setSimOffline] = useState(() => localStorage.getItem(SIM_OFFLINE_KEY) === 'true');
  const [netOnline, setNetOnline] = useState(navigator.onLine);

  const isOnline = netOnline && !simOffline;
  const portalRole = (user?.role === 'PHC_NURSE' || user?.role === 'ADMIN' ? user.role : 'DOCTOR') as Exclude<UserRole, 'ASHA'>;
  const navItems = ROLE_TABS[portalRole];

  useEffect(() => {
    if (oledMode) {
      document.documentElement.setAttribute('data-theme', 'oled');
      localStorage.setItem(THEME_KEY, 'oled');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [oledMode]);

  useEffect(() => {
    const onOnline = () => setNetOnline(true);
    const onOffline = () => setNetOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const toggleSimOffline = () => {
    const next = !simOffline;
    setSimOffline(next);
    localStorage.setItem(SIM_OFFLINE_KEY, next ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('sicklesathi:sim-offline', { detail: next }));
  };

  const handleLogout = () => {
    logout(portal);
    navigate(loginRouteForPortal(portal));
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--doc-bg)', color: 'var(--doc-text)' }}>
      {/* Frosted Sticky Header — matching Landing Page */}
      <header className="no-print doc-header sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 shrink-0">
            <NavLink to={portal === 'admin' ? '/admin' : user ? homeRouteForRole(user.role) : '/'} className="flex items-center gap-2 shrink-0">
              <PeaceBrandMark size={30} />
              <span className="font-heading text-base sm:text-lg font-bold tracking-tight whitespace-nowrap" style={{ color: 'var(--doc-text)' }}>
                {t('app.name')}
              </span>
            </NavLink>
            <span
              className="hidden sm:inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider whitespace-nowrap"
              style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}
            >
              {t(`roles.${portalRole}`, ROLE_BADGE[portalRole])}
            </span>
          </div>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 h-full shrink-0">
            {navItems.map((item) => {
              const active = item.isMatch(location.pathname, location.search);
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  className="inline-flex h-full items-center border-b-2 px-0.5 text-sm font-semibold whitespace-nowrap transition-colors"
                  style={{
                    borderBottomColor: active ? 'var(--doc-primary)' : 'transparent',
                    color: active ? 'var(--doc-primary)' : 'var(--doc-text-secondary)',
                  }}
                >
                  {t(item.labelKey, item.fallback)}
                </NavLink>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <span
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap"
              style={{
                border: `1.5px solid ${isOnline ? '#99F6E4' : '#FDE68A'}`,
                backgroundColor: isOnline ? 'var(--doc-primary-tint)' : 'var(--doc-amber-bg)',
                color: isOnline ? 'var(--doc-primary)' : 'var(--doc-amber)',
              }}
            >
              {isOnline ? (
                <span className="doc-pulse-dot" style={{ color: '#0F766E' }} aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isOnline ? t('status.online', 'Online') : t('status.offline', 'Offline')}</span>
            </span>

            <button
              type="button"
              onClick={toggleSimOffline}
              aria-pressed={simOffline}
              title={t('controls.simulateOffline', 'Simulate offline')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] shrink-0 transition-colors"
              style={{
                border: `1.5px solid ${simOffline ? 'var(--doc-amber)' : 'var(--doc-border)'}`,
                backgroundColor: simOffline ? 'var(--doc-amber-bg)' : 'var(--doc-surface)',
                color: simOffline ? 'var(--doc-amber)' : 'var(--doc-text-secondary)',
              }}
            >
              <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setOledMode((v) => !v)}
              aria-pressed={oledMode}
              aria-label="OLED Field Mode"
              title="OLED Field Mode"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] shrink-0 transition-colors"
              style={{
                border: `1.5px solid ${oledMode ? 'var(--doc-primary)' : 'var(--doc-border)'}`,
                backgroundColor: oledMode ? 'var(--doc-primary-tint)' : 'var(--doc-surface)',
                color: oledMode ? 'var(--doc-primary)' : 'var(--doc-text-secondary)',
              }}
            >
              {oledMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <LanguageToggle />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-85"
              style={{
                border: '1.5px solid var(--doc-border)',
                backgroundColor: 'var(--doc-surface)',
                color: 'var(--doc-text)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">{t('nav.logout')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="lg:hidden inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] px-3 text-sm font-semibold shrink-0"
            style={{ border: '1.5px solid var(--doc-border)', backgroundColor: 'var(--doc-surface)', color: 'var(--doc-text)' }}
          >
            <Menu className="h-4 w-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* Mobile Full-Screen Menu */}
      {menuOpen && (
        <div className="no-print fixed inset-0 z-50 flex flex-col p-6 lg:hidden" style={{ backgroundColor: 'var(--doc-surface)' }} role="dialog" aria-modal="true">
          <div className="flex items-center justify-between pb-5" style={{ borderBottom: '1px solid var(--doc-border)' }}>
            <div className="flex items-center gap-2.5">
              <PeaceBrandMark size={30} />
              <span className="font-heading text-lg font-bold" style={{ color: 'var(--doc-text)' }}>{t('app.name')}</span>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px]"
              style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 py-5 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const active = item.isMatch(location.pathname, location.search);
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] items-center rounded-[10px] px-4 text-base font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--doc-primary-tint)' : 'transparent',
                    color: active ? 'var(--doc-primary)' : 'var(--doc-text)',
                  }}
                >
                  {t(item.labelKey, item.fallback)}
                </NavLink>
              );
            })}
          </nav>

          <div className="space-y-4 pt-4" style={{ borderTop: '1px solid var(--doc-border)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <LanguageToggle />
              <button
                type="button"
                onClick={() => setOledMode((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold"
                style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
              >
                {oledMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>OLED</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] text-sm font-bold"
              style={{ border: '1.5px solid #B91C1C', color: '#B91C1C' }}
            >
              <LogOut className="h-4 w-4" />
              <span>{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-6 print-container">
        <Outlet />
      </main>

      <footer
        className="no-print px-6 py-4 text-center text-xs sm:text-sm"
        style={{
          backgroundColor: 'var(--doc-surface)',
          borderTop: '1px solid var(--doc-border)',
          color: 'var(--doc-text-secondary)',
        }}
      >
        <p>{t('app.footerDisclaimer')}</p>
        <p className="mt-1 text-[11px] opacity-75">Made by Team Antardrushti</p>
      </footer>
    </div>
  );
}
