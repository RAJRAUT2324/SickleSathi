import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Droplets,
  Info,
  ShieldAlert,
  Thermometer,
  Wind,
} from 'lucide-react';
import { Citation, RiskAssessmentResponse } from '../types';
import { RiskBadge } from './RiskBadge';
import { SpeakButton } from './SpeakButton';
import { AlertBox, Card, Skeleton } from './ui';

interface RiskAssessmentCardProps {
  assessment: RiskAssessmentResponse | null;
  loading?: boolean;
}

export function RiskAssessmentCard({ assessment, loading }: RiskAssessmentCardProps) {
  const { t } = useTranslation();
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [showMath, setShowMath] = useState(true);

  if (loading || !assessment) {
    return (
      <Card className="p-5 sm:p-6 space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-24 w-full" />
      </Card>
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
    mlComparisonStatus,
    lastMlComputedAt,
    weatherContext,
  } = assessment;

  const bandLabel =
    level === 'RED_FLAG'
      ? t('referImmediately')
      : level === 'HIGH'
      ? `${t('riskHigh')} (${thresholds.highMin}+)`
      : level === 'MODERATE'
      ? `${t('riskModerate')} (${thresholds.lowMax + 1}–${thresholds.moderateMax})`
      : `${t('riskLow')} (0–${thresholds.lowMax})`;

  const comparisonStatus = mlComparisonStatus || (level === 'RED_FLAG' ? 'RED_FLAG_OVERRIDE' : mlSecondOpinion ? 'DISAGREE' : 'ML_UNAVAILABLE');
  const comparisonBadgeLabel =
    comparisonStatus === 'RED_FLAG_OVERRIDE'
      ? t('cmpRedFlagOverride', 'Red-flag override')
      : comparisonStatus === 'AGREE'
      ? t('cmpAgree', 'Agree')
      : comparisonStatus === 'DISAGREE'
      ? t('cmpDisagree', 'Disagree')
      : t('cmpMlUnavailable', 'ML unavailable');

  const comparisonTone =
    comparisonStatus === 'RED_FLAG_OVERRIDE'
      ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
      : comparisonStatus === 'AGREE'
      ? 'border-risk-low bg-risk-lowBg text-risk-low'
      : comparisonStatus === 'DISAGREE'
      ? 'border-amber-300 bg-risk-moderateBg text-risk-moderate'
      : 'border-border bg-surface text-ink-secondary';

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      {/* Header + 1. Headline + Speak (TTS) + ML status pill */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="ss-heading-accent font-heading text-[20px] font-bold text-ink">
            {t('riskAssessmentTitle', 'Risk assessment')}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {explanation?.mlStatusPill && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  explanation.mlStatusPill === 'ML live'
                    ? 'border-risk-low/40 bg-risk-lowBg text-risk-low'
                    : explanation.mlStatusPill === 'ML cached'
                    ? 'border-risk-moderate/40 bg-risk-moderateBg text-risk-moderate'
                    : 'border-border bg-surface text-ink-secondary'
                }`}
              >
                {explanation.mlStatusPill}
              </span>
            )}
            <SpeakButton
              text={[
                explanation?.headline || '',
                explanation?.combinedReasoning || '',
                ...(explanation?.plainSteps || []),
              ]
                .filter(Boolean)
                .join(' ')}
              compact
            />
            <RiskBadge level={level} />
          </div>
        </div>
        <p className="text-base font-semibold leading-relaxed text-ink">
          {explanation?.headline}
        </p>
        {explanation?.combinedReasoning && (
          <div className="rounded-control border border-border bg-brand-tint/45 px-3.5 py-2.5 text-sm leading-relaxed text-ink">
            <span className="font-semibold text-brand">{t('combinedNarrativeLabel', 'Combined reasoning')}: </span>
            {explanation.combinedReasoning}
          </div>
        )}
        {explanation?.plainSteps && explanation.plainSteps.length > 0 && (
          <ul className="list-disc list-inside text-sm text-ink space-y-0.5 pl-0.5">
            {explanation.plainSteps.map((st, idx) => (
              <li key={idx}>{st}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-secondary">{disclaimer || t('weightsDisclaimer')}</p>
      </div>

      {/* Compact Weather Context Row */}
      {weatherContext && (
        <section className="rounded-control border border-border bg-surface p-3.5 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
              <CloudSun className="h-4 w-4 text-brand shrink-0" />
              <span>{t('weatherContextTitle', 'Weather context')}</span>
            </div>
            {weatherContext.fetchedAt && (
              <span className="text-[11px] text-ink-secondary">
                {weatherContext.cached ? t('weatherCachedLabel', 'Cached') : t('weatherLiveLabel', 'Live')} ·{' '}
                {new Date(weatherContext.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
          {weatherContext.available ? (
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-ink">
              <span className="inline-flex items-center gap-1">
                <Thermometer className="h-3.5 w-3.5 text-brand" />
                {weatherContext.temperatureC !== null ? `${weatherContext.temperatureC.toFixed(1)} °C` : '—'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 text-ink-secondary" />
                {weatherContext.humidityPct !== null ? `${Math.round(weatherContext.humidityPct)}%` : '—'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="h-3.5 w-3.5 text-ink-secondary" />
                {weatherContext.windSpeedKmh !== null ? `${weatherContext.windSpeedKmh.toFixed(1)} km/h` : '—'}
              </span>
              {weatherContext.modifierPoints > 0 && (
                <span className="rounded-full border border-amber-300 bg-risk-moderateBg px-2 py-0.5 text-xs font-semibold text-risk-moderate">
                  +{weatherContext.modifierPoints} {t('weatherModifierPt', 'weather modifier')}
                </span>
              )}
              {weatherContext.flags.map((flag) => (
                <span key={flag} className="rounded-full border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                  {flag.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-secondary">{t('weatherUnavailable', 'Weather data unavailable offline. Rule-based result is unchanged.')}</p>
          )}
          <p className="text-[11px] text-ink-secondary">
            {t('weatherDisclaimer', 'Illustrative weather modifier. Clinical review required.')}
          </p>
        </section>
      )}

      {/* 2. What contributed table */}
      <section className="space-y-2">
        <h3 className="text-sm font-bold text-ink">{t('whatContributed', 'What contributed')}</h3>
        {level === 'RED_FLAG' ? (
          <AlertBox variant="danger" className="border-2 border-risk-redflag">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 text-risk-redflag shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-risk-redflag">{t('referImmediately')}</div>
                <ul className="list-disc list-inside text-sm text-red-900">
                  {redFlagReasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <p className="text-xs text-red-900/90">
                  {t('redFlagBypassNote', 'Warning signs bypass scoring and always require immediate referral.')}
                </p>
              </div>
            </div>
          </AlertBox>
        ) : (
          <div className="overflow-x-auto rounded-control border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-ink-secondary border-b border-border">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">{t('ruleLabelCol', 'Rule')}</th>
                  <th className="px-3.5 py-2.5 font-semibold">{t('patientValueCol', 'Patient value')}</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">{t('pointsCol', 'Points')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {firedRules.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3.5 py-3 text-ink-secondary">
                      {t('noFiredRules', 'No risk rules were triggered in the recent lookback window.')}
                    </td>
                  </tr>
                ) : (
                  firedRules.map((rule) => (
                    <tr key={rule.ruleId}>
                      <td className="px-3.5 py-2.5 font-medium text-ink">{rule.label}</td>
                      <td className="px-3.5 py-2.5 text-ink-secondary">{rule.detail}</td>
                      <td className="px-3.5 py-2.5 text-right font-bold text-brand">+{rule.points}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-surface border-t border-border">
                <tr>
                  <td colSpan={2} className="px-3.5 py-2.5 font-semibold text-ink">
                    {t('totalAndBand', 'Total score & band')}: <span className="font-normal text-ink-secondary">{bandLabel}</span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-heading text-base font-bold text-ink">
                    {score}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* 3. Why this matters (RAG + citations) */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <BookOpen className="h-4 w-4 text-brand shrink-0" />
          <h3 className="text-sm font-bold text-ink">{t('whyThisMatters', 'Why this matters')}</h3>
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-ink">
          {explanation?.whyItMatters}
        </p>
        {explanation?.citations && explanation.citations.length > 0 ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {explanation.citations.map((cit) => {
                const selected = activeCitation?.chunkId === cit.chunkId;
                return (
                  <button
                    key={cit.chunkId}
                    type="button"
                    onClick={() => setActiveCitation(selected ? null : cit)}
                    className={`ss-transition inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      selected
                        ? 'border-brand bg-brand-tint text-brand'
                        : 'border-border bg-surface text-ink hover:border-brand/50'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>{cit.source}{cit.page ? `, p. ${cit.page}` : ''}</span>
                  </button>
                );
              })}
            </div>
            {activeCitation && (
              <div className="rounded-control border border-brand/30 bg-brand-tint/50 p-3 text-xs sm:text-sm text-ink">
                <div className="font-semibold text-brand">
                  {activeCitation.source}{activeCitation.page ? ` — ${t('pageLabel', 'Page')} ${activeCitation.page}` : ''}
                </div>
                <p className="mt-1 italic text-ink">"{activeCitation.excerpt}"</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">
            {t('noGuidelineProof', 'No guideline excerpt was matched for this summary. Showing rule-based explanation.')}
          </p>
        )}
      </section>

      {/* 4. Descriptive "How the score was calculated" (Rule vs ML vs Final decision) */}
      <section className="border-t border-border pt-3 space-y-3">
        <button
          type="button"
          onClick={() => setShowMath((v) => !v)}
          className="inline-flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-ink hover:text-brand ss-transition min-h-[40px]"
          aria-expanded={showMath}
        >
          <span className="inline-flex items-center gap-2">
            <Calculator className="h-4 w-4 text-brand" />
            {t('howScoreCalculated', 'How the score was calculated')}
          </span>
          {showMath ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showMath && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* Block A: Rule-based score & band */}
            <div className="rounded-control border border-border bg-white p-3.5 space-y-2 text-sm">
              <div className="text-xs font-bold text-ink-secondary">{t('ruleBasedHeading', 'Rule-based score & band')}</div>
              {level === 'RED_FLAG' ? (
                <div className="space-y-1">
                  <div className="font-heading text-base font-bold text-risk-redflag">
                    {t('bypassedRedFlag', 'BYPASSED (Red Flag)')}
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {t('redFlagBypassNote', 'Warning signs bypass scoring and always require immediate referral.')}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="font-heading text-lg font-bold text-ink">
                    {score} · <span className="text-sm font-semibold text-ink-secondary">{bandLabel}</span>
                  </div>
                  <ol className="space-y-1 text-xs font-mono text-ink-secondary">
                    {(explanation?.arithmeticSteps || []).map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Block B: Experimental ML second opinion */}
            <div className="rounded-control border border-border bg-surface p-3.5 space-y-2 text-sm">
              <div className="flex items-start gap-1.5">
                <Info className="h-4 w-4 text-ink-secondary shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-ink-secondary">
                    {t('mlSecondOpinionTitle', 'Second opinion from the experimental model')}
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    {t('mlMutedLabel', 'Experimental, trained on synthetic data. Does not change the risk level.')}
                  </p>
                </div>
              </div>
              {mlSecondOpinion ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded-control border border-border bg-white px-2.5 py-1.5 text-xs">
                    <span className="text-ink-secondary">{mlSecondOpinion.label.replace(/_/g, ' ')}</span>
                    <span className="font-heading text-base font-bold text-ink">
                      {Math.round(mlSecondOpinion.probability * 100)}%
                    </span>
                  </div>
                  {mlSecondOpinion.topFeatures && mlSecondOpinion.topFeatures.length > 0 && (
                    <ul className="space-y-1 text-[11px]">
                      {mlSecondOpinion.topFeatures.slice(0, 3).map((f) => (
                        <li key={f.feature} className="flex justify-between gap-2 text-ink-secondary">
                          <span className="truncate font-medium text-ink">{f.feature.replace(/_/g, ' ')}</span>
                          <span>{(f.importance * 100).toFixed(1)}%</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="space-y-1 text-xs text-ink-secondary">
                  <p>{t('mlUnavailableExact', 'Model unavailable. Rule-based result is unchanged.')}</p>
                  {lastMlComputedAt && (
                    <p className="text-[11px]">
                      {t('lastCachedMlLabel', 'Last cached ML snapshot')}: {new Date(lastMlComputedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Block C: Final Decision */}
            <div className="rounded-control border border-border bg-white p-3.5 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-ink-secondary">{t('finalDecisionHeading', 'Final decision')}</div>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${comparisonTone}`}>
                  {comparisonBadgeLabel}
                </span>
              </div>
              <div className="font-heading text-base font-bold text-ink">
                {level === 'RED_FLAG' ? t('referImmediately') : bandLabel}
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {explanation?.comparison || t('finalDecisionRuleNote', 'The deterministic rule engine always controls the final risk level, red flags, and tasks.')}
              </p>
              <p className="text-[11px] text-ink-secondary">
                {t('finalDecisionRuleNote', 'The deterministic rule engine always controls the final risk level, red flags, and tasks.')}
              </p>
            </div>
          </div>
        )}
      </section>
    </Card>
  );
}
