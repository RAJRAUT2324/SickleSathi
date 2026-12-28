import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BrandMark } from '@/components/BrandMark';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.overview', end: true },
  { to: '/analytics', labelKey: 'nav.analytics', end: false },
  { to: '/rules', labelKey: 'nav.rules', end: false },
  { to: '/referrals', labelKey: 'nav.referrals', end: false },
  { to: '/handover', labelKey: 'nav.handover', end: false },
];

/**
 * Slim top-header-only layout for Doctor Portal.
 * Fixed left sidebar removed completely per navigation specification.
 */
export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Slim Top Header Only */}
      <header className="no-print sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-4 sm:px-6">
          {/* Logo left */}
          <NavLink to="/" className="flex items-center gap-2.5 shrink-0">
            <BrandMark size={32} />
            <span className="font-heading text-lg font-bold tracking-tight text-ink">
              {t('app.name')}
            </span>
          </NavLink>

          {/* Desktop plain text links with active red underline */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 h-full">
            {NAV_ITEMS.map((item) => (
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
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>

          {/* Right controls */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <LanguageToggle />
            <div className="flex items-center gap-2.5 pl-2 border-l border-border">
              <div className="text-right leading-tight">
                <p className="text-sm font-semibold text-ink whitespace-nowrap">{user?.name}</p>
                <p className="text-xs text-ink-secondary whitespace-nowrap">{user?.district || user?.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ss-transition inline-flex min-h-[40px] items-center gap-1.5 rounded-control border border-border bg-white px-3 text-sm font-semibold text-ink hover:bg-surface"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t('nav.logout')}</span>
              </button>
            </div>
          </div>

          {/* Mobile Menu Button (<768px) */}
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

          <nav className="flex-1 py-6 space-y-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[52px] items-center rounded-control px-4 text-lg font-semibold ${
                    isActive ? 'bg-brand-tint text-brand' : 'text-ink hover:bg-surface'
                  }`
                }
              >
                {t(item.labelKey)}
              </NavLink>
            ))}
          </nav>

          <div className="space-y-4 border-t border-border pt-4">
            <LanguageToggle />
            <div className="flex items-center justify-between">
              <div className="text-sm">
                <p className="font-semibold text-ink">{user?.name}</p>
                <p className="text-ink-secondary">{user?.district || user?.role}</p>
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

      {/* Full-width centered content (max 1200px) */}
      <main className="flex-1 mx-auto w-full max-w-content px-4 sm:px-6 py-8 print-container">
        <Outlet />
      </main>

      {/* Mandatory safety disclaimer footer */}
      <footer className="no-print border-t border-border bg-white px-6 py-4 text-center text-sm text-ink-secondary">
        {t('app.footerDisclaimer')}
      </footer>
    </div>
  );
}
