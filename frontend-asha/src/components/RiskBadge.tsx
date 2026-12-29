import { useTranslation } from 'react-i18next';
import { RiskLevel } from '../types';
import { AlertTriangle, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';

export function RiskBadge({ level }: { level: RiskLevel }) {
  const { t } = useTranslation();

  if (level === 'RED_FLAG') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-risk-redflag/35 bg-risk-redflagBg px-3 py-1 text-sm font-semibold text-risk-redflag leading-snug">
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('referImmediately')}</span>
      </span>
    );
  }
  if (level === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-risk-high/35 bg-risk-highBg px-3 py-1 text-sm font-semibold text-risk-high leading-snug">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('riskHigh')}</span>
      </span>
    );
  }
  if (level === 'MODERATE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-risk-moderate/35 bg-risk-moderateBg px-3 py-1 text-sm font-semibold text-risk-moderate leading-snug">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('riskModerate')}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-risk-low/35 bg-risk-lowBg px-3 py-1 text-sm font-semibold text-risk-low leading-snug">
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t('riskLow')}</span>
    </span>
  );
}
