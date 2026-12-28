import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Calculator, ChevronDown, ChevronUp, Info, ShieldAlert } from 'lucide-react';
import { Citation, RiskAssessmentResponse } from '../types';
import { RiskBadge } from './RiskBadge';
import { AlertBox, Card, Skeleton } from './ui';

interface RiskAssessmentCardProps {
  assessment: RiskAssessmentResponse | null;
  loading?: boolean;
}

export function RiskAssessmentCard({ assessment, loading }: RiskAssessmentCardProps) {
  const { t } = useTranslation();
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [showMath, setShowMath] = useState(false);

  if (loading || !assessment) {
    return (
      <Card className="p-5 sm:p-6 space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  const { level, score, redFlagReasons, firedRules, thresholds, mlSecondOpinion, explanation, disclaimer } = assessment;
  const bandLabel =
    level === 'RED_FLAG'
      ? t('referImmediately')
      : level === 'HIGH'
      ? `${t('riskHigh')} (${thresholds.highMin}+)`
      : level === 'MODERATE'
      ? `${t('riskModerate')} (${thresholds.lowMax + 1}–${thresholds.moderateMax})`
      : `${t('riskLow')} (0–${thresholds.lowMax})`;

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      {/* Header + 1. Headline */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="ss-heading-accent font-heading text-[20px] font-bold text-ink">
            {t('riskAssessmentTitle', 'Risk assessment')}
          </h2>
          <RiskBadge level={level} />
        </div>
        <p className="text-base font-medium leading-relaxed text-ink">
          {explanation?.headline}
        </p>
        <p className="text-xs text-ink-secondary">{disclaimer || t('weightsDisclaimer')}</p>
      </div>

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

      {/* 4. Second opinion from experimental model (muted card) */}
      <section className="rounded-control border border-border bg-surface p-4 space-y-2.5">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-ink-secondary shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-ink">
              {t('mlSecondOpinionTitle', 'Second opinion from the experimental model')}
            </h3>
            <p className="text-xs text-ink-secondary">
              {t('mlMutedLabel', 'Experimental, trained on synthetic data. Does not change the risk level.')}
            </p>
          </div>
        </div>

        {mlSecondOpinion ? (
          <div className="space-y-2 text-sm pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-white px-3 py-2">
              <span className="text-ink-secondary">
                {mlSecondOpinion.label.replace(/_/g, ' ')}
              </span>
              <span className="font-heading text-lg font-bold text-ink">
                {Math.round(mlSecondOpinion.probability * 100)}%
              </span>
            </div>
            {mlSecondOpinion.topFeatures && mlSecondOpinion.topFeatures.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-ink-secondary">{t('topFactors', 'Top 3 factors')}</div>
                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {mlSecondOpinion.topFeatures.slice(0, 3).map((f) => (
                    <li key={f.feature} className="rounded-control border border-border bg-white px-2.5 py-1.5 text-xs">
                      <div className="font-medium text-ink">{f.feature.replace(/_/g, ' ')}</div>
                      <div className="text-ink-secondary">{(f.importance * 100).toFixed(1)}% · {f.direction}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary pt-1">
            {t('mlUnavailableExact', 'Model unavailable. Rule-based result is unchanged.')}
          </p>
        )}
      </section>

      {/* 5. How they compare */}
      <section className="rounded-control border border-border px-3.5 py-2.5 text-sm text-ink">
        <span className="font-semibold">{t('howTheyCompare', 'How they compare')}: </span>
        <span className="text-ink-secondary">{explanation?.comparison}</span>
      </section>

      {/* 6. Expandable arithmetic */}
      <section className="border-t border-border pt-3">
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
          <ol className="mt-2 space-y-1.5 rounded-control border border-border bg-surface p-3 text-sm font-mono text-ink">
            {(explanation?.arithmeticSteps || []).map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        )}
      </section>
    </Card>
  );
}
