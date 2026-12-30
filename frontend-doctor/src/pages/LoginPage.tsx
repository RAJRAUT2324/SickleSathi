import { FormEvent, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mic,
  ShieldCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { homeRouteForRole, useAuth } from '@/lib/auth';
import { findDemoUser, saveDemoUser } from '@/lib/demoUsers';
import type { ApiError, Language } from '@/types/contract';

type PortalMode = 'clinical' | 'admin';

function ClinicalShieldMark({ accent = '#1D4ED8', size = 34 }: { accent?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="#FFFFFF" stroke={accent} strokeWidth="1.2" strokeOpacity="0.4" />
      <path d="M18 6.5L27 10.2V17.4C27 23.1 23.1 27.6 18 29.5C12.9 27.6 9 23.1 9 17.4V10.2L18 6.5Z" fill="#FFFFFF" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M18 13.5V22.5M13.5 18H22.5" stroke="#B91C1C" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function DoctorIllustration() {
  return (
    <svg viewBox="0 0 380 220" className="w-full max-w-[380px] h-auto" fill="none" role="img" aria-label="Clinical triage EKG and summary illustration">
      <rect x="6" y="6" width="368" height="208" rx="16" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.5" />
      {/* 5-second summary card silhouette */}
      <rect x="30" y="34" width="170" height="122" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.4" />
      <rect x="46" y="50" width="84" height="10" rx="5" fill="#1D4ED8" fillOpacity="0.85" />
      <rect x="46" y="68" width="118" height="6" rx="3" fill="#CBD5E1" />
      <rect x="46" y="84" width="54" height="18" rx="6" fill="#EFF6FF" stroke="#BFDBFE" />
      <rect x="108" y="84" width="60" height="18" rx="6" fill="#FEF2F2" stroke="#FECACA" />
      <rect x="46" y="114" width="136" height="28" rx="6" fill="#FFFFFF" stroke="#E2E8F0" />
      {/* Animated EKG stroke-dash line */}
      <path
        d="M52 128H78L88 118L98 138L110 116L120 132L130 128H176"
        stroke="#1D4ED8"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="cd-ekg-line"
      />
      {/* Right live triage status cards */}
      <rect x="218" y="34" width="132" height="54" rx="10" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.4" />
      <circle cx="242" cy="61" r="8" fill="#1D4ED8" />
      <rect x="260" y="51" width="72" height="8" rx="4" fill="#1D4ED8" fillOpacity="0.35" />
      <rect x="260" y="65" width="48" height="6" rx="3" fill="#93C5FD" />

      <rect x="218" y="102" width="132" height="54" rx="10" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1.4" />
      <circle cx="242" cy="129" r="8" fill="#B91C1C" />
      <rect x="260" y="119" width="72" height="8" rx="4" fill="#B91C1C" fillOpacity="0.4" />
      <rect x="260" y="133" width="54" height="6" rx="3" fill="#FCA5A5" />

      <text x="190" y="190" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="600" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        Pre-Consult · Tele-Triage · Stock Routing
      </text>
    </svg>
  );
}

function AdminIllustration() {
  return (
    <svg viewBox="0 0 380 220" className="w-full max-w-[380px] h-auto" fill="none" role="img" aria-label="District surveillance radar and analytics illustration">
      <rect x="6" y="6" width="368" height="208" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      {/* Left Vidarbha radar grid */}
      <rect x="28" y="34" width="164" height="128" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.3" />
      <line x1="28" y1="76" x2="192" y2="76" stroke="#E2E8F0" strokeDasharray="3 4" />
      <line x1="28" y1="118" x2="192" y2="118" stroke="#E2E8F0" strokeDasharray="3 4" />
      <line x1="82" y1="34" x2="82" y2="162" stroke="#E2E8F0" strokeDasharray="3 4" />
      <line x1="138" y1="34" x2="138" y2="162" stroke="#E2E8F0" strokeDasharray="3 4" />
      {/* Pulsing radar ring */}
      <circle cx="84" cy="76" r="18" stroke="#B91C1C" strokeWidth="1.8" strokeOpacity="0.6" className="cd-radar-pulse" />
      <circle cx="84" cy="76" r="7" fill="#B91C1C" />
      <circle cx="136" cy="96" r="5" fill="#334155" />
      <circle cx="152" cy="134" r="5" fill="#334155" />
      <circle cx="102" cy="126" r="5" fill="#0F766E" />

      {/* Right animated surveillance bar chart */}
      <rect x="210" y="34" width="142" height="128" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.3" />
      <rect x="228" y="102" width="18" height="44" rx="4" fill="#334155" className="cd-bar-anim" style={{ animationDelay: '0ms' }} />
      <rect x="256" y="76" width="18" height="70" rx="4" fill="#0F766E" className="cd-bar-anim" style={{ animationDelay: '220ms' }} />
      <rect x="284" y="90" width="18" height="56" rx="4" fill="#334155" className="cd-bar-anim" style={{ animationDelay: '440ms' }} />
      <rect x="312" y="58" width="18" height="88" rx="4" fill="#B91C1C" className="cd-bar-anim" style={{ animationDelay: '660ms' }} />

      {/* Device shield badge */}
      <circle cx="344" cy="36" r="16" fill="#334155" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M344 28L350 31V36.5C350 40.2 347.4 43.2 344 44.5C340.6 43.2 338 40.2 338 36.5V31L344 28Z" fill="#FFFFFF" />

      <text x="190" y="192" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="600" fontFamily="Inter, Noto Sans Devanagari, sans-serif">
        Surveillance Signals · Governance · Devices
      </text>
    </svg>
  );
}

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const cameFromAdmin = ((location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '').startsWith('/admin');

  const [portalMode, setPortalMode] = useState<PortalMode>(cameFromAdmin ? 'admin' : 'clinical');
  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin');

  // Sign-in state
  const [username, setUsername] = useState(cameFromAdmin ? 'admin1' : 'doctor1');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  // Register (Demo) state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regSubRole, setRegSubRole] = useState<'DOCTOR' | 'PHC_NURSE'>('DOCTOR');
  const [regFacility, setRegFacility] = useState('Wardha Rural PHC');
  const [regDistrict, setRegDistrict] = useState('Amravati');
  const [regConsent, setRegConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cameFromAdmin) {
      setPortalMode('admin');
      setUsername('admin1');
    }
  }, [cameFromAdmin]);

  const accent = portalMode === 'admin' ? '#334155' : '#1D4ED8';
  const accentHover = portalMode === 'admin' ? '#1E293B' : '#1E40AF';
  const panelBg = portalMode === 'admin' ? '#F1F5F9' : '#EFF6FF';
  const panelBorder = portalMode === 'admin' ? '#CBD5E1' : '#BFDBFE';
  const currentLang = (i18n.language || 'en').slice(0, 2) as Language;

  const switchPortalMode = (next: PortalMode) => {
    setPortalMode(next);
    setUsername(next === 'admin' ? 'admin1' : 'doctor1');
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const changeLanguage = (lang: Language) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!consentChecked) {
      setErrorMsg('Please confirm you understand this demo uses synthetic data only.');
      return;
    }
    if (!username.trim() || !password.trim()) {
      setErrorMsg(t('auth.loginRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login({ username: username.trim(), password });
      navigate(homeRouteForRole(loggedIn.role), { replace: true });
    } catch (err) {
      const localDemo = findDemoUser(username.trim());
      if (localDemo && localDemo.password === password) {
        setInfoMsg(
          'Demo account created locally. For full live backend APIs, sign in with the seeded account: doctor1, nurse1, or admin1.'
        );
      } else {
        const apiErr = err as Partial<ApiError>;
        if (apiErr?.error === 'FORBIDDEN_ROLE') {
          setErrorMsg(t('auth.roleError'));
        } else {
          setErrorMsg(t('auth.invalidCredentials'));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanUser = regUsername.trim().replace(/\s+/g, '');
    if (!regName.trim() || !cleanUser) {
      setErrorMsg('Full name and username (without spaces) are required.');
      return;
    }
    if (regPassword.length < 4 || regPassword !== regConfirm) {
      setErrorMsg('Password must be at least 4 characters and match confirmation.');
      return;
    }
    if (!regConsent) {
      setErrorMsg('Please confirm synthetic demo data acknowledgement.');
      return;
    }
    saveDemoUser({
      fullName: regName.trim(),
      username: cleanUser,
      password: regPassword,
      role: portalMode === 'admin' ? 'ADMIN' : regSubRole,
      facility: portalMode === 'clinical' ? regFacility.trim() : undefined,
      district: portalMode === 'admin' ? regDistrict : undefined,
      createdAt: new Date().toISOString(),
    });
    setUsername(cleanUser);
    setPassword('');
    setAuthTab('signin');
    setInfoMsg(`Temporary local demo account "${cleanUser}" saved in this browser only.`);
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2" style={{ backgroundColor: '#F8FAFC', color: '#0F172A' }}>
      {/* Left Half: Role Storytelling Panel */}
      <div
        className={`${portalMode === 'admin' ? 'cd-grid-slate' : 'cd-grid-blue'} flex flex-col justify-between p-6 sm:p-10 lg:p-12 transition-colors duration-200`}
        style={{
          backgroundColor: panelBg,
          borderBottom: `1px solid ${panelBorder}`,
          borderRight: `1px solid ${panelBorder}`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ClinicalShieldMark accent={accent} size={36} />
            <span className="font-heading text-xl font-bold" style={{ color: '#0F172A' }}>
              {t('app.name')}
            </span>
          </div>
          <span
            className="rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: '#FFFFFF', color: accent, border: `1px solid ${panelBorder}` }}
          >
            {portalMode === 'admin' ? 'District Admin' : 'Doctor / PHC'}
          </span>
        </div>

        <div className="my-6 lg:my-0 flex flex-col items-center lg:items-start gap-5 max-w-lg">
          <div className="hidden sm:block w-full">
            {portalMode === 'admin' ? <AdminIllustration /> : <DoctorIllustration />}
          </div>
          <div className="space-y-2 text-center lg:text-left">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold leading-snug" style={{ color: '#0F172A' }}>
              {portalMode === 'admin' ? 'District-wide visibility.' : 'Maximum clinical context in minimum time.'}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: '#334155' }}>
              {portalMode === 'admin'
                ? 'Early surveillance signals, incentive approvals, and secure device management.'
                : 'Pre-consult summaries, tele-triage, and live stock routing.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
          {[
            { icon: WifiOff, label: 'Offline-Ready' },
            { icon: Mic, label: 'EN / मराठी / हिंदी' },
            { icon: Lock, label: 'Privacy-First' },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: '#FFFFFF', border: `1px solid ${panelBorder}`, color: accent }}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Right Half: Form Panel */}
      <div className="flex flex-col min-h-full" style={{ backgroundColor: '#F8FAFC' }}>
        <div className="flex items-center justify-end p-4 sm:p-6">
          <div
            className="inline-flex items-center rounded-[9px] p-0.5"
            style={{ backgroundColor: '#FFFFFF', border: '1.5px solid #CBD5E1' }}
            role="group"
            aria-label="Language"
          >
            {(['en', 'mr', 'hi'] as const).map((lang) => {
              const active = currentLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLanguage(lang)}
                  style={{
                    backgroundColor: active ? '#0F766E' : 'transparent',
                    color: active ? '#FFFFFF' : '#334155',
                    minHeight: '34px',
                  }}
                  className="rounded-[6px] px-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
                </button>
              );
            })}
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-8 pb-8">
          <div
            className="cd-auth-fade w-full max-w-md rounded-[16px] p-6 sm:p-7 space-y-5"
            style={{
              backgroundColor: '#FFFFFF',
              border: '1.5px solid #CBD5E1',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
            }}
          >
            {/* Role Pill Switcher (Doctor / PHC <-> District Admin) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchPortalMode('clinical')}
                style={{
                  backgroundColor: portalMode === 'clinical' ? '#1D4ED8' : '#F1F5F9',
                  color: portalMode === 'clinical' ? '#FFFFFF' : '#334155',
                  border: `1.5px solid ${portalMode === 'clinical' ? '#1D4ED8' : '#CBD5E1'}`,
                  minHeight: '38px',
                }}
                className="flex-1 rounded-full text-xs font-bold transition-colors"
              >
                Doctor / PHC
              </button>
              <button
                type="button"
                onClick={() => switchPortalMode('admin')}
                style={{
                  backgroundColor: portalMode === 'admin' ? '#334155' : '#F1F5F9',
                  color: portalMode === 'admin' ? '#FFFFFF' : '#334155',
                  border: `1.5px solid ${portalMode === 'admin' ? '#334155' : '#CBD5E1'}`,
                  minHeight: '38px',
                }}
                className="flex-1 rounded-full text-xs font-bold transition-colors"
              >
                District Admin
              </button>
            </div>

            {/* Sign in | Register (Demo) Tabs */}
            <div
              className="grid grid-cols-2 rounded-[10px] p-1 gap-1"
              style={{ backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0' }}
            >
              <button
                type="button"
                onClick={() => { setAuthTab('signin'); setErrorMsg(null); }}
                style={{
                  backgroundColor: authTab === 'signin' ? '#FFFFFF' : 'transparent',
                  color: authTab === 'signin' ? accent : '#475569',
                  boxShadow: authTab === 'signin' ? '0 1px 3px rgba(15,23,42,0.08)' : 'none',
                }}
                className="min-h-[40px] rounded-[7px] text-sm font-bold transition-all"
              >
                {t('auth.signIn')}
              </button>
              <button
                type="button"
                onClick={() => { setAuthTab('register'); setErrorMsg(null); }}
                style={{
                  backgroundColor: authTab === 'register' ? '#FFFFFF' : 'transparent',
                  color: authTab === 'register' ? accent : '#475569',
                  boxShadow: authTab === 'register' ? '0 1px 3px rgba(15,23,42,0.08)' : 'none',
                }}
                className="min-h-[40px] rounded-[7px] text-sm font-bold transition-all"
              >
                Register (Demo)
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[10px] px-4 py-3 text-sm font-medium"
                style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C' }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-[10px] px-4 py-3 text-sm font-medium"
                style={{ backgroundColor: '#F0FDFA', border: '1px solid #99F6E4', color: '#0F766E' }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {authTab === 'signin' ? (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="doc-username" className="block text-sm font-semibold mb-1.5" style={{ color: '#0F172A' }}>
                    {t('auth.username')}
                  </label>
                  <input
                    id="doc-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={portalMode === 'admin' ? 'admin1' : 'doctor1 or nurse1'}
                    style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A', backgroundColor: '#FFFFFF' }}
                    className="w-full rounded-[9px] px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-offset-1"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="doc-password" className="block text-sm font-semibold mb-1.5" style={{ color: '#0F172A' }}>
                    {t('auth.password')}
                  </label>
                  <div className="relative">
                    <input
                      id="doc-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('auth.passwordPlaceholder')}
                      style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A', backgroundColor: '#FFFFFF' }}
                      className="w-full rounded-[9px] px-3.5 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-offset-1"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-[7px]"
                      style={{ color: '#475569' }}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <label
                  className="flex items-start gap-2.5 rounded-[10px] p-3 cursor-pointer"
                  style={{ backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1' }}
                >
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ accentColor: accent }}
                  />
                  <span className="text-xs leading-snug" style={{ color: '#334155' }}>
                    I understand this demo uses synthetic data for decision-support and triage only.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    backgroundColor: accent,
                    color: '#FFFFFF',
                    minHeight: '48px',
                    boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = accentHover; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = accent; }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] text-sm font-bold hover:-translate-y-0.5 transition-all disabled:opacity-60"
                >
                  <ShieldCheck className="h-5 w-5" />
                  <span>{submitting ? t('auth.signingIn') : t('auth.signIn')}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <p
                  className="rounded-[8px] px-3 py-2 text-xs font-medium"
                  style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E' }}
                >
                  Temporary local demo registration — saved in this browser only.
                </p>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={portalMode === 'admin' ? 'e.g. District Officer' : 'e.g. Dr. Rajesh Kulkarni'}
                    style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A' }}
                    className="w-full rounded-[9px] px-3 text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Username (no spaces)</label>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value.replace(/\s+/g, ''))}
                    placeholder={portalMode === 'admin' ? 'e.g. admin_amravati' : 'e.g. dr_melghat'}
                    style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A' }}
                    className="w-full rounded-[9px] px-3 text-sm focus:outline-none"
                  />
                </div>

                {portalMode === 'clinical' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Clinical Role</label>
                      <select
                        value={regSubRole}
                        onChange={(e) => setRegSubRole(e.target.value as 'DOCTOR' | 'PHC_NURSE')}
                        style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A', backgroundColor: '#FFFFFF' }}
                        className="w-full rounded-[9px] px-3 text-sm"
                      >
                        <option value="DOCTOR">Doctor</option>
                        <option value="PHC_NURSE">PHC Nurse</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Facility Name</label>
                      <input
                        type="text"
                        required
                        value={regFacility}
                        onChange={(e) => setRegFacility(e.target.value)}
                        style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A' }}
                        className="w-full rounded-[9px] px-3 text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>District</label>
                    <select
                      value={regDistrict}
                      onChange={(e) => setRegDistrict(e.target.value)}
                      style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A', backgroundColor: '#FFFFFF' }}
                      className="w-full rounded-[9px] px-3 text-sm"
                    >
                      {['Amravati', 'Wardha', 'Gadchiroli', 'Chandrapur', 'Nagpur'].map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Password</label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A' }}
                      className="w-full rounded-[9px] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#0F172A' }}>Confirm</label>
                    <input
                      type="password"
                      required
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      style={{ border: '1.5px solid #CBD5E1', minHeight: '44px', color: '#0F172A' }}
                      className="w-full rounded-[9px] px-3 text-sm"
                    />
                  </div>
                </div>

                <label
                  className="flex items-start gap-2.5 rounded-[10px] p-2.5 cursor-pointer"
                  style={{ backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1' }}
                >
                  <input
                    type="checkbox"
                    checked={regConsent}
                    onChange={(e) => setRegConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ accentColor: accent }}
                  />
                  <span className="text-xs leading-snug" style={{ color: '#334155' }}>
                    I confirm this is a temporary synthetic demo account.
                  </span>
                </label>

                <button
                  type="submit"
                  style={{ backgroundColor: accent, color: '#FFFFFF', minHeight: '46px' }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] text-sm font-bold transition-colors"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Create Temporary Demo Account</span>
                </button>
              </form>
            )}

            {/* One-click seeded demo account chips */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3.5 py-2.5 text-xs"
              style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', color: '#475569' }}
            >
              <span>Seeded:</span>
              <div className="flex flex-wrap gap-2">
                {portalMode === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => { setAuthTab('signin'); setUsername('admin1'); setErrorMsg(null); setInfoMsg(null); }}
                    style={{ color: accent }}
                    className="font-mono font-bold hover:underline"
                  >
                    admin1
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => { setAuthTab('signin'); setUsername('doctor1'); setErrorMsg(null); setInfoMsg(null); }}
                      style={{ color: '#1D4ED8' }}
                      className="font-mono font-bold hover:underline"
                    >
                      doctor1
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthTab('signin'); setUsername('nurse1'); setErrorMsg(null); setInfoMsg(null); }}
                      style={{ color: '#0F766E' }}
                      className="font-mono font-bold hover:underline"
                    >
                      nurse1
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </main>

        <footer className="px-4 py-4 text-center text-xs" style={{ color: '#64748B', borderTop: '1px solid #E2E8F0' }}>
          Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.
        </footer>
      </div>
    </div>
  );
}
