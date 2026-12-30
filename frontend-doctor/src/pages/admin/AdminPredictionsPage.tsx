import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  ShieldAlert,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  buildPreviewPredictions,
  isAppOffline,
  MISSING_ADMIN_ENDPOINTS,
  type AdminDiseaseKey,
} from '@/api/adminApi';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
  OutdatedPredictionBanner,
  SyntheticPreviewBadge,
} from '@/components/admin/AdminStateViews';

const DISEASE_LABEL: Record<AdminDiseaseKey, string> = {
  SICKLE_CELL: 'Sickle Cell',
  MATERNAL: 'Maternal',
  CHILD_NUTRITION: 'Child Nutrition',
  FEVER_OUTBREAK: 'Fever / Outbreak',
};

export function AdminPredictionsPage() {
  const { t } = useTranslation();
  const [diseaseFilter, setDiseaseFilter] = useState<'ALL' | AdminDiseaseKey>('ALL');

  const outbreaksQuery = useQuery({
    queryKey: ['admin-outbreaks'],
    queryFn: () => adminApi.getOutbreaks(),
  });

  const districtsQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => adminApi.getDistricts(),
  });

  const mlHealthQuery = useQuery({
    queryKey: ['admin-ml-health'],
    queryFn: () => adminApi.getMlHealth(),
  });

  const isOfflineErr =
    isAppOffline() ||
    outbreaksQuery.error instanceof AdminOfflineError ||
    districtsQuery.error instanceof AdminOfflineError;

  const isLoading = outbreaksQuery.isLoading || districtsQuery.isLoading || mlHealthQuery.isLoading;
  const hasError = !isOfflineErr && (outbreaksQuery.isError || districtsQuery.isError);

  const mlHealth = mlHealthQuery.data ?? {
    status: 'UNKNOWN',
    modelLoaded: false,
    reachable: false,
  };

  const predictions = useMemo(
    () =>
      buildPreviewPredictions(
        outbreaksQuery.data ?? [],
        districtsQuery.data ?? [],
        mlHealth
      ),
    [outbreaksQuery.data, districtsQuery.data, mlHealth]
  );

  const filtered = predictions.filter(
    (p) => diseaseFilter === 'ALL' || p.disease === diseaseFilter
  );

  const hasLowOrOutdated = filtered.some((p) => p.isLowConfidence || p.isOutdated);

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.predEyebrow', 'Planning Signals (Officer Review Only)')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.predTitle', 'Regional Predictions')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t(
              'adminPortal.predSub',
              'Real outbreak rule signals paired with clearly labeled [Synthetic Preview] planning estimates. No diagnosis or drug suggestions.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: mlHealth.modelLoaded ? 'var(--doc-primary-tint)' : 'var(--doc-bg)',
              border: `1px solid ${mlHealth.modelLoaded ? '#99F6E4' : 'var(--doc-border)'}`,
              color: mlHealth.modelLoaded ? 'var(--doc-primary)' : 'var(--doc-text-secondary)',
            }}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {mlHealth.modelLoaded
              ? `ML ${mlHealth.modelVersion || 'loaded'}`
              : t('adminPortal.mlStatusPending', 'ML regional API pending')}
          </span>
          <SyntheticPreviewBadge />
        </div>
      </div>

      {isOfflineErr && (
        <AdminOfflineBanner
          onRetry={() => {
            void outbreaksQuery.refetch();
            void districtsQuery.refetch();
            void mlHealthQuery.refetch();
          }}
        />
      )}

      {hasLowOrOutdated && <OutdatedPredictionBanner />}

      {/* Missing Backend Notice */}
      <div
        className="rounded-[12px] px-4 py-3 text-xs"
        style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
      >
        <strong style={{ color: 'var(--doc-text)' }}>Honest data note:</strong>{' '}
        FastAPI exposes single-patient <code>/predict</code> only; no regional forecast endpoint exists yet (
        <code>{MISSING_ADMIN_ENDPOINTS.regionalPredictions}</code>). Cards marked <strong>[Synthetic Preview]</strong> show rule-based cohort context—never simulated SHAP values.
      </div>

      {/* Disease Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'FEVER_OUTBREAK', 'SICKLE_CELL', 'MATERNAL', 'CHILD_NUTRITION'] as const).map((key) => {
          const active = diseaseFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setDiseaseFilter(key)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: active ? '#0F766E' : 'var(--doc-surface)',
                color: active ? '#FFFFFF' : 'var(--doc-text-secondary)',
                border: `1.5px solid ${active ? '#0F766E' : 'var(--doc-border)'}`,
              }}
            >
              {key === 'ALL' ? t('common.all', 'All') : DISEASE_LABEL[key]}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <AdminSkeleton cards={0} rows={5} />
      ) : hasError ? (
        <AdminErrorState
          message={(outbreaksQuery.error as Error)?.message || (districtsQuery.error as Error)?.message}
          onRetry={() => {
            void outbreaksQuery.refetch();
            void districtsQuery.refetch();
          }}
        />
      ) : filtered.length === 0 ? (
        <AdminEmptyState />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((pred) => {
            const isHigh = pred.riskLevel === 'CRITICAL' || pred.riskLevel === 'HIGH';
            return (
              <article
                key={pred.id}
                className="doc-card p-5 space-y-4 flex flex-col justify-between"
                style={{
                  borderLeftWidth: '4px',
                  borderLeftColor: isHigh ? '#C8102E' : pred.riskLevel === 'MODERATE' ? '#B45309' : '#0F766E',
                }}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}
                        >
                          {DISEASE_LABEL[pred.disease]}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: isHigh ? '#C8102E' : pred.riskLevel === 'MODERATE' ? 'var(--doc-amber-bg)' : 'var(--doc-primary-tint)',
                            color: isHigh ? '#FFFFFF' : pred.riskLevel === 'MODERATE' ? 'var(--doc-amber)' : 'var(--doc-primary)',
                          }}
                        >
                          {pred.riskLevel}
                        </span>
                        {pred.reasonsSource === 'synthetic_preview' && <SyntheticPreviewBadge label="Preview" />}
                      </div>
                      <h2 className="mt-2 font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                        {pred.region}
                      </h2>
                      <p className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                        {pred.district} · {pred.timePeriod}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-heading text-3xl font-bold" style={{ color: isHigh ? '#C8102E' : 'var(--doc-text)' }}>
                        {pred.predictedCases}
                      </p>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                        {t('adminPortal.predCasesLabel', 'est. cases')}
                      </p>
                    </div>
                  </div>

                  {/* Confidence + Model Version + Flags */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className="rounded-md px-2 py-0.5 font-semibold"
                      style={{
                        backgroundColor: pred.isLowConfidence ? 'var(--doc-amber-bg)' : 'var(--doc-bg)',
                        color: pred.isLowConfidence ? 'var(--doc-amber)' : 'var(--doc-text)',
                        border: `1px solid ${pred.isLowConfidence ? 'var(--doc-amber-border)' : 'var(--doc-border)'}`,
                      }}
                    >
                      Confidence: {pred.confidencePct}%
                      {pred.isLowConfidence ? ' (Low)' : ''}
                    </span>
                    {pred.isOutdated && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold"
                        style={{ backgroundColor: 'var(--doc-safety-bg)', color: '#C8102E', border: '1px solid var(--doc-safety-border)' }}
                      >
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Outdated (&gt;7 days)
                      </span>
                    )}
                    <span style={{ color: 'var(--doc-text-secondary)' }}>
                      {pred.modelVersion}
                    </span>
                  </div>

                  {/* Top Reasons */}
                  <div className="rounded-[10px] p-3 space-y-1" style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border-soft)' }}>
                    <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
                      {t('adminPortal.topReasons', 'Top Reasons')}
                    </p>
                    <ul className="list-disc pl-4 text-xs space-y-0.5" style={{ color: 'var(--doc-text)' }}>
                      {pred.topReasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Suggested Public Health Actions (Officer Review) */}
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1" style={{ color: 'var(--doc-primary)' }}>
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('adminPortal.suggestedActions', 'Suggested Public Health Steps (Officer Review)')}
                    </p>
                    <ul className="list-disc pl-4 text-xs space-y-0.5" style={{ color: 'var(--doc-text-secondary)' }}>
                      {pred.suggestedActions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-2 flex justify-end" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                  <Link
                    to={`/admin/actions?prefillRegion=${encodeURIComponent(pred.district)}&prefillDisease=${encodeURIComponent(pred.disease)}&prefillTitle=${encodeURIComponent(pred.suggestedActions[0] || '')}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                    style={{ color: 'var(--doc-primary)' }}
                  >
                    <span>{t('adminPortal.trackActionLink', 'Convert to Action Task')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
