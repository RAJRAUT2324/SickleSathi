import { AlertCircle, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RiskLevel } from '@/types/contract';
import { cn } from '@/lib/utils';

interface RiskBadgeProps {
  level: RiskLevel;
  className?: string;
  showReferOverride?: boolean;
}

export function RiskBadge({ level, className }: RiskBadgeProps) {
  const { t } = useTranslation();

  if (level === 'RED_FLAG') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-risk-redflag-bg px-3 py-1 text-sm font-semibold text-risk-redflag leading-snug whitespace-nowrap',
          className
        )}
      >
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Refer immediately</span>
      </span>
    );
  }
  if (level === 'HIGH') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-risk-high-bg px-3 py-1 text-sm font-semibold text-risk-high leading-snug whitespace-nowrap',
          className
        )}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('risk.HIGH')}</span>
      </span>
    );
  }
  if (level === 'MODERATE') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-risk-moderate-bg px-3 py-1 text-sm font-semibold text-risk-moderate leading-snug whitespace-nowrap',
          className
        )}
      >
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('risk.MODERATE')}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-risk-low-bg px-3 py-1 text-sm font-semibold text-risk-low leading-snug whitespace-nowrap',
        className
      )}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t('risk.LOW')}</span>
    </span>
  );
}
