import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [username, setUsername] = useState('asha1');
  const [password, setPassword] = useState('');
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
      await api.login(username, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="flex justify-end p-4">
        <div className="flex items-center gap-1 rounded-md border border-gray-200 bg-white p-1">
          <Globe className="ml-1.5 h-4 w-4 text-gray-500" />
          {(['en', 'mr', 'hi'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => changeLanguage(lang)}
              className={`rounded px-2.5 py-1 text-sm font-medium ${
                i18n.language === lang ? 'bg-primary text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {lang === 'en' ? 'EN' : lang === 'mr' ? 'मराठी' : 'हिंदी'}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md clinical-card p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-primary text-white font-bold text-xl">
              S
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{t('loginTitle')}</h1>
              <p className="text-sm text-gray-600">{t('loginSubtitle')}</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-800 mb-1">
                {t('username')}
              </label>
              <input
                id="username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-gray-900 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                autoComplete="username"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-800 mb-1">
                {t('password')}
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-gray-900 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                autoComplete="current-password"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-md border border-gray-200 bg-gray-50 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <span className="text-sm text-gray-700 leading-snug">{t('consentGateLabel')}</span>
            </label>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              <ShieldCheck className="h-5 w-5" />
              {loading ? t('signingIn') : t('signIn')}
            </button>
          </form>
        </div>
      </main>

      <footer className="border-t border-gray-200 bg-white px-4 py-4 text-center text-sm text-gray-600">
        <p className="font-medium text-gray-800">{t('footerDisclaimer')}</p>
        <p className="mt-1 text-gray-500">{t('weightsDisclaimer')}</p>
      </footer>
    </div>
  );
}
