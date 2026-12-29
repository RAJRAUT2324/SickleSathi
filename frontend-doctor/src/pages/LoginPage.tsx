import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { homeRouteForRole, useAuth } from '@/lib/auth';
import { LanguageToggle } from '@/components/LanguageToggle';
import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/form';
import type { ApiError } from '@/types/contract';

export function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('doctor1');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!username.trim() || !password.trim()) {
      setErrorMsg(t('auth.loginRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login({ username: username.trim(), password });
      navigate(homeRouteForRole(loggedIn.role), { replace: true });
    } catch (err) {
      const apiErr = err as Partial<ApiError>;
      if (apiErr?.error === 'FORBIDDEN_ROLE') {
        setErrorMsg(t('auth.roleError'));
      } else {
        setErrorMsg(t('auth.invalidCredentials'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-surface border-r border-border p-12">
        <div className="flex items-center gap-3">
          <BrandMark size={40} />
          <span className="font-heading text-2xl font-bold text-ink">{t('app.name')}</span>
        </div>

        <div className="max-w-md space-y-4">
          <p className="inline-flex items-center rounded-full bg-brand-tint px-3.5 py-1 text-sm font-semibold text-brand">
            Clinical Portal
          </p>
          <h1 className="font-heading text-[36px] font-bold leading-[1.2] text-ink">
            {t('auth.title')}
          </h1>
          <p className="text-base text-ink-secondary leading-relaxed">
            {t('auth.subtitle')} Review escalated referrals, manage transparent scoring rules, and print one-page patient handover summaries.
          </p>
        </div>

        <p className="text-sm text-ink-secondary">{t('app.footerDisclaimer')}</p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col min-h-screen">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <div className="flex lg:hidden items-center gap-2.5">
            <BrandMark size={32} />
            <span className="font-heading text-lg font-bold text-ink">{t('app.name')}</span>
          </div>
          <div className="ml-auto">
            <LanguageToggle />
          </div>
        </div>

        <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <h2 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
                {t('auth.signIn')}
              </h2>
              <p className="text-sm text-ink-secondary pt-1">{t('app.portalTitle')}</p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-card border border-red-300 bg-risk-redflag-bg px-4 py-3 text-sm font-medium text-risk-redflag"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="login-username">{t('auth.username')}</Label>
                <Input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t('auth.usernamePlaceholder')}
                  className="min-h-[44px] rounded-control"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">{t('auth.password')}</Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    className="min-h-[44px] rounded-control pr-12"
                    required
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

              <Button type="submit" className="w-full min-h-[48px] rounded-control font-semibold" disabled={submitting}>
                <ShieldCheck className="h-5 w-5" />
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </form>

            <div className="rounded-card border border-border bg-surface p-4 text-sm text-ink-secondary">
              <p className="font-semibold text-ink mb-1">Demo account (hackathon)</p>
              <p>Username: <span className="font-mono font-semibold text-ink">doctor1</span> (password set via <code className="text-xs">DEMO_DOCTOR_PASSWORD</code>)</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
