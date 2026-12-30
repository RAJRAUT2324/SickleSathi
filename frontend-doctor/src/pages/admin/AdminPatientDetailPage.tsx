import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, CheckCircle2, ClipboardList, Home, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/adminApi';
import { AdminErrorState, AdminSkeleton } from '@/components/admin/AdminStateViews';

export function AdminPatientDetailPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();

  const detailQuery = useQuery({
    queryKey: ['admin-patient-detail', id],
    queryFn: () => adminApi.getPatientDetail(id),
    enabled: Boolean(id),
  });

  if (detailQuery.isLoading) {
    return <AdminSkeleton cards={2} rows={4} />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <Link to="/admin/patients" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: 'var(--doc-primary)' }}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('adminPortal.backToPatients', 'Back to Patients Registry')}</span>
        </Link>
        <AdminErrorState message={(detailQuery.error as Error)?.message} onRetry={() => void detailQuery.refetch()} />
      </div>
    );
  }

  const p = detailQuery.data;
  const riskLevel = p.latestRisk?.level || 'LOW';
  const riskBg =
    riskLevel === 'RED_FLAG' ? '#C8102E' : riskLevel === 'HIGH' || riskLevel === 'MODERATE' ? 'var(--doc-amber-bg)' : 'var(--doc-primary-tint)';
  const riskColor =
    riskLevel === 'RED_FLAG' ? '#FFFFFF' : riskLevel === 'HIGH' || riskLevel === 'MODERATE' ? 'var(--doc-amber)' : 'var(--doc-primary)';

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link to="/admin/patients" className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--doc-primary)' }}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('adminPortal.backToPatients', 'Back to Patients Registry')}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
              {p.name}
            </h1>
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ backgroundColor: riskBg, color: riskColor }}>
              {riskLevel.replace('_', ' ')}
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {p.syntheticId} · {p.age} yrs · {p.sex} · {p.village}, {p.district}
            {p.phc ? ` · ${p.phc}` : ''}
          </p>
        </div>
      </div>

      <div
        className="rounded-[12px] px-4 py-2.5 text-xs font-medium"
        style={{ backgroundColor: 'var(--doc-amber-bg)', border: '1px solid var(--doc-amber-border)', color: 'var(--doc-amber)' }}
      >
        {t('adminPortal.syntheticDataNotice', 'Demo uses synthetic data. Do not enter real patient information.')}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="doc-card p-5 space-y-3">
          <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.detailSummary', 'Patient Summary')}
          </h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.colAbha', 'ABHA / ID')}</dt>
              <dd className="font-mono font-semibold mt-0.5">{p.abhaId || p.provisionalId || p.syntheticId}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.colGenotype', 'Genotype (Consent-Gated)')}</dt>
              <dd className="mt-0.5">
                {p.geneticConsentGranted && p.genotype ? (
                  <span className="rounded-full px-2 py-0.5 font-bold" style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}>
                    {p.genotype}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    {t('common.consentRequired', 'Consent required')}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.fHydroxyurea', 'On Hydroxyurea')}</dt>
              <dd className="font-semibold mt-0.5">{p.onHydroxyurea ? t('common.yes', 'Yes') : t('common.no', 'No')}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.fPregnant', 'Pregnant (SCD context)')}</dt>
              <dd className="font-semibold mt-0.5">{p.isPregnant ? t('common.yes', 'Yes') : t('common.no', 'No')}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.fPriorCrises', 'Prior Crises (12m)')}</dt>
              <dd className="font-semibold mt-0.5">{p.priorCrises12m}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--doc-text-secondary)' }}>{t('adminPortal.fLastVisit', 'Last Visit Date')}</dt>
              <dd className="font-semibold mt-0.5 inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {p.lastVisitDate || '—'}
              </dd>
            </div>
          </dl>
          {p.latestRisk?.summaryReason && (
            <div className="pt-2 text-xs" style={{ borderTop: '1px solid var(--doc-border-soft)', color: 'var(--doc-text-secondary)' }}>
              <strong style={{ color: 'var(--doc-text)' }}>Risk score: {p.latestRisk.score}</strong> — {p.latestRisk.summaryReason}
            </div>
          )}
        </section>

        <section className="doc-card p-5 space-y-3">
          <h2 className="font-heading text-base font-bold flex items-center gap-2" style={{ color: 'var(--doc-text)' }}>
            <ShieldCheck className="h-4 w-4" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
            {t('adminPortal.detailConsents', 'Recorded Consents')}
          </h2>
          {p.consents && p.consents.length > 0 ? (
            <ul className="space-y-2 text-xs">
              {p.consents.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-[10px] px-3 py-2"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border-soft)' }}
                >
                  <div>
                    <div className="font-bold">{c.purpose}</div>
                    <div style={{ color: 'var(--doc-text-secondary)' }}>
                      by {c.recordedBy || 'system'} {c.grantedAt ? `· ${c.grantedAt.slice(0, 10)}` : ''}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold" style={{ color: c.granted ? 'var(--doc-primary)' : 'var(--doc-text-secondary)' }}>
                    {c.granted ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                    {c.granted ? 'GRANTED' : 'NOT GRANTED'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>No consent records logged.</p>
          )}

          {p.household && (
            <div className="pt-2 text-xs flex items-start gap-2" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
              <Home className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
              <div>
                <div className="font-bold">{p.household.headName || 'Household'}</div>
                <div style={{ color: 'var(--doc-text-secondary)' }}>
                  {p.household.village} {p.household.district ? `· ${p.household.district}` : ''}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="doc-card p-5 space-y-3">
        <h2 className="font-heading text-base font-bold flex items-center gap-2" style={{ color: 'var(--doc-text)' }}>
          <ClipboardList className="h-4 w-4" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
          {t('adminPortal.detailTasks', 'Care-Continuity Tasks')}
        </h2>
        {p.tasks && p.tasks.length > 0 ? (
          <ul className="space-y-2 text-xs">
            {p.tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3 py-2.5"
                style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border-soft)' }}
              >
                <div>
                  <div className="font-bold">{task.title}</div>
                  <div style={{ color: 'var(--doc-text-secondary)' }}>
                    {task.type} {task.dueDate ? `· Due ${task.dueDate}` : ''}
                  </div>
                </div>
                <span className="rounded-full px-2 py-0.5 font-bold" style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}>
                  {task.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>No tasks generated yet.</p>
        )}
      </section>
    </div>
  );
}
