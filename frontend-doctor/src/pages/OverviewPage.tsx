import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  OctagonAlert,
  Printer,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import {
  loadAllDoctorVisits,
  statusBadgeLabel,
  type DoctorPatientState,
} from '@/lib/doctorVisits';
import { LocationFilters } from '@/components/LocationFilters';
import { PreConsultDrawer } from '@/components/PreConsultDrawer';
import { EmptyState, ErrorState, LoadingCardsSkeleton, LoadingTableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { FilterParams } from '@/types/contract';

type QuickFilter = 'ALL' | 'URGENT' | 'REFERRED' | 'SEEN_TODAY';

export function OverviewPage() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<FilterParams>({});
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [preConsultId, setPreConsultId] = useState<string | null>(null);
  const [visitStates, setVisitStates] = useState<Record<string, DoctorPatientState>>(() =>
    loadAllDoctorVisits()
  );

  useEffect(() => {
    const sync = () => setVisitStates(loadAllDoctorVisits());
    window.addEventListener('sicklesathi:doctor-visits-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('sicklesathi:doctor-visits-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['doctor-overview', filters],
    queryFn: () => api.getOverview(filters),
  });

  const translateRuleReason = (key: string) => {
    const translated = t(`ruleLabels.${key}`, { defaultValue: '' });
    if (translated) return translated;
    const rf = t(`redFlagLabels.${key}`, { defaultValue: '' });
    return rf || key.replace(/_/g, ' ');
  };

  const ageText = (age: number) =>
    age === 1 ? t('overview.ageSingular', '1 yr') : t('overview.agePlural', '{{count}} yrs', { count: age });

  const isSameLocalDay = (iso?: string) => {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  };

  const seenTodayCount = useMemo(() => {
    const list = data?.highestRiskPatients ?? [];
    return list.filter((p) => {
      const st = visitStates[p.id];
      return st && st.status !== 'WAITING' && isSameLocalDay(st.lastSeenAt);
    }).length;
  }, [data, visitStates]);

  const referredCount = useMemo(() => {
    const list = data?.highestRiskPatients ?? [];
    return list.filter(
      (p) => Boolean(p.activeReferralStatus) || p.riskLevel === 'RED_FLAG' || p.redFlagTriggered
    ).length;
  }, [data]);

  const filteredPatients = useMemo(() => {
    const list = data?.highestRiskPatients ?? [];
    if (quickFilter === 'URGENT') {
      return list.filter((p) => p.riskLevel === 'RED_FLAG' || p.redFlagTriggered);
    }
    if (quickFilter === 'REFERRED') {
      return list.filter(
        (p) => Boolean(p.activeReferralStatus) || p.riskLevel === 'RED_FLAG' || p.redFlagTriggered
      );
    }
    if (quickFilter === 'SEEN_TODAY') {
      return list.filter((p) => {
        const st = visitStates[p.id];
        return st && st.status !== 'WAITING' && isSameLocalDay(st.lastSeenAt);
      });
    }
    return list;
  }, [data, quickFilter, visitStates]);

  const maxScore = 13;

  const renderStatusBadge = (patientId: string) => {
    const st = visitStates[patientId];
    const hasNextVisit = Boolean(st?.latestEntry?.nextVisitDate);
    const labelKey = (() => {
      if (hasNextVisit && st?.status === 'SEEN') return 'overview.statusFollowup';
      switch (st?.status) {
        case 'SEEN':
          return 'overview.statusSeen';
        case 'ADMITTED':
          return 'overview.statusAdmitted';
        case 'REFERRED_DH':
          return 'overview.statusReferredDh';
        default:
          return 'overview.statusWaiting';
      }
    })();
    const text = t(labelKey, statusBadgeLabel(st?.status, hasNextVisit));

    if (st?.status === 'SEEN' && hasNextVisit) {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
          style={{ backgroundColor: 'var(--doc-primary-tint)', color: 'var(--doc-primary)', border: '1px solid #99F6E4' }}
        >
          <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
          {text}
        </span>
      );
    }
    if (st?.status === 'SEEN') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
          style={{ backgroundColor: 'var(--doc-primary-tint)', color: 'var(--doc-primary)', border: '1px solid #99F6E4' }}
        >
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          {text}
        </span>
      );
    }
    if (st?.status === 'ADMITTED' || st?.status === 'REFERRED_DH') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
          style={{ backgroundColor: 'var(--doc-amber-bg)', color: 'var(--doc-amber)', border: '1px solid var(--doc-amber-border)' }}
        >
          {text}
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
        style={{ backgroundColor: '#F1F5F9', color: '#475569', border: '1px solid #CBD5E1' }}
      >
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        {text}
      </span>
    );
  };

  return (
    <div className="space-y-5 doc-fade-up">
      {/* Calm Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('overview.title')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('overview.subtitlePlain', 'Daily priority list of patients referred by ASHA workers and needing timely doctor review.')}
          </p>
        </div>

        <Link
          to="/handover"
          className="doc-btn-primary text-sm w-fit shrink-0"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t('tabs.patientsSummary', 'Patients & Summary')}</span>
        </Link>
      </div>

      {/* Top 4 Clickable KPI Cards */}
      {isLoading ? (
        <div className="space-y-5">
          <LoadingCardsSkeleton count={4} />
          <LoadingTableSkeleton rows={6} />
        </div>
      ) : isError ? (
        <ErrorState
          message={(error as { message?: string })?.message}
          onRetry={() => void refetch()}
        />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setQuickFilter((f) => (f === 'URGENT' ? 'ALL' : 'URGENT'))}
              className="doc-card doc-lift text-left p-5"
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: 'var(--doc-safety)',
                boxShadow: quickFilter === 'URGENT' ? '0 0 0 2px rgba(185, 28, 28, 0.28)' : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2" style={{ color: 'var(--doc-safety)' }}>
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                  <span className="doc-pulse-dot" style={{ color: '#B91C1C' }} aria-hidden="true" />
                  {t('overview.kpiUrgentTitle', 'Needs Urgent Care')}
                </span>
                <OctagonAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-heading text-3xl font-bold" style={{ color: 'var(--doc-safety)' }}>
                {data.summary.redFlagCount}
              </p>
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--doc-text-secondary)' }}>
                {t('overview.kpiUrgentNote', 'ASHA urgent referrals waiting to be seen')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setQuickFilter((f) => (f === 'REFERRED' ? 'ALL' : 'REFERRED'))}
              className="doc-card doc-lift text-left p-5"
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: 'var(--doc-amber)',
                boxShadow: quickFilter === 'REFERRED' ? '0 0 0 2px rgba(180, 83, 9, 0.25)' : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2" style={{ color: 'var(--doc-amber)' }}>
                <span className="text-xs font-bold uppercase tracking-wide">
                  {t('overview.kpiHighTitle', 'High Risk')}
                </span>
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {data.summary.highRiskCount}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                {t('overview.kpiHighNote', 'Review promptly')}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setQuickFilter((f) => (f === 'SEEN_TODAY' ? 'ALL' : 'SEEN_TODAY'))}
              className="doc-card doc-lift text-left p-5"
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: 'var(--doc-primary)',
                boxShadow: quickFilter === 'SEEN_TODAY' ? '0 0 0 2px rgba(15, 118, 110, 0.25)' : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2" style={{ color: 'var(--doc-primary)' }}>
                <span className="text-xs font-bold uppercase tracking-wide">
                  {t('overview.kpiFollowupTitle', 'Waiting for Follow-up')}
                </span>
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {data.summary.overdueFollowUps}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                {t('overview.kpiFollowupNote', '{{count}} seen today', { count: seenTodayCount })}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setQuickFilter('ALL')}
              className="doc-card doc-lift text-left p-5"
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: '#64748B',
              }}
            >
              <div className="flex items-center justify-between gap-2" style={{ color: 'var(--doc-text-secondary)' }}>
                <span className="text-xs font-bold uppercase tracking-wide">
                  {t('overview.totalPatients', 'Total Patients')}
                </span>
                <Users className="h-4 w-4 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
                {data.summary.totalPatients}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                {t('overview.kpiTotalNote', 'All active patients under care')}
              </p>
            </button>
          </div>

          {/* Compact Inline Filter Bar + Quick Pill Group */}
          <LocationFilters
            filters={filters}
            options={data.filterOptions}
            onChange={setFilters}
            rightSlot={
              <div
                className="flex flex-wrap items-center gap-1 rounded-[10px] p-1"
                style={{ backgroundColor: 'var(--doc-tint)', border: '1px solid var(--doc-border)' }}
              >
                {(
                  [
                    { id: 'ALL', label: t('common.all') },
                    { id: 'URGENT', label: `${t('overview.pillUrgent', 'Urgent')} (${data.summary.redFlagCount})` },
                    { id: 'REFERRED', label: `${t('overview.pillReferred', 'Referred by ASHA')} (${referredCount})` },
                    { id: 'SEEN_TODAY', label: `${t('overview.pillSeenToday', 'Seen Today')} (${seenTodayCount})` },
                  ] as const
                ).map((pill) => {
                  const active = quickFilter === pill.id;
                  const bg = active
                    ? pill.id === 'URGENT'
                      ? '#B91C1C'
                      : '#0F766E'
                    : 'transparent';
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setQuickFilter(pill.id)}
                      className="rounded-[7px] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
                      style={{
                        backgroundColor: bg,
                        color: active ? '#FFFFFF' : 'var(--doc-text-secondary)',
                      }}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            }
          />

          {/* Scannable Patient Table */}
          <div className="doc-card overflow-hidden">
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-4"
              style={{ borderBottom: '1px solid var(--doc-border-soft)' }}
            >
              <div>
                <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                  {t('overview.highestRiskTableTitle')}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('overview.tableSubPlain', 'Urgent cases shown first. Click Open Summary to record visit notes, status, and next meetup.')}
                </p>
              </div>
              <span
                className="rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: 'var(--doc-primary-tint)', color: 'var(--doc-primary)', border: '1px solid #99F6E4' }}
              >
                {t('overview.showingCount', { count: filteredPatients.length, defaultValue: `${filteredPatients.length} shown` })}
              </span>
            </div>

            {filteredPatients.length === 0 ? (
              <div className="p-8">
                <EmptyState />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                      <TableHead>{t('overview.patient')}</TableHead>
                      <TableHead>{t('overview.location')}</TableHead>
                      <TableHead>{t('overview.colPriority', 'Priority')}</TableHead>
                      <TableHead>{t('overview.colAshaStatus', 'Visit Status')}</TableHead>
                      <TableHead>{t('overview.riskReasons')}</TableHead>
                      <TableHead className="text-right">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPatients.map((patient) => {
                      const isRed = patient.riskLevel === 'RED_FLAG' || patient.redFlagTriggered;
                      const pct = Math.min(100, Math.round((patient.score / maxScore) * 100));
                      const isExpanded = Boolean(expandedRows[patient.id]);
                      const reasons = patient.firedRules ?? [];
                      const visibleReasons = isExpanded ? reasons : reasons.slice(0, 2);
                      const hiddenCount = reasons.length - 2;

                      return (
                        <TableRow
                          key={patient.id}
                          style={{
                            borderLeft: isRed ? '4px solid #B91C1C' : '4px solid transparent',
                          }}
                        >
                          {/* Patient Identity */}
                          <TableCell className="min-w-[200px] py-3.5">
                            <div className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                              {patient.name}
                            </div>
                            <div className="mt-0.5 text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                              {patient.syntheticId} · {ageText(patient.age)}
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {patient.isPregnant && (
                                <Badge variant="primary" className="text-[11px] px-1.5 py-0">
                                  {t('common.pregnant')}
                                  {patient.trimester ? ` · T${patient.trimester}` : ''}
                                </Badge>
                              )}
                              {patient.geneticConsentGranted && patient.genotype ? (
                                <Badge variant="outline" className="text-[11px] px-1.5 py-0">
                                  {patient.genotype}
                                </Badge>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0 text-[11px]"
                                  style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
                                >
                                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                  {t('overview.maskedShort', 'Consent needed')}
                                </span>
                              )}
                            </div>
                          </TableCell>

                          {/* Location */}
                          <TableCell className="min-w-[130px] py-3.5">
                            <div className="text-sm font-medium" style={{ color: 'var(--doc-text)' }}>
                              {patient.village}
                            </div>
                            <div className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                              {patient.phc}
                            </div>
                          </TableCell>

                          {/* Plain-English Priority */}
                          <TableCell className="min-w-[150px] py-3.5">
                            {isRed ? (
                              <div className="space-y-1">
                                <span
                                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide whitespace-nowrap"
                                  style={{ backgroundColor: '#B91C1C', color: '#FFFFFF' }}
                                >
                                  {t('overview.urgentBadge', 'URGENT CARE')}
                                </span>
                                <div className="text-[11px] font-medium" style={{ color: 'var(--doc-safety)' }}>
                                  {t('overview.needsUrgentCare', 'Needs Urgent Care')}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1.5 max-w-[125px]">
                                <span
                                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap"
                                  style={{
                                    backgroundColor:
                                      patient.riskLevel === 'HIGH'
                                        ? 'var(--doc-amber-bg)'
                                        : patient.riskLevel === 'MODERATE'
                                        ? 'var(--doc-amber-bg)'
                                        : 'var(--doc-primary-tint)',
                                    color:
                                      patient.riskLevel === 'HIGH' || patient.riskLevel === 'MODERATE'
                                        ? 'var(--doc-amber)'
                                        : 'var(--doc-primary)',
                                    border: `1px solid ${
                                      patient.riskLevel === 'HIGH' || patient.riskLevel === 'MODERATE'
                                        ? 'var(--doc-amber-border)'
                                        : '#99F6E4'
                                    }`,
                                  }}
                                >
                                  {t(`risk.${patient.riskLevel}`, patient.riskLevel)} · {patient.score}/{maxScore}
                                </span>
                                <div
                                  className="h-1.5 w-full overflow-hidden rounded-full"
                                  style={{ backgroundColor: 'var(--doc-border-soft)' }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${pct}%`,
                                      backgroundColor:
                                        patient.riskLevel === 'HIGH' || patient.riskLevel === 'MODERATE'
                                          ? '#B45309'
                                          : '#0F766E',
                                    }}
                                  />
                                </div>
                              </div>
                            )}
                          </TableCell>

                          {/* ASHA Referral / Doctor Meet Status Badge */}
                          <TableCell className="min-w-[145px] py-3.5">
                            {renderStatusBadge(patient.id)}
                          </TableCell>

                          {/* Stacked Reason Chips (max 2 + expand) */}
                          <TableCell className="min-w-[210px] max-w-[260px] py-3.5">
                            {reasons.length === 0 ? (
                              <span className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                                {t('common.none')}
                              </span>
                            ) : (
                              <div className="flex flex-col items-start gap-1">
                                {visibleReasons.map((ruleKey) => (
                                  <span
                                    key={ruleKey}
                                    className="inline-block max-w-full truncate rounded-md px-2 py-0.5 text-xs"
                                    style={{
                                      backgroundColor: 'var(--doc-bg)',
                                      border: '1px solid var(--doc-border)',
                                      color: 'var(--doc-text)',
                                    }}
                                    title={translateRuleReason(ruleKey)}
                                  >
                                    {translateRuleReason(ruleKey)}
                                  </span>
                                ))}
                                {hiddenCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRows((prev) => ({ ...prev, [patient.id]: !isExpanded }))
                                    }
                                    className="text-[11px] font-semibold hover:underline"
                                    style={{ color: 'var(--doc-primary)' }}
                                  >
                                    {isExpanded
                                      ? t('overview.showLess', 'Show less')
                                      : `+${hiddenCount} ${t('overview.moreReasons', 'more')}`}
                                  </button>
                                )}
                              </div>
                            )}
                          </TableCell>

                          {/* Actions: Open Summary + Quick peek + Print Note */}
                          <TableCell className="text-right whitespace-nowrap py-3.5">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Link
                                to={`/handover?patientId=${encodeURIComponent(patient.id)}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold transition-colors whitespace-nowrap"
                                style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
                              >
                                {t('overview.openSummaryBtn', 'Open Summary')}
                              </Link>
                              <button
                                type="button"
                                onClick={() => setPreConsultId(patient.id)}
                                title={t('preconsult.title', 'Quick Summary')}
                                aria-label={t('preconsult.title', 'Quick Summary')}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors"
                                style={{
                                  border: '1.5px solid var(--doc-border)',
                                  backgroundColor: 'var(--doc-surface)',
                                  color: 'var(--doc-text-secondary)',
                                }}
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <Link
                                to={`/handover?patientId=${encodeURIComponent(patient.id)}&print=1`}
                                className="inline-flex h-9 items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap"
                                style={{
                                  border: '1.5px solid var(--doc-border)',
                                  backgroundColor: 'var(--doc-surface)',
                                  color: 'var(--doc-text)',
                                }}
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="hidden xl:inline">{t('overview.printNoteBtn', 'Print Note')}</span>
                              </Link>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </>
      ) : null}

      <PreConsultDrawer patientId={preConsultId} onClose={() => setPreConsultId(null)} />
    </div>
  );
}
