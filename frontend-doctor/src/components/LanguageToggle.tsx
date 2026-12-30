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
      className="flex items-center rounded-[9px] p-0.5"
      style={{
        backgroundColor: 'var(--doc-surface)',
        border: '1.5px solid var(--doc-border)',
      }}
      role="group"
      aria-label="Language"
    >
      {OPTIONS.map((opt) => {
        const isActive = active === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => handleChange(opt.value)}
            style={{
              backgroundColor: isActive ? '#0F766E' : 'transparent',
              color: isActive ? '#FFFFFF' : 'var(--doc-text-secondary)',
              minHeight: '30px',
            }}
            className="rounded-[6px] px-2 text-xs font-bold leading-snug whitespace-nowrap transition-colors"
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
