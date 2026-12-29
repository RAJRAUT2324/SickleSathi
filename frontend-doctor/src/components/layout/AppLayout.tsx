import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Plane, Sun, Wifi, WifiOff, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { homeRouteForRole, useAuth } from '@/lib/auth';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BrandMark } from '@/components/BrandMark';
import type { UserRole } from '@/types/contract';

interface NavEntry {
  to: string;
  labelKey: string;
  fallback: string;
  end: boolean;
  roles: UserRole[];
}

const ALL_NAV_ITEMS: NavEntry[] = [
  { to: '/phc', labelKey: 'nav.phc', fallback: 'PHC Triage', end: false, roles: ['PHC_NURSE', 'DOCTOR', 'ADMIN'] },
  { to: '/', labelKey: 'nav.overview', fallback: 'Overview', end: true, roles: ['DOCTOR'] },
  { to: '/doctor', labelKey: 'nav.preconsult', fallback: 'Consult & Triage', end: false, roles: ['DOCTOR'] },
  { to: '/analytics', labelKey: 'nav.analytics', fallback: 'Analytics', end: false, roles: ['DOCTOR', 'ADMIN'] },
  { to: '/rules', labelKey: 'nav.rules', fallback: 'Rules', end: false, roles: ['DOCTOR'] },
  { to: '/referrals', labelKey: 'nav.referrals', fallback: 'Referrals', end: false, roles: ['DOCTOR', 'PHC_NURSE'] },
  { to: '/handover', labelKey: 'nav.handover', fallback: 'Handover', end: false, roles: ['DOCTOR', 'PHC_NURSE'] },
  { to: '/admin', labelKey: 'nav.admin', fallback: 'Admin', end: false, roles: ['ADMIN'] },
];

const THEME_KEY = 'sicklesathi_theme';
const SIM_OFFLINE_KEY = 'sicklesathi_sim_offline';

export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [oledMode, setOledMode] = useState(() => localStorage.getItem(THEME_KEY) === 'oled');
  const [simOffline, setSimOffline] = useState(() => localStorage.getItem(SIM_OFFLINE_KEY) === 'true');
  const [netOnline, setNetOnline] = useState(navigator.onLine);

  const isOnline = netOnline && !simOffline;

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

  const navItems = ALL_NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Slim Top Header Only — role-filtered */}
      <header className="no-print sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-3 px-4 sm:px-6">
          <NavLink to={user ? homeRouteForRole(user.role) : '/'} className="flex items-center gap-2 shrink-0">
            <BrandMark size={30} />
            <span className="font-heading text-base sm:text-lg font-bold tracking-tight text-ink">
              {t('app.name')}
            </span>
          </NavLink>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-4 h-full overflow-x-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `ss-transition inline-flex h-full items-center border-b-2 px-1 text-sm font-semibold whitespace-nowrap ${
                    isActive
                      ? 'border-brand text-brand'
                      : 'border-transparent text-ink-secondary hover:text-ink'
                  }`
                }
              >
                {t(item.labelKey, item.fallback)}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            {/* Online / Offline chip */}
            <span
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap ${
                isOnline
                  ? 'border-border bg-surface text-ink-secondary'
                  : 'border-risk-moderate-border bg-risk-moderate-bg text-risk-moderate'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5 text-risk-low" /> : <WifiOff className="h-3.5 w-3.5 text-risk-moderate" />}
              <span>{isOnline ? 'Online' : 'Offline (0)'}</span>
            </span>

            {/* Simulate Offline toggle */}
            <button
              type="button"
              onClick={toggleSimOffline}
              aria-pressed={simOffline}
              title="Simulate offline"
              className={`ss-transition inline-flex min-h-[34px] items-center gap-1 rounded-control border px-2 text-xs font-semibold ${
                simOffline
                  ? 'border-risk-moderate bg-risk-moderate-bg text-risk-moderate'
                  : 'border-border bg-white text-ink-secondary hover:text-ink'
              }`}
            >
              <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* OLED Field Mode toggle */}
            <button
              type="button"
              onClick={() => setOledMode((v) => !v)}
              aria-pressed={oledMode}
              aria-label="OLED Field Mode"
              title="OLED Field Mode"
              className={`ss-transition inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-control border ${
                oledMode
                  ? 'border-brand bg-brand-tint text-brand'
                  : 'border-border bg-white text-ink-secondary hover:text-ink'
              }`}
            >
              {oledMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <LanguageToggle />
            <div className="flex items-center gap-2 pl-2 border-l border-border">
              <div className="text-right leading-tight">
                <p className="text-sm font-semibold text-ink whitespace-nowrap">{user?.name}</p>
                <p className="text-xs text-ink-secondary whitespace-nowrap">{user?.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ss-transition inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-border bg-white px-2.5 text-sm font-semibold text-ink hover:bg-surface"
                aria-label={t('nav.logout')}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="md:hidden inline-flex min-h-[44px] items-center gap-2 rounded-control border border-border bg-white px-3.5 text-sm font-semibold text-ink"
            aria-label="Menu"
          >
            <Menu className="h-5 w-5" />
            <span>Menu</span>
          </button>
        </div>
      </header>

      {/* Full-screen mobile menu (<768px) */}
      {menuOpen && (
        <div className="no-print fixed inset-0 z-50 flex flex-col bg-white p-6 md:hidden" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between pb-6 border-b border-border">
            <div className="flex items-center gap-2.5">
              <BrandMark size={32} />
              <span className="font-heading text-lg font-bold text-ink">{t('app.name')}</span>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-border text-ink"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 py-6 space-y-2 overflow-y-auto">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center rounded-control px-4 text-base font-semibold ${
                    isActive ? 'bg-brand-tint text-brand' : 'text-ink hover:bg-surface'
                  }`
                }
              >
                {t(item.labelKey, item.fallback)}
              </NavLink>
            ))}
          </nav>

          <div className="space-y-4 border-t border-border pt-4">
            <div className="flex items-center gap-2">
              <LanguageToggle />
              <button
                type="button"
                onClick={() => setOledMode((v) => !v)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border px-3 text-sm font-semibold"
              >
                {oledMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span>OLED</span>
              </button>
              <button
                type="button"
                onClick={toggleSimOffline}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border px-3 text-sm font-semibold"
              >
                <Plane className="h-4 w-4" />
                <span>{simOffline ? 'Sim Off' : 'Offline'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm">
                <p className="font-semibold text-ink">{user?.name}</p>
                <p className="text-ink-secondary">{user?.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-brand px-4 text-sm font-semibold text-brand"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-content px-4 sm:px-6 py-8 print-container">
        <Outlet />
      </main>

      <footer className="no-print border-t border-border bg-white px-6 py-4 text-center text-sm text-ink-secondary">
        Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.
      </footer>
    </div>
  );
}
