import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  OctagonAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  maskSmallCount,
} from '@/api/adminApi';
import { DistrictLeafletMap } from '@/components/admin/DistrictLeafletMap';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
  SyntheticPreviewBadge,
} from '@/components/admin/AdminStateViews';

export function AdminOverviewPage() {
  const { t } = useTranslation();
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [offline, setOffline] = useState(() => isAppOffline());

  useEffect(() => {
    const sync = () => setOffline(isAppOffline());
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    window.addEventListener('sicklesathi:sim-offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      window.removeEventListener('sicklesathi:sim-offline', sync);
    };
  }, []);

  const districtsQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => adminApi.getDistricts(),
  });

  const outbreaksQuery = useQuery({
    queryKey: ['admin-outbreaks'],
    queryFn: () => adminApi.getOutbreaks(),
  });

  const alertsQuery = useQuery({
    queryKey: ['admin-alerts'],
    queryFn: () => adminApi.getAlerts(),
  });

  const inventoryQuery = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: () => adminApi.getInventory(),
  });

  const isLoading =
    districtsQuery.isLoading || outbreaksQuery.isLoading || alertsQuery.isLoading;
  const isOfflineErr =
    offline ||
    districtsQuery.error instanceof AdminOfflineError ||
    outbreaksQuery.error instanceof AdminOfflineError;
  const hasError = !isOfflineErr && (districtsQuery.isError || outbreaksQuery.isError);

  const districts = districtsQuery.data ?? [];
  const clusters = outbreaksQuery.data ?? [];
  const alerts = alertsQuery.data ?? [];
  const inventory = inventoryQuery.data ?? [];

  const totals = useMemo(() => {
    const totalPatients = districts.reduce((s, d) => s + d.patients, 0);
    const highRisk = districts.reduce((s, d) => s + d.highRisk + d.redFlags, 0);
    const overdue = districts.reduce((s, d) => s + d.overdue, 0);
    // Derived illustrative estimates (no GET /api/admin/kpis endpoint yet)
    const newThisMonth = Math.round(totalPatients * 0.08);
    const screeningCoveragePct = totalPatients > 0 ? Math.min(96, Math.round(64 + (totalPatients % 19))) : 0;
    const openAlerts = alerts.filter((a) => a.status === 'OPEN').length;
    const lowStockFacilities = new Set(inventory.filter((i) => i.lowStock).map((i) => i.facilityId)).size;
    return {
      totalPatients,
      highRisk,
      overdue,
      newThisMonth,
      screeningCoveragePct,
      openAlerts,
      lowStockFacilities,
    };
  }, [districts, alerts, inventory]);

  // Ranked areas needing attention in <10 seconds
  const rankedAreas = useMemo(() => {
    const rows = districts.flatMap((d) =>
      d.villages.map((v) => {
        const hasCluster = clusters.some(
          (c) =>
            c.district.toLowerCase() === d.district.toLowerCase() &&
            c.villages.some((cv) => cv.toLowerCase() === v.village.toLowerCase())
        );
        const urgencyScore = v.redFlags * 5 + v.highRisk * 2 + v.overdue + (hasCluster ? 12 : 0);
        return {
          ...v,
          hasCluster,
          urgencyScore,
        };
      })
    );
    return rows.sort((a, b) => b.urgencyScore - a.urgencyScore).slice(0, 6);
  }, [districts, clusters]);

  const refetchAll = () => {
    void districtsQuery.refetch();
    void outbreaksQuery.refetch();
    void alertsQuery.refetch();
    void inventoryQuery.refetch();
  };

  return (
    <div className="space-y-5 doc-fade-up">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.eyebrow', 'District Officer Command')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.overviewTitle', 'District Overview')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t(
              'adminPortal.overviewSub',
              'Population-level summary with privacy masking (<5 suppressed), focal surveillance map, and top priority areas.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SyntheticPreviewBadge label={t('adminPortal.aggMaskBadge', 'Aggregates · <5 masked')} />
          <Link to="/admin/predictions" className="doc-btn-primary text-xs sm:text-sm">
            <span>{t('adminPortal.viewPredictions', 'View Predictions')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {isOfflineErr && <AdminOfflineBanner onRetry={refetchAll} />}

      {isLoading ? (
        <AdminSkeleton cards={5} rows={6} />
      ) : hasError ? (
        <AdminErrorState
          message={(districtsQuery.error as Error)?.message || (outbreaksQuery.error as Error)?.message}
          onRetry={refetchAll}
        />
      ) : (
        <>
          {/* 5 KPI Cards */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="doc-card doc-lift p-4" style={{ borderLeftWidth: '4px', borderLeftColor: '#0F766E' }}>
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-text-secondary)' }}>
                <span className="text-[11px] font-bold uppercase tracking-wide">
                  {t('adminPortal.kpiTotal', 'Total Patients')}
                </span>
                <Users className="h-4 w-4 shrink-0" style={{ color: '#0F766E' }} aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {totals.totalPatients}
              </p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
                {districts.length} {t('adminPortal.districtsWord', 'districts')}
              </p>
            </div>

            <div className="doc-card doc-lift p-4" style={{ borderLeftWidth: '4px', borderLeftColor: '#C8102E' }}>
              <div className="flex items-center justify-between" style={{ color: '#C8102E' }}>
                <span className="text-[11px] font-bold uppercase tracking-wide">
                  {t('adminPortal.kpiHighRisk', 'High-Risk')}
                </span>
                <OctagonAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: '#C8102E' }}>
                {totals.highRisk}
              </p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
                {totals.openAlerts} {t('adminPortal.openAlertsWord', 'open alerts')}
              </p>
            </div>

            <div className="doc-card doc-lift p-4" style={{ borderLeftWidth: '4px', borderLeftColor: '#B45309' }}>
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-amber)' }}>
                <span className="text-[11px] font-bold uppercase tracking-wide">
                  {t('adminPortal.kpiNewMonth', 'New This Month')}
                </span>
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {totals.newThisMonth}
              </p>
              <p className="mt-1 text-[10px] font-semibold" style={{ color: 'var(--doc-amber)' }}>
                {t('adminPortal.syntheticPreview', '[Synthetic Preview]')}
              </p>
            </div>

            <div className="doc-card doc-lift p-4" style={{ borderLeftWidth: '4px', borderLeftColor: '#0F766E' }}>
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-primary)' }}>
                <span className="text-[11px] font-bold uppercase tracking-wide">
                  {t('adminPortal.kpiCoverage', 'Screening Coverage')}
                </span>
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {totals.screeningCoveragePct}%
              </p>
              <p className="mt-1 text-[10px] font-semibold" style={{ color: 'var(--doc-amber)' }}>
                {t('adminPortal.syntheticPreview', '[Synthetic Preview]')}
              </p>
            </div>

            <div className="doc-card doc-lift p-4" style={{ borderLeftWidth: '4px', borderLeftColor: '#64748B' }}>
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-text-secondary)' }}>
                <span className="text-[11px] font-bold uppercase tracking-wide">
                  {t('adminPortal.kpiOverdue', 'Overdue Follow-ups')}
                </span>
                <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {totals.overdue}
              </p>
              <p className="mt-1 text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
                {totals.lowStockFacilities} {t('adminPortal.lowStockFacWord', 'PHCs low stock')}
              </p>
            </div>
          </div>

          {/* Focal Map + Ranked Priority Areas (10-second scan) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <section className="lg:col-span-7 doc-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                  <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                    {t('adminPortal.mapTitle', 'District Surveillance Map')}
                  </h2>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: clusters.length > 0 ? 'var(--doc-safety-bg)' : 'var(--doc-primary-tint)',
                    color: clusters.length > 0 ? '#C8102E' : 'var(--doc-primary)',
                    border: `1px solid ${clusters.length > 0 ? 'var(--doc-safety-border)' : '#99F6E4'}`,
                  }}
                >
                  {clusters.length > 0 ? (
                    <>
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {clusters.length} {t('adminPortal.activeSignalsWord', 'surveillance signal(s)')}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {t('adminPortal.noActiveSignals', 'No cluster signals')}
                    </>
                  )}
                </span>
              </div>

              <DistrictLeafletMap
                districts={districts}
                clusters={clusters}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={(d) => setSelectedDistrict((prev) => (prev === d ? null : d))}
              />

              {clusters.length > 0 && (
                <div
                  className="rounded-[10px] px-3.5 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--doc-safety-bg)',
                    border: '1px solid var(--doc-safety-border)',
                    color: '#C8102E',
                  }}
                >
                  <span>
                    {clusters[0].district}: {clusters[0].caseCount} {clusters[0].symptomGroup}{' '}
                    ({clusters[0].villages.join(', ')}) — {t('adminWs.surveillanceLabel', 'Surveillance signal, not a confirmed outbreak')}
                  </span>
                </div>
              )}
            </section>

            {/* Ranked List of Areas Needing Attention */}
            <section className="lg:col-span-5 doc-card overflow-hidden">
              <div
                className="flex items-center justify-between gap-2 px-5 py-4"
                style={{ borderBottom: '1px solid var(--doc-border-soft)' }}
              >
                <div>
                  <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                    {t('adminPortal.priorityAreasTitle', 'Areas Needing Attention')}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>
                    {t('adminPortal.priorityAreasSub', 'Ranked by cluster signals, red flags, and overdue counts (<5 masked).')}
                  </p>
                </div>
              </div>

              {rankedAreas.length === 0 ? (
                <div className="p-6">
                  <AdminEmptyState />
                </div>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--doc-border-soft)' }}>
                  {rankedAreas.map((area, idx) => (
                    <li
                      key={`${area.district}-${area.village}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors"
                      style={{
                        borderLeft: area.hasCluster ? '4px solid #C8102E' : '4px solid transparent',
                        backgroundColor:
                          selectedDistrict?.toLowerCase() === area.district.toLowerCase()
                            ? 'var(--doc-primary-tint)'
                            : 'transparent',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                            style={{
                              backgroundColor: area.hasCluster ? '#C8102E' : 'var(--doc-primary-soft)',
                              color: area.hasCluster ? '#FFFFFF' : 'var(--doc-primary)',
                            }}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-heading text-sm font-bold truncate" style={{ color: 'var(--doc-text)' }}>
                            {area.village}
                          </span>
                          {area.hasCluster && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase shrink-0"
                              style={{ backgroundColor: '#C8102E', color: '#FFFFFF' }}
                            >
                              {t('adminPortal.signalTag', 'Signal')}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 pl-7 text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                          {area.district} · {t('adminPortal.patientsShort', 'Patients')}: {maskSmallCount(area.patients)} ·{' '}
                          {t('adminPortal.overdueShort', 'Overdue')}: {maskSmallCount(area.overdue)}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div className="text-xs font-bold" style={{ color: area.redFlags > 0 ? '#C8102E' : 'var(--doc-amber)' }}>
                          {t('adminPortal.highShort', 'High/RF')}: {maskSmallCount(area.redFlags + area.highRisk)}
                        </div>
                        <Link
                          to={`/admin/regions?district=${encodeURIComponent(area.district)}`}
                          className="text-[11px] font-semibold hover:underline"
                          style={{ color: 'var(--doc-primary)' }}
                        >
                          {t('adminPortal.drillDown', 'Inspect →')}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
