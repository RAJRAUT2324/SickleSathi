import { useTranslation } from 'react-i18next';
import { RiskLevel } from '../types';
import { AlertTriangle, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';

export function RiskBadge({ level }: { level: RiskLevel }) {
  const { t } = useTranslation();

  if (level === 'RED_FLAG') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-2.5 py-1 text-sm font-semibold text-red-800">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        {t('riskRedFlag')}
      </span>
    );
  }
  if (level === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-sm font-semibold text-red-700">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {t('riskHigh')}
      </span>
    );
  }
  if (level === 'MODERATE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-800">
        <AlertCircle className="h-4 w-4 shrink-0" />
        {t('riskModerate')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-2.5 py-1 text-sm font-semibold text-green-800">
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      {t('riskLow')}
    </span>
  );
}
