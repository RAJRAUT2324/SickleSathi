import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import type { Language } from '@/types/contract';

const OPTIONS: { value: Language; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'mr', label: 'मराठी' },
  { value: 'hi', label: 'हिंदी' },
];

export function LanguageToggle() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const active = (i18n.language?.slice(0, 2) || user?.language || 'en') as Language;

  const handleChange = (lang: Language) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('sicklesathi_lang', lang);
  };

  return (
    <div
      className="flex items-center rounded-control border border-border bg-surface p-0.5"
      role="group"
      aria-label="Language"
    >
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => handleChange(opt.value)}
          className={`ss-transition min-h-[34px] rounded-[6px] px-2.5 text-sm font-medium leading-snug whitespace-nowrap ${
            active === opt.value
              ? 'bg-brand text-white'
              : 'text-ink-secondary hover:text-ink'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
