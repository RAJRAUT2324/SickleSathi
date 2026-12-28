import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { AlertBox, BrandMark, Button, Input } from '../components/ui';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [username, setUsername] = useState('asha1');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeLanguage = (lang: 'en' | 'mr' | 'hi') => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!consentChecked) {
      setError(t('consentRequired'));
      return;
    }
    setLoading(true);
    try {
      await api.login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Please check your username and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-surface border-r border-border p-12">
        <div className="flex items-center gap-3">
          <BrandMark size={40} />
          <span className="font-heading text-2xl font-bold text-ink">{t('appName')}</span>
        </div>

        <div className="max-w-md space-y-4">
          <p className="inline-flex items-center rounded-full bg-brand-tint px-3.5 py-1 text-sm font-semibold text-brand">
            ASHA Worker Portal
          </p>
          <h1 className="font-heading text-[36px] font-bold leading-[1.2] text-ink">
            {t('loginTitle')}
          </h1>
          <p className="text-base text-ink-secondary leading-relaxed">
            {t('loginSubtitle')} Record visits offline, catch warning signs early, and keep every patient connected to care.
          </p>
        </div>

        <p className="text-sm text-ink-secondary">{t('footerDisclaimer')}</p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col min-h-screen">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <div className="flex lg:hidden items-center gap-2.5">
            <BrandMark size={32} />
            <span className="font-heading text-lg font-bold text-ink">{t('appName')}</span>
          </div>
          <div className="ml-auto flex items-center rounded-control border border-border bg-surface p-0.5" role="group" aria-label="Language">
            {(['en', 'mr', 'hi'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => changeLanguage(lang)}
                className={`ss-transition min-h-[34px] rounded-[6px] px-2.5 text-sm font-medium ${
                  i18n.language === lang ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <h2 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
                {t('signIn')}
              </h2>
              <p className="text-sm text-ink-secondary pt-1">{t('portalSubtitle')}</p>
            </div>

            {error && <AlertBox variant="danger">{error}</AlertBox>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="username" className="block text-sm font-semibold text-ink mb-1.5">
                  {t('username')}
                </label>
                <Input
                  id="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-semibold text-ink mb-1.5">
                  {t('password')}
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-control text-ink-secondary hover:text-ink"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-card border border-border bg-surface p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-border accent-brand shrink-0"
                />
                <span className="text-sm text-ink-secondary leading-snug">{t('consentGateLabel')}</span>
              </label>

              <Button type="submit" disabled={loading} className="w-full" size="lg">
                <ShieldCheck className="h-5 w-5" />
                {loading ? t('signingIn') : t('signIn')}
              </Button>
            </form>

            <div className="rounded-card border border-border bg-surface p-4 text-sm text-ink-secondary">
              <p className="font-semibold text-ink mb-1">Demo account (hackathon)</p>
              <p>Username: <span className="font-mono font-semibold text-ink">asha1</span> (password set via <code className="text-xs">DEMO_ASHA_PASSWORD</code>)</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
