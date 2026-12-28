import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import type { RiskLevel } from '@/types/contract';

export function RiskBadge({
  level,
  showReferOverride = false,
}: {
  level: RiskLevel;
  showReferOverride?: boolean;
}) {
  const { t } = useTranslation();

  switch (level) {
    case 'RED_FLAG':
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <Badge variant="redFlag">
            <OctagonAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('risk.RED_FLAG')}
          </Badge>
          {showReferOverride && (
            <span className="text-xs font-semibold text-risk-redflag">
              {t('app.referImmediately')}
            </span>
          )}
        </span>
      );
    case 'HIGH':
      return (
        <Badge variant="high">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('risk.HIGH')}
        </Badge>
      );
    case 'MODERATE':
      return (
        <Badge variant="moderate">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('risk.MODERATE')}
        </Badge>
      );
    default:
      return (
        <Badge variant="low">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('risk.LOW')}
        </Badge>
      );
  }
}
