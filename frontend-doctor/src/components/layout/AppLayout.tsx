import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  SlidersHorizontal,
  Stethoscope,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import { USE_MOCK } from '@/lib/api';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.overview', icon: Activity, end: true },
  { to: '/analytics', labelKey: 'nav.analytics', icon: BarChart3, end: false },
  { to: '/rules', labelKey: 'nav.rules', icon: SlidersHorizontal, end: false },
  { to: '/referrals', labelKey: 'nav.referrals', icon: ClipboardList, end: false },
  { to: '/handover', labelKey: 'nav.handover', icon: FileText, end: false },
];

export function AppLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label={sidebarOpen ? t('nav.closeMenu') : t('nav.openMenu')}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-white">
              <Stethoscope className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="text-base font-bold text-slate-900">{t('app.name')}</p>
              <p className="text-xs font-medium text-slate-500">{t('app.portalTitle')}</p>
            </div>
          </div>
          <Badge variant="outline" className="hidden sm:inline-flex ml-2">
            {USE_MOCK ? t('app.mockModeBadge') : t('app.liveApiBadge')}
          </Badge>
        </div>

        <div className="flex items-center gap-3">
          <LanguageToggle />
          <div className="hidden md:flex flex-col text-right leading-tight">
            <span className="text-sm font-semibold text-slate-900">{user?.name}</span>
            <span className="text-xs text-slate-500">
              {user?.role} {user?.district ? `· ${user.district}` : ''}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t('nav.logout')}</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            className="no-print fixed inset-0 z-20 bg-slate-900/30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar Navigation */}
        <aside
          aria-label="Primary navigation"
          className={`no-print fixed inset-y-0 left-0 z-20 mt-16 w-64 border-r border-slate-200 bg-white transition-transform duration-150 lg:static lg:mt-0 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="p-4">
            <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('app.districtDashboard')}
            </p>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-md px-3 py-2.5 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        isActive
                          ? 'bg-primary-soft text-primary border border-blue-200'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{t(item.labelKey)}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col min-w-0">
          <main className="flex-1 p-4 sm:p-6 lg:p-8 print-container">
            <div className="mx-auto max-w-7xl print-container">
              <Outlet />
            </div>
          </main>

          {/* Mandatory safety disclaimer footer */}
          <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-center text-sm text-slate-600">
            {t('app.footerDisclaimer')}
          </footer>
        </div>
      </div>
    </div>
  );
}
