import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Compass,
  HeartPulse,
  Lock,
  Mic,
  Phone,
  ShieldCheck,
  Stethoscope,
  Users,
  WifiOff,
} from 'lucide-react';
import { BrandMark, CareMeshIllustration } from './components/BrandMark';

const ASHA_URL = (import.meta.env.VITE_ASHA_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
const DOCTOR_URL = (import.meta.env.VITE_DOCTOR_URL || 'http://127.0.0.1:5174').replace(/\/$/, '');
const ADMIN_URL = (import.meta.env.VITE_ADMIN_URL || `${DOCTOR_URL}/admin`).replace(/\/$/, '');

export default function App() {
  const { t, i18n } = useTranslation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const changeLang = (lang: 'en' | 'mr' | 'hi') => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  const valueCards = t('valueCards', { returnObjects: true }) as { title: string; body: string }[];
  const warnings = t('warningList', { returnObjects: true }) as string[];
  const valueIcons = [Compass, Activity, HeartPulse, WifiOff];

  const inheritanceRows = [
    { label: t('inheritDisease'), pct: 25, color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' },
    { label: t('inheritCarrier'), pct: 50, color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
    { label: t('inheritNormal'), pct: 25, color: '#0F766E', bg: '#F0FDFA', border: '#99F6E4' },
  ];

  const currentLang = (i18n.language || 'en').slice(0, 2);

  return (
    <div className="min-h-screen w-full flex flex-col" style={{ backgroundColor: '#F8FAFC', color: '#0F172A' }}>
      {/* 1. Full-Width Sticky Header */}
      <header className={`lp-header ${scrolled ? 'lp-header--scrolled' : ''}`}>
        <div className="lp-container flex h-16 items-center justify-between gap-2 sm:gap-4">
          <a href="#top" className="flex items-center gap-2 shrink-0">
            <BrandMark size={32} />
            <span className="font-heading text-base sm:text-lg font-bold tracking-tight whitespace-nowrap" style={{ color: '#0F172A' }}>
              {t('brand')}
            </span>
          </a>

          <nav aria-label="Sections" className="hidden lg:flex items-center gap-6">
            <a href="#portals" className="text-sm font-semibold hover:text-[#0F766E] transition-colors whitespace-nowrap" style={{ color: '#334155' }}>
              {t('portalsTitle')}
            </a>
            <a href="#features" className="text-sm font-semibold hover:text-[#0F766E] transition-colors whitespace-nowrap" style={{ color: '#334155' }}>
              {t('navHow')}
            </a>
            <a href="#about" className="text-sm font-semibold hover:text-[#0F766E] transition-colors whitespace-nowrap" style={{ color: '#334155' }}>
              {t('navAbout')}
            </a>
            <a href="#warnings" className="text-sm font-semibold hover:text-[#B91C1C] transition-colors whitespace-nowrap" style={{ color: '#334155' }}>
              {t('navWarnings')}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lp-lang-group" role="group" aria-label="Language">
              {(['en', 'mr', 'hi'] as const).map((lang) => {
                const active = currentLang === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => changeLang(lang)}
                    aria-pressed={active}
                    className={`lp-lang-btn ${active ? 'lp-lang-btn--active' : ''}`}
                  >
                    {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                  </button>
                );
              })}
            </div>

            <a
              href="tel:108"
              style={{
                border: '1.5px solid #B91C1C',
                color: '#B91C1C',
                backgroundColor: '#FFFFFF',
                minHeight: '36px',
              }}
              className="inline-flex items-center gap-1.5 rounded-[8px] px-2.5 sm:px-3 text-xs sm:text-sm font-bold whitespace-nowrap hover:bg-[#FEF2F2] transition-colors"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('emergencyBtn')}</span>
              <span className="sm:hidden">108</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">
        {/* 2. Full-Width Hero Band */}
        <section className="lp-hero-band py-12 sm:py-16 lg:py-20">
          <div className="lp-container grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 lp-fade-up">
              <div
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold"
                style={{
                  backgroundColor: '#CCFBF1',
                  border: '1px solid #5EEAD4',
                  color: '#0F766E',
                }}
              >
                <span className="lp-pulse-dot" aria-hidden="true" />
                <span>{t('heroBadge')}</span>
              </div>

              <h1
                className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.16]"
                style={{ color: '#0F172A' }}
              >
                {t('heroTitle')}
              </h1>

              <p className="text-base sm:text-lg leading-relaxed max-w-xl" style={{ color: '#475569' }}>
                {t('heroSub')}
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <a href="#portals" className="lp-btn-primary w-full sm:w-auto">
                  <span>{t('openPortalsCta')}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
                <a href="#warnings" className="lp-btn-outline w-full sm:w-auto">
                  <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: '#B91C1C' }} aria-hidden="true" />
                  <span>{t('navWarnings')}</span>
                </a>
              </div>

              {/* Subtle Reassuring At-a-Glance Strip */}
              <div
                className="grid grid-cols-3 gap-3 pt-4"
                style={{ borderTop: '1px solid #CBD5E1' }}
              >
                <div>
                  <p className="font-heading text-xl font-bold" style={{ color: '#0F766E' }}>5</p>
                  <p className="text-xs font-medium" style={{ color: '#475569' }}>Vidarbha &amp; Melghat Districts</p>
                </div>
                <div>
                  <p className="font-heading text-xl font-bold" style={{ color: '#1D4ED8' }}>12</p>
                  <p className="text-xs font-medium" style={{ color: '#475569' }}>Routed Health Facilities</p>
                </div>
                <div>
                  <p className="font-heading text-xl font-bold" style={{ color: '#334155' }}>EN/मराठी/हिंदी</p>
                  <p className="text-xs font-medium" style={{ color: '#475569' }}>Voice &amp; Read-Aloud</p>
                </div>
              </div>
            </div>

            {/* Right Visual Trust Card */}
            <div className="lg:col-span-6 lp-fade-up lp-delay-1">
              <div
                className="rounded-[16px] p-4 sm:p-6 space-y-4"
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1.5px solid #CBD5E1',
                  boxShadow: '0 8px 28px rgba(15, 23, 42, 0.06)',
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-1">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#0F766E' }}>
                    {t('navHow')}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4' }}
                  >
                    <span className="lp-pulse-dot" style={{ width: '7px', height: '7px' }} aria-hidden="true" />
                    {t('trustOffline')}
                  </span>
                </div>

                <CareMeshIllustration
                  householdLabel={t('meshHousehold')}
                  phcLabel={t('meshPhc')}
                  hospitalLabel={t('meshHospital')}
                  captionLabel={t('meshCaption')}
                />

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {[
                    { icon: WifiOff, text: t('trustOffline') },
                    { icon: Mic, text: t('trustVoice') },
                    { icon: Lock, text: t('trustPrivacy') },
                  ].map(({ icon: Icon, text }) => (
                    <span
                      key={text}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #CBD5E1',
                        color: '#334155',
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" style={{ color: '#0F766E' }} aria-hidden="true" />
                      {text}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Full-Width Workspace Cards Band (#FFFFFF) */}
        <section
          id="portals"
          className="w-full py-16 sm:py-20 scroll-mt-16"
          style={{
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <div className="lp-container space-y-8">
            <div className="max-w-2xl space-y-2">
              <span
                className="inline-block rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wider"
                style={{ backgroundColor: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4' }}
              >
                Role-Protected Workspaces
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold" style={{ color: '#0F172A' }}>
                {t('portalsTitle')}
              </h2>
              <p className="text-sm sm:text-base" style={{ color: '#475569' }}>
                {t('portalsSub')}
              </p>
            </div>

            <div className="lp-grid-3">
              {/* ASHA Worker Card — Teal stripe */}
              <a href={ASHA_URL} className="lp-portal-card lp-portal-card--teal lp-fade-up lp-delay-1">
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div
                      className="inline-flex h-12 w-12 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: '#F0FDFA', border: '1px solid #99F6E4', color: '#0F766E' }}
                    >
                      <Users className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full" style={{ backgroundColor: '#F0FDFA', color: '#0F766E' }}>
                      PWA · Mobile
                    </span>
                  </div>
                  <h3 className="font-heading text-xl font-bold" style={{ color: '#0F172A' }}>
                    {t('roleAshaTitle')}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#475569' }}>
                    {t('roleAshaDesc')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-bold pt-2" style={{ color: '#0F766E', borderTop: '1px solid #E2E8F0' }}>
                  <span>{t('roleAshaCta')}</span>
                  <ArrowRight className="lp-arrow-shift h-4 w-4" aria-hidden="true" />
                </span>
              </a>

              {/* Clinic Staff (PHC / Doctor) Card — Deep Slate Blue stripe */}
              <a href={DOCTOR_URL} className="lp-portal-card lp-portal-card--blue lp-fade-up lp-delay-2">
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div
                      className="inline-flex h-12 w-12 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1D4ED8' }}
                    >
                      <Stethoscope className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full" style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8' }}>
                      PHC · Doctor
                    </span>
                  </div>
                  <h3 className="font-heading text-xl font-bold" style={{ color: '#0F172A' }}>
                    {t('roleDoctorTitle')}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#475569' }}>
                    {t('roleDoctorDesc')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-bold pt-2" style={{ color: '#1D4ED8', borderTop: '1px solid #E2E8F0' }}>
                  <span>{t('roleDoctorCta')}</span>
                  <ArrowRight className="lp-arrow-shift h-4 w-4" aria-hidden="true" />
                </span>
              </a>

              {/* District Admin Card — Charcoal Slate stripe */}
              <a href={ADMIN_URL} className="lp-portal-card lp-portal-card--slate lp-fade-up lp-delay-3">
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div
                      className="inline-flex h-12 w-12 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: '#F1F5F9', border: '1px solid #CBD5E1', color: '#334155' }}
                    >
                      <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full" style={{ backgroundColor: '#F1F5F9', color: '#334155' }}>
                      District Ops
                    </span>
                  </div>
                  <h3 className="font-heading text-xl font-bold" style={{ color: '#0F172A' }}>
                    {t('roleAdminTitle')}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#475569' }}>
                    {t('roleAdminDesc')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-bold pt-2" style={{ color: '#334155', borderTop: '1px solid #E2E8F0' }}>
                  <span>{t('roleAdminCta')}</span>
                  <ArrowRight className="lp-arrow-shift h-4 w-4" aria-hidden="true" />
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* 4. Full-Width Value Blocks Band (#F8FAFC) */}
        <section
          id="features"
          className="w-full py-16 sm:py-20 scroll-mt-16"
          style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}
        >
          <div className="lp-container space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-heading text-2xl sm:text-3xl font-bold" style={{ color: '#0F172A' }}>
                {t('valuesTitle')}
              </h2>
              <p className="text-sm sm:text-base" style={{ color: '#475569' }}>
                {t('valuesSub')}
              </p>
            </div>

            <div className="lp-grid-4">
              {valueCards.map((card, idx) => {
                const Icon = valueIcons[idx] || ShieldCheck;
                return (
                  <article key={card.title} className="lp-info-card space-y-3">
                    <div
                      className="inline-flex h-11 w-11 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: '#F0FDFA', border: '1px solid #99F6E4', color: '#0F766E' }}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading text-base font-bold leading-snug" style={{ color: '#0F172A' }}>
                      {card.title}
                    </h3>
                    <p className="text-sm leading-relaxed" style={{ color: '#475569' }}>
                      {card.body}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Full-Width Inheritance Band (#FFFFFF) */}
        <section
          id="about"
          className="w-full py-16 sm:py-20 scroll-mt-16"
          style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #E2E8F0' }}
        >
          <div className="lp-container">
            <div
              className="rounded-[16px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              style={{
                backgroundColor: '#F8FAFC',
                border: '1.5px solid #CBD5E1',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div className="lg:col-span-5 space-y-3">
                <span
                  className="inline-flex rounded-full px-3 py-1 text-xs font-bold"
                  style={{ backgroundColor: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4' }}
                >
                  {t('inheritParents')}
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold" style={{ color: '#0F172A' }}>
                  {t('aboutTitle')}
                </h2>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: '#475569' }}>
                  {t('aboutInheritBody')}
                </p>
                <p className="text-xs leading-relaxed pt-1" style={{ color: '#64748B' }}>
                  {t('inheritNote')}
                </p>
              </div>

              <div className="lg:col-span-7 space-y-4">
                {inheritanceRows.map((row, idx) => (
                  <div
                    key={row.label}
                    className="rounded-[12px] p-4 space-y-2"
                    style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${row.border}` }}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-2 font-semibold" style={{ color: '#0F172A' }}>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} aria-hidden="true" />
                        {row.label}
                      </span>
                      <span className="font-heading text-lg font-bold" style={{ color: row.color }}>
                        {row.pct}%
                      </span>
                    </div>
                    <div
                      className="h-3 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: row.bg, border: `1px solid ${row.border}` }}
                    >
                      <div
                        className="lp-bar-fill h-full rounded-full"
                        style={{
                          width: `${row.pct}%`,
                          backgroundColor: row.color,
                          animationDelay: `${idx * 120}ms`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6. Full-Width Emergency Warning Signs Band (#F8FAFC) */}
        <section id="warnings" className="w-full py-16 sm:py-20 scroll-mt-16" style={{ backgroundColor: '#F8FAFC' }}>
          <div className="lp-container">
            <div
              className="rounded-[16px] p-6 sm:p-8 space-y-6"
              style={{
                backgroundColor: '#FFFFFF',
                border: '1.5px solid #FECACA',
                borderLeft: '6px solid #B91C1C',
                boxShadow: '0 6px 20px rgba(185, 28, 28, 0.06)',
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] shrink-0"
                    style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C' }}
                  >
                    <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-heading text-xl sm:text-2xl font-bold" style={{ color: '#0F172A' }}>
                      {t('warningTitle')}
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: '#475569' }}>
                      {t('warningEmergency')}
                    </p>
                  </div>
                </div>

                <a href="tel:108" className="lp-btn-emergency w-full sm:w-auto shrink-0">
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('call108')}</span>
                </a>
              </div>

              <ul className="lp-grid-3">
                {warnings.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 rounded-[10px] px-4 py-3 text-sm font-medium"
                    style={{
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #FECACA',
                      color: '#0F172A',
                    }}
                  >
                    <span
                      className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: '#B91C1C' }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      {/* 7. Full-Width Structured Dark Slate Footer (#0F172A) */}
      <footer className="w-full" style={{ backgroundColor: '#0F172A', color: '#E2E8F0', borderTop: '1px solid #1E293B' }}>
        <div className="lp-container py-12 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandMark size={30} />
                <span className="font-heading text-lg font-bold" style={{ color: '#FFFFFF' }}>
                  {t('brand')}
                </span>
              </div>
              <p className="text-sm leading-relaxed max-w-sm" style={{ color: '#94A3B8' }}>
                {t('footerTagline')}
              </p>
            </div>

            <div className="lg:col-span-3 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: '#5EEAD4' }}>
                {t('portalsTitle')}
              </p>
              <ul className="space-y-1.5 text-sm">
                <li>
                  <a href={ASHA_URL} className="hover:underline" style={{ color: '#CBD5E1' }}>
                    {t('roleAshaTitle')}
                  </a>
                </li>
                <li>
                  <a href={DOCTOR_URL} className="hover:underline" style={{ color: '#CBD5E1' }}>
                    {t('roleDoctorTitle')}
                  </a>
                </li>
                <li>
                  <a href={ADMIN_URL} className="hover:underline" style={{ color: '#CBD5E1' }}>
                    {t('roleAdminTitle')}
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: '#FCA5A5' }}>
                {t('emergencyBtn')}
              </p>
              <p className="text-sm" style={{ color: '#CBD5E1' }}>
                {t('warningEmergency')}
              </p>
              <a
                href="tel:108"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] px-3.5 text-sm font-bold"
                style={{ backgroundColor: '#B91C1C', color: '#FFFFFF' }}
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>{t('call108')}</span>
              </a>
            </div>
          </div>

          <div
            className="pt-6 flex flex-col gap-2 text-xs"
            style={{ borderTop: '1px solid #1E293B', color: '#94A3B8' }}
          >
            <p className="text-sm font-semibold" style={{ color: '#F8FAFC' }}>
              {t('footerDisclaimer')}
            </p>
            <p>
              <strong style={{ color: '#CBD5E1' }}>{t('footerSourcesLabel')}:</strong> {t('footerSources')}
            </p>
            <p className="text-[11px] pt-1" style={{ color: '#64748B' }}>
              Made by Team Antardrushti
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
