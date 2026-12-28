import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Language } from '@/types/contract';

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिन्दी' },
];

export function LanguageToggle() {
  const { i18n, t } = useTranslation();
  const active = (i18n.language?.slice(0, 2) || 'en') as Language;

  const handleChange = (code: Language) => {
    void i18n.changeLanguage(code);
    localStorage.setItem('sicklesathi_lang', code);
    document.documentElement.lang = code;
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1"
      role="group"
      aria-label={t('app.language')}
    >
      <Globe className="mx-1 h-4 w-4 text-slate-500" aria-hidden="true" />
      {LANGUAGES.map((lang) => {
        const isSelected = active === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => handleChange(lang.code)}
            aria-pressed={isSelected}
            className={`rounded px-2.5 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              isSelected
                ? 'bg-primary text-white'
                : 'text-slate-700 hover:bg-slate-200'
            }`}
          >
            {lang.label}
          </button>
        );
      })}
    </div>
  );
}
