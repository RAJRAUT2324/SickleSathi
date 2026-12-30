import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { RiskAssessmentResponse } from '../types';
import { SpeakButton } from './SpeakButton';
import { Skeleton } from './ui';

interface RiskAssessmentCardProps {
  assessment: RiskAssessmentResponse | null;
  loading?: boolean;
  phcName?: string;
  phcPhone?: string;
}

export function RiskAssessmentCard({ assessment, loading, phcName, phcPhone }: RiskAssessmentCardProps) {
  const [showDetails, setShowDetails] = useState(false);

  if (loading || !assessment) {
    return (
      <div className="clinical-card p-5 space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const {
    level,
    score,
    redFlagReasons,
    firedRules,
    thresholds,
    mlSecondOpinion,
    explanation,
    disclaimer,
    weatherContext,
  } = assessment;

  const isRed = level === 'RED_FLAG';
  const primaryReason = isRed
    ? `${redFlagReasons?.[0] || 'Urgent warning sign'} detected — needs urgent PHC/hospital check.`
    : firedRules?.length
    ? `${firedRules[0].label} (${firedRules.length} signal${firedRules.length > 1 ? 's' : ''} active).`
    : 'No active warning signs in the last 14 days.';

  const actions = isRed
    ? [
        'Call 108 or arrange urgent transport now.',
        `Call ${phcName || 'your PHC'}${phcPhone ? ` (${phcPhone})` : ''} before leaving.`,
        'Log the referral and track until the patient reaches care.',
      ]
    : level === 'HIGH'
    ? [
        'Prioritize a home visit today and inform the PHC medical officer.',
        'Watch for warning signs (fever, chest pain, severe pallor) and refer if seen.',
        'Confirm hydration and follow-up visit date with the family.',
      ]
    : [
        'Keep the next scheduled routine follow-up visit.',
        'Remind the family about regular hydration and CBC timing.',
      ];

  const speakSummary = `${isRed ? 'Refer Immediately.' : `${level} risk.`} ${primaryReason} ${actions.join(' ')}`;

  return (
    <div
      className="clinical-card p-5 sm:p-6 space-y-4"
      style={{
        borderLeft: isRed
          ? '6px solid #B91C1C'
          : level === 'HIGH'
          ? '5px solid #B45309'
          : '5px solid #0F766E',
      }}
    >
      {/* 1. Top Status Banner + Single Plain Sentence */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isRed ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide text-white"
                style={{ backgroundColor: '#B91C1C' }}
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Refer Immediately
              </span>
            ) : (
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide"
                style={{
                  backgroundColor: level === 'HIGH' ? '#FFFBEB' : 'var(--asha-primary-tint)',
                  color: level === 'HIGH' ? '#B45309' : 'var(--asha-primary)',
                  border: `1px solid ${level === 'HIGH' ? '#FDE68A' : '#99F6E4'}`,
                }}
              >
                {level} Risk · Score {score}
              </span>
            )}
          </div>
          <p className="text-base font-semibold leading-snug" style={{ color: 'var(--asha-text)' }}>
            {primaryReason}
          </p>
        </div>
        <SpeakButton text={speakSummary} compact />
      </div>

      {/* 2. 2–3 Clear Action Steps */}
      <div
        className="rounded-[12px] p-4 space-y-2.5"
        style={{
          backgroundColor: isRed ? '#FEF2F2' : 'var(--asha-primary-tint)',
          border: `1px solid ${isRed ? '#FECACA' : '#99F6E4'}`,
        }}
      >
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: isRed ? '#B91C1C' : '#0F766E' }}>
          What to do now
        </p>
        <ul className="space-y-2">
          {actions.map((step) => (
            <li key={step} className="flex items-start gap-2 text-sm font-medium" style={{ color: 'var(--asha-text)' }}>
              <CheckCircle2
                className="h-4 w-4 shrink-0 mt-0.5"
                style={{ color: isRed ? '#B91C1C' : '#0F766E' }}
              />
              <span>{step}</span>
            </li>
          ))}
        </ul>

        {isRed && (
          <div className="flex flex-wrap gap-2 pt-2">
            <a href="tel:108" className="btn-danger text-sm px-4">
              <Phone className="h-4 w-4" />
              Call 108 Ambulance
            </a>
            {phcPhone && (
              <a href={`tel:${phcPhone}`} className="btn-secondary text-sm px-4">
                <Phone className="h-4 w-4" />
                Call PHC
              </a>
            )}
          </div>
        )}
      </div>

      {/* 3. Collapsible Technical Details (Collapsed by default) */}
      <div style={{ borderTop: '1px solid var(--asha-border-soft)' }} className="pt-3">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          style={{ color: 'var(--asha-primary)' }}
          aria-expanded={showDetails}
        >
          <span>See scoring &amp; ML details</span>
          {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showDetails && (
          <div className="mt-3 space-y-3 rounded-[12px] p-4 text-xs" style={{ backgroundColor: 'var(--asha-bg)', border: '1px solid var(--asha-border)' }}>
            <div className="space-y-1">
              <p className="font-bold" style={{ color: 'var(--asha-text)' }}>Deterministic Rule Breakdown</p>
              {isRed ? (
                <p style={{ color: 'var(--asha-text-secondary)' }}>
                  Red-flag override applied: {redFlagReasons.join(', ')}. Point scoring and ML are bypassed.
                </p>
              ) : firedRules.length === 0 ? (
                <p style={{ color: 'var(--asha-text-secondary)' }}>0 points matched.</p>
              ) : (
                <ul className="space-y-1">
                  {firedRules.map((r) => (
                    <li key={r.ruleId} className="flex justify-between gap-2">
                      <span style={{ color: 'var(--asha-text-secondary)' }}>{r.label} ({r.detail})</span>
                      <span className="font-bold" style={{ color: 'var(--asha-text)' }}>+{r.points}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] pt-1" style={{ color: 'var(--asha-text-secondary)' }}>
                Bands: Low 0–{thresholds.lowMax} · Moderate {thresholds.lowMax + 1}–{thresholds.moderateMax} · High {thresholds.highMin}+
              </p>
            </div>

            <div className="space-y-1 pt-2" style={{ borderTop: '1px solid var(--asha-border)' }}>
              <p className="font-bold" style={{ color: 'var(--asha-text)' }}>
                Experimental ML Second Opinion (Read-Only)
              </p>
              {mlSecondOpinion ? (
                <p style={{ color: 'var(--asha-text-secondary)' }}>
                  Estimated {Math.round(mlSecondOpinion.probability * 100)}% ({mlSecondOpinion.label.replace(/_/g, ' ')}).
                  Never changes rule risk level or red flags.
                </p>
              ) : (
                <p style={{ color: 'var(--asha-text-secondary)' }}>
                  {explanation?.mlStatusPill || 'ML offline — decision relies strictly on deterministic rules.'}
                </p>
              )}
            </div>

            {weatherContext && weatherContext.available && (
              <div className="flex items-center gap-2 pt-2" style={{ borderTop: '1px solid var(--asha-border)', color: 'var(--asha-text-secondary)' }}>
                <CloudSun className="h-4 w-4 shrink-0" style={{ color: '#0F766E' }} />
                <span>
                  Local weather: {weatherContext.temperatureC?.toFixed(1)}°C
                  {weatherContext.humidityPct !== null ? `, ${Math.round(weatherContext.humidityPct)}% humidity` : ''}
                  {' '}(illustrative context only).
                </span>
              </div>
            )}

            <p className="text-[11px]" style={{ color: 'var(--asha-text-secondary)' }}>{disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
