import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function RuleBanner({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="note"
      className={`flex items-center gap-2.5 rounded-card border border-brand/25 bg-brand-tint/60 px-4 py-3 text-sm font-medium text-brand ${className}`}
    >
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t('app.illustrativeWeightsBanner')}</span>
    </div>
  );
}
