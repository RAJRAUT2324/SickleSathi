import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  HeartPulse,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Stethoscope,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandMark, CellsIllustration } from './components/BrandMark';

const ASHA_URL = (import.meta.env.VITE_ASHA_URL || 'http://localhost:5173/login').replace(/\/$/, '');
const DOCTOR_URL = (import.meta.env.VITE_DOCTOR_URL || 'http://localhost:5174/login').replace(/\/$/, '');

export default function App() {
  const { t, i18n } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  const changeLang = (lang: 'en' | 'mr' | 'hi') => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  const warnings = t('warningList', { returnObjects: true }) as string[];
  const steps = t('howSteps', { returnObjects: true }) as { title: string; body: string }[];
  const safetyPoints = t('safetyPoints', { returnObjects: true }) as { title: string; body: string }[];

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col">
      {/* 1. Sticky Top Bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <BrandMark size={34} />
            <span className="font-heading text-lg font-bold tracking-tight text-ink">
              {t('brand')}
            </span>
          </a>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary">
            <a href="#about" className="ss-transition text-sm font-medium text-ink-secondary hover:text-brand">
              {t('navAbout')}
            </a>
            <a href="#warnings" className="ss-transition text-sm font-medium text-ink-secondary hover:text-brand">
              {t('navWarnings')}
            </a>
            <a href="#how-it-works" className="ss-transition text-sm font-medium text-ink-secondary hover:text-brand">
              {t('navHow')}
            </a>
            <a href="#safety" className="ss-transition text-sm font-medium text-ink-secondary hover:text-brand">
              {t('navSafety')}
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center rounded-control border border-border bg-surface p-0.5" role="group" aria-label="Language">
              {(['en', 'mr', 'hi'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLang(lang)}
                  className={`ss-transition min-h-[34px] rounded-[6px] px-2.5 text-sm font-medium leading-snug ${
                    i18n.language === lang ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                </button>
              ))}
            </div>
            <a
              href={ASHA_URL}
              className="ss-transition inline-flex min-h-[44px] items-center justify-center rounded-control border border-brand bg-white px-3.5 text-sm font-semibold text-brand hover:bg-brand-tint whitespace-nowrap"
            >
              {t('ashaLoginBtn')}
            </a>
            <a
              href={DOCTOR_URL}
              className="ss-transition inline-flex min-h-[44px] items-center justify-center rounded-control bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-hover whitespace-nowrap"
            >
              {t('doctorLoginBtn')}
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-control border border-border text-ink"
            aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-border bg-white px-4 py-4 space-y-4">
            <div className="flex flex-col gap-2">
              <a href="#about" onClick={() => setMenuOpen(false)} className="py-2 text-base font-medium text-ink">
                {t('navAbout')}
              </a>
              <a href="#warnings" onClick={() => setMenuOpen(false)} className="py-2 text-base font-medium text-ink">
                {t('navWarnings')}
              </a>
              <a href="#how-it-works" onClick={() => setMenuOpen(false)} className="py-2 text-base font-medium text-ink">
                {t('navHow')}
              </a>
              <a href="#safety" onClick={() => setMenuOpen(false)} className="py-2 text-base font-medium text-ink">
                {t('navSafety')}
              </a>
            </div>
            <div className="flex gap-1.5">
              {(['en', 'mr', 'hi'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLang(lang)}
                  className={`min-h-[44px] flex-1 rounded-control border text-sm font-medium ${
                    i18n.language === lang ? 'border-brand bg-brand text-white' : 'border-border bg-surface text-ink'
                  }`}
                >
                  {lang === 'en' ? 'English' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <a href={ASHA_URL} className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-brand px-4 font-semibold text-brand">
                {t('ashaLoginBtn')}
              </a>
              <a href={DOCTOR_URL} className="inline-flex min-h-[44px] items-center justify-center rounded-control bg-brand px-4 font-semibold text-white">
                {t('doctorLoginBtn')}
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* 2. Hero */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto max-w-content px-4 sm:px-6 py-12 sm:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-6">
                <p className="inline-flex items-center rounded-full bg-brand-tint px-3.5 py-1 text-sm font-semibold text-brand">
                  {t('heroEyebrow')}
                </p>
                <h1 className="font-heading text-3xl sm:text-[36px] font-bold leading-[1.2] tracking-tight text-ink">
                  {t('heroTitle')}
                </h1>
                <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl">
                  {t('heroSub')}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="rounded-card border border-border bg-white p-5 shadow-card flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                        <Users className="h-5 w-5" />
                      </div>
                      <h2 className="font-heading text-[18px] font-bold text-ink">{t('roleAshaTitle')}</h2>
                      <p className="text-sm text-ink-secondary leading-relaxed">{t('roleAshaDesc')}</p>
                    </div>
                    <a
                      href={ASHA_URL}
                      className="ss-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control border border-brand bg-white px-4 font-semibold text-brand hover:bg-brand-tint"
                    >
                      {t('loginAction')}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>

                  <div className="rounded-card border border-border bg-white p-5 shadow-card flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                        <Stethoscope className="h-5 w-5" />
                      </div>
                      <h2 className="font-heading text-[18px] font-bold text-ink">{t('roleDoctorTitle')}</h2>
                      <p className="text-sm text-ink-secondary leading-relaxed">{t('roleDoctorDesc')}</p>
                    </div>
                    <a
                      href={DOCTOR_URL}
                      className="ss-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control bg-brand px-4 font-semibold text-white hover:bg-brand-hover"
                    >
                      {t('loginAction')}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>

                  <div className="rounded-card border border-border bg-white p-5 shadow-card flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <h2 className="font-heading text-[18px] font-bold text-ink">{t('roleAdminTitle')}</h2>
                      <p className="text-sm text-ink-secondary leading-relaxed">{t('roleAdminDesc')}</p>
                    </div>
                    <a
                      href={DOCTOR_URL}
                      className="ss-transition inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 font-semibold text-ink hover:border-brand hover:text-brand"
                    >
                      {t('adminLoginBtn')}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex justify-center">
                <CellsIllustration />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Understanding sickle cell disease */}
        <section id="about" className="mx-auto max-w-content px-4 sm:px-6 py-16">
          <h2 className="ss-heading-accent font-heading text-[28px] font-bold text-ink mb-8">
            {t('aboutTitle')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="rounded-card border border-border bg-white p-6 shadow-card space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                <HeartPulse className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-[18px] font-bold">{t('aboutWhatTitle')}</h3>
              <p className="text-base text-ink-secondary leading-relaxed">{t('aboutWhatBody')}</p>
            </article>

            <article className="rounded-card border border-border bg-white p-6 shadow-card space-y-4">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                <GitBranch className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-[18px] font-bold">{t('aboutInheritTitle')}</h3>
              <p className="text-sm text-ink-secondary leading-relaxed">{t('aboutInheritBody')}</p>
              <div className="rounded-control border border-border bg-surface p-3 space-y-2">
                <p className="text-xs font-semibold text-ink-secondary text-center">{t('inheritParents')}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-control border border-red-200 bg-risk-highBg p-2">
                    <div className="font-heading text-lg font-bold text-risk-redflag">25%</div>
                    <div className="text-xs font-medium text-ink">{t('inheritDisease')}</div>
                  </div>
                  <div className="rounded-control border border-amber-200 bg-risk-moderateBg p-2">
                    <div className="font-heading text-lg font-bold text-risk-moderate">50%</div>
                    <div className="text-xs font-medium text-ink">{t('inheritCarrier')}</div>
                  </div>
                  <div className="rounded-control border border-green-200 bg-risk-lowBg p-2">
                    <div className="font-heading text-lg font-bold text-risk-low">25%</div>
                    <div className="text-xs font-medium text-ink">{t('inheritNormal')}</div>
                  </div>
                </div>
              </div>
            </article>

            <article className="rounded-card border border-border bg-white p-6 shadow-card space-y-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                <MapPin className="h-5 w-5" />
              </div>
              <h3 className="font-heading text-[18px] font-bold">{t('aboutVidarbhaTitle')}</h3>
              <p className="text-base text-ink-secondary leading-relaxed">{t('aboutVidarbhaBody')}</p>
            </article>
          </div>
        </section>

        {/* 4. Warning signs */}
        <section id="warnings" className="bg-surface border-y border-border">
          <div className="mx-auto max-w-content px-4 sm:px-6 py-16">
            <div className="rounded-card border-2 border-risk-redflag bg-white p-6 sm:p-8 shadow-card space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-7 w-7 text-risk-redflag shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-heading text-[22px] sm:text-[28px] font-bold text-risk-redflag">
                      {t('warningTitle')}
                    </h2>
                    <p className="mt-1 text-base font-medium text-ink">
                      {t('warningEmergency')}
                    </p>
                  </div>
                </div>
                <a
                  href="tel:108"
                  className="ss-transition inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-risk-redflag px-5 font-semibold text-white hover:bg-red-800 shrink-0"
                >
                  <Phone className="h-4 w-4" />
                  {t('call108')}
                </a>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {warnings.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 rounded-control border border-red-200 bg-risk-redflagBg px-3.5 py-2.5 text-base font-medium text-ink"
                  >
                    <span className="mt-2 h-2 w-2 rounded-full bg-risk-redflag shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5. How SickleSathi helps */}
        <section id="how-it-works" className="mx-auto max-w-content px-4 sm:px-6 py-16">
          <h2 className="ss-heading-accent font-heading text-[28px] font-bold text-ink mb-8">
            {t('howTitle')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((step, idx) => (
              <div key={step.title} className="rounded-card border border-border bg-white p-6 shadow-card space-y-3">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-tint font-heading text-base font-bold text-brand">
                  {idx + 1}
                </div>
                <h3 className="font-heading text-[18px] font-bold leading-snug">{step.title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Built for safety */}
        <section id="safety" className="border-t border-border bg-surface">
          <div className="mx-auto max-w-content px-4 sm:px-6 py-16">
            <h2 className="ss-heading-accent font-heading text-[28px] font-bold text-ink mb-8">
              {t('safetyTitle')}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[ClipboardList, ShieldCheck, WifiOff].map((Icon, idx) => (
                <div key={safetyPoints[idx].title} className="rounded-card border border-border bg-white p-6 shadow-card space-y-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-[18px] font-bold">{safetyPoints[idx].title}</h3>
                  <p className="text-base text-ink-secondary leading-relaxed">{safetyPoints[idx].body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 7. Footer */}
      <footer className="border-t border-border bg-white">
        <div className="mx-auto max-w-content px-4 sm:px-6 py-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <BrandMark size={28} />
              <span className="font-heading text-base font-bold text-ink">{t('brand')}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary">
              <CheckCircle2 className="h-4 w-4 text-brand" />
              {t('footerTeamLabel')}: {t('footerTeam')}
            </div>
          </div>

          <p className="text-sm font-semibold text-ink">{t('footerDisclaimer')}</p>
          <p className="text-sm text-ink-secondary">
            <span className="font-semibold text-ink">{t('footerSourcesLabel')}:</span> {t('footerSources')}
          </p>
        </div>
      </footer>
    </div>
  );
}
