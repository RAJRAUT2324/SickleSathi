import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { Citation, RiskAssessmentResponse } from '../types';
import { SpeakButton } from './SpeakButton';
import { Skeleton } from './ui';

interface RiskAssessmentCardProps {
  assessment: RiskAssessmentResponse | null;
  loading?: boolean;
  phcName?: string;
  phcPhone?: string;
}

function dedupeCitations(citations?: Citation[]): Citation[] {
  if (!citations) return [];
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const c of citations) {
    const id = (c.chunkId || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(c);
    if (out.length >= 3) break;
  }
  return out;
}

function truncateWords(text: string, maxWords = 25): string {
  const words = (text || '').trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

export function RiskAssessmentCard({ assessment, loading, phcName, phcPhone }: RiskAssessmentCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [activeChunkId, setActiveChunkId] = useState<string | null>(null);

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
  const citations = dedupeCitations(explanation?.citations);
  const expandedCit = activeChunkId ? citations.find((c) => c.chunkId === activeChunkId) || null : null;

  // One plain-language summary paragraph (grade 6) with patient trigger values & dates
  const summaryParagraph =
    explanation?.whyItMatters && explanation.whyItMatters.trim().length > 0
      ? explanation.whyItMatters.trim()
      : isRed
      ? `${redFlagReasons?.[0] || 'Warning sign'} was recorded. In sickle cell disease, this can worsen quickly. Call 108 or take the patient to the PHC right away.`
      : firedRules?.length
      ? `Current level is ${level} (score ${score}) because of ${firedRules[0].label}. Follow up promptly and refer immediately if warning signs appear.`
      : 'No active warning signs were recorded in the last 14 days. Keep routine follow-up visits and remind the family about drinking enough water.';

  const actions =
    explanation?.plainSteps && explanation.plainSteps.length > 0
      ? explanation.plainSteps
      : isRed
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

  const speakSummary = `${isRed ? 'Refer Immediately.' : `${level} risk.`} ${summaryParagraph} ${actions.join(' ')}`;

  return (
    <div
      className="clinical-card p-5 sm:p-6 space-y-4"
      style={{
        borderLeft: isRed
          ? '6px solid var(--ss-risk-redflag)'
          : level === 'HIGH'
          ? '5px solid var(--ss-risk-high)'
          : level === 'MODERATE'
          ? '5px solid var(--ss-risk-moderate)'
          : '5px solid var(--ss-risk-low)',
      }}
    >
      {/* 1. Status Banner + ONE Plain-Language Summary Paragraph + RAG Proof Chips */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isRed ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide text-white"
                style={{ backgroundColor: 'var(--ss-risk-redflag)' }}
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Refer Immediately
              </span>
            ) : (
              <span
                className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide"
                style={{
                  backgroundColor:
                    level === 'HIGH'
                      ? 'var(--ss-risk-high-bg)'
                      : level === 'MODERATE'
                      ? 'var(--ss-risk-moderate-bg)'
                      : 'var(--ss-risk-low-bg)',
                  color:
                    level === 'HIGH'
                      ? 'var(--ss-risk-high)'
                      : level === 'MODERATE'
                      ? 'var(--ss-risk-moderate)'
                      : 'var(--ss-risk-low)',
                  borderColor:
                    level === 'HIGH'
                      ? 'var(--ss-risk-high-border)'
                      : level === 'MODERATE'
                      ? 'var(--ss-risk-moderate-border)'
                      : 'var(--ss-risk-low-border)',
                }}
              >
                {level} Risk · Score {score}
              </span>
            )}
          </div>

          <p className="text-sm sm:text-base leading-relaxed text-ink">
            {summaryParagraph}
          </p>

          {/* 1–3 RAG Proof Citation Chips */}
          {citations.length > 0 && (
            <div className="space-y-2 pt-0.5">
              <div className="flex flex-wrap gap-1.5">
                {citations.map((cit) => {
                  const isOpen = activeChunkId === cit.chunkId;
                  return (
                    <button
                      key={cit.chunkId}
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setActiveChunkId(isOpen ? null : cit.chunkId)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ss-transition ${
                        isOpen
                          ? 'border-brand bg-brand-tint text-brand'
                          : 'border-border bg-surface text-ink-secondary hover:border-brand hover:text-brand'
                      }`}
                    >
                      <BookOpen className="h-3 w-3 shrink-0" />
                      {cit.source}
                      {cit.page ? `, p. ${cit.page}` : ''}
                    </button>
                  );
                })}
              </div>

              {expandedCit && (
                <div className="rounded-control border border-border bg-surface p-2.5 text-xs italic text-ink-secondary">
                  &ldquo;{truncateWords(expandedCit.excerpt, 25)}&rdquo;
                </div>
              )}
            </div>
          )}
        </div>
        <SpeakButton text={speakSummary} />
      </div>

      {/* 2. What to do now + Emergency Call Buttons */}
      <div
        className="rounded-card border p-4 space-y-2.5"
        style={{
          backgroundColor: isRed ? 'var(--ss-risk-redflag-bg)' : 'var(--ss-surface)',
          borderColor: isRed ? 'var(--ss-risk-redflag-border)' : 'var(--ss-border)',
        }}
      >
        <p
          className="text-xs font-bold uppercase tracking-wide"
          style={{ color: isRed ? 'var(--ss-risk-redflag)' : 'var(--ss-ink)' }}
        >
          What to do now
        </p>
        <ul className="space-y-2">
          {actions.map((step) => (
            <li key={step} className="flex items-start gap-2 text-sm font-medium text-ink">
              <CheckCircle2
                className="h-4 w-4 shrink-0 mt-0.5"
                style={{ color: isRed ? 'var(--ss-risk-redflag)' : 'var(--ss-brand)' }}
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
      <div className="border-t border-border pt-3">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline"
          aria-expanded={showDetails}
        >
          <span>See scoring &amp; ML details</span>
          {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showDetails && (
          <div className="mt-3 space-y-3 rounded-card border border-border bg-bg p-4 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-ink">Deterministic Rule Breakdown</p>
              {isRed ? (
                <p className="text-ink-secondary">
                  Red-flag override applied: {redFlagReasons.join(', ')}. Point scoring and ML are bypassed.
                </p>
              ) : firedRules.length === 0 ? (
                <p className="text-ink-secondary">0 points matched.</p>
              ) : (
                <ul className="space-y-1">
                  {firedRules.map((r) => (
                    <li key={r.ruleId} className="flex justify-between gap-2">
                      <span className="text-ink-secondary">{r.label} ({r.detail})</span>
                      <span className="font-bold text-ink">+{r.points}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] pt-1 text-ink-secondary">
                Bands: Low 0–{thresholds.lowMax} · Moderate {thresholds.lowMax + 1}–{thresholds.moderateMax} · High {thresholds.highMin}+
              </p>
            </div>

            <div className="space-y-1 border-t border-border pt-2">
              <p className="font-bold text-ink">
                Experimental ML Second Opinion (Read-Only)
              </p>
              {mlSecondOpinion ? (
                <p className="text-ink-secondary">
                  Estimated {Math.round(mlSecondOpinion.probability * 100)}% —{' '}
                  <strong className="text-ink">Experimental, trained on synthetic data</strong>{' '}
                  ({mlSecondOpinion.label.replace(/_/g, ' ')}). Never changes rule risk level or red flags.
                </p>
              ) : (
                <p className="text-ink-secondary">
                  {explanation?.mlStatusPill || 'ML offline — decision relies strictly on deterministic rules.'}
                </p>
              )}
            </div>

            {weatherContext && weatherContext.available && (
              <div className="flex items-center gap-2 border-t border-border pt-2 text-ink-secondary">
                <CloudSun className="h-4 w-4 shrink-0 text-brand" />
                <span>
                  Local weather: {weatherContext.temperatureC?.toFixed(1)}°C
                  {weatherContext.humidityPct !== null ? `, ${Math.round(weatherContext.humidityPct)}% humidity` : ''}
                  {' '}(illustrative context only).
                </span>
              </div>
            )}

            <p className="text-[11px] text-ink-secondary">{disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}
