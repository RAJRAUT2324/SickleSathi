import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Lock,
  OctagonAlert,
  Printer,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/utils';
import { RiskBadge } from '@/components/RiskBadge';
import { RuleBanner } from '@/components/RuleBanner';
import { EmptyState, ErrorState, LoadingTableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function HandoverPage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('patientId') || '';

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const patientsQuery = useQuery({
    queryKey: ['doctor-patients-search', search, page],
    queryFn: () => api.getPatients({ search, page, size: 6 }),
  });

  const handoverQuery = useQuery({
    queryKey: ['patient-handover', selectedId],
    queryFn: () => api.getPatientHandover(selectedId),
    enabled: Boolean(selectedId),
  });

  const selectPatient = (id: string) => {
    setSearchParams({ patientId: id });
  };

  const translateRuleReason = (key: string) => {
    const rule = t(`ruleLabels.${key}`, { defaultValue: '' });
    if (rule) return rule;
    const rf = t(`redFlagLabels.${key}`, { defaultValue: '' });
    return rf || key;
  };

  const sexLabel = (sex: 'M' | 'F' | 'O') => {
    if (sex === 'M') return t('common.male');
    if (sex === 'F') return t('common.female');
    return t('common.other');
  };

  const handover = handoverQuery.data;

  return (
    <div className="space-y-6">
      {/* Header & Print button (hidden when printing) */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('handover.title')}</h1>
          <p className="mt-1 text-base text-slate-600">{t('handover.subtitle')}</p>
        </div>
        <Button onClick={() => window.print()} disabled={!handover}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          {t('handover.printButton')}
        </Button>
      </div>

      {/* Patient Search Panel (hidden when printing) */}
      <Card className="no-print">
        <CardContent className="p-4 space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('handover.searchPlaceholder')}
              aria-label={t('handover.searchPlaceholder')}
              className="pl-10"
            />
          </div>

          {patientsQuery.isLoading ? (
            <LoadingTableSkeleton rows={3} />
          ) : patientsQuery.isError ? (
            <ErrorState
              message={(patientsQuery.error as { message?: string })?.message}
              onRetry={() => void patientsQuery.refetch()}
            />
          ) : patientsQuery.data && patientsQuery.data.items.length === 0 ? (
            <EmptyState />
          ) : patientsQuery.data ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {patientsQuery.data.items.map((p) => {
                  const isSelected = p.id === selectedId || p.syntheticId === selectedId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPatient(p.id)}
                      className={`flex flex-col items-start gap-1.5 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        isSelected
                          ? 'border-primary bg-primary-soft'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <RiskBadge level={p.riskLevel} />
                      </div>
                      <span className="text-sm text-slate-600">
                        {p.syntheticId} · {p.village} · {p.phc}
                      </span>
                    </button>
                  );
                })}
              </div>

              {patientsQuery.data.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-sm text-slate-600">
                    {t('common.pageOf', {
                      page: patientsQuery.data.page,
                      total: patientsQuery.data.totalPages,
                    })}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      {t('common.previous')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= patientsQuery.data.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      {t('common.next')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Printable One-Page Handover Summary */}
      {!selectedId ? (
        <div className="no-print">
          <EmptyState
            title={t('handover.title')}
            description={t('handover.selectPatientPrompt')}
          />
        </div>
      ) : handoverQuery.isLoading ? (
        <LoadingTableSkeleton rows={8} />
      ) : handoverQuery.isError ? (
        <ErrorState
          message={(handoverQuery.error as { message?: string })?.message}
          onRetry={() => void handoverQuery.refetch()}
        />
      ) : handover ? (
        <article className="print-container rounded-lg border border-slate-300 bg-white p-6 space-y-5">
          {/* Summary Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-300 pb-4 print-avoid-break">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                {t('app.name')} — {t('handover.title')}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                {handover.patient.name}
              </h2>
              <p className="text-sm text-slate-600">
                {t('handover.syntheticId')}: <strong>{handover.patient.syntheticId}</strong> ·{' '}
                {handover.patient.village}, {handover.patient.phc}, {handover.patient.district}
              </p>
            </div>
            <div className="text-right text-sm text-slate-600">
              <div className="mb-1 flex justify-end">
                <RiskBadge
                  level={handover.risk.level}
                  showReferOverride={Boolean(handover.redFlagMessage)}
                />
              </div>
              <p>
                {t('handover.generatedAt')}: {formatDateTime(handover.generatedAt, i18n.language)}
              </p>
              <p>{t('common.version', { version: handover.rulesVersion })}</p>
            </div>
          </div>

          {/* Red-Flag Fixed Override Alert */}
          {handover.redFlagMessage && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-md border border-red-900 bg-risk-redflag px-4 py-2.5 text-sm font-semibold text-white print-avoid-break"
            >
              <OctagonAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {t('risk.RED_FLAG')}: {t('app.referImmediately')}
              </span>
            </div>
          )}

          {/* Profile & Risk Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print-compact-grid print-avoid-break">
            <section className="rounded-md border border-slate-200 p-4 space-y-2.5">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                {t('handover.profileSection')}
              </h3>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-slate-500">{t('common.age')} / {t('common.sex')}</dt>
                <dd className="font-medium text-slate-900">
                  {t('common.years', { count: handover.patient.age })} · {sexLabel(handover.patient.sex)}
                </dd>

                <dt className="text-slate-500">{t('overview.genotype')}</dt>
                <dd>
                  {handover.patient.geneticConsentGranted && handover.patient.genotype ? (
                    <Badge variant="outline">{handover.patient.genotype}</Badge>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('common.consentHidden')}
                    </span>
                  )}
                </dd>

                <dt className="text-slate-500">{t('handover.pregnancyStatus')}</dt>
                <dd className="font-medium text-slate-900">
                  {handover.patient.isPregnant
                    ? handover.patient.trimester
                      ? `${t('common.pregnant')} (${t('common.trimester', { num: handover.patient.trimester })})`
                      : t('common.pregnant')
                    : t('handover.notPregnant')}
                </dd>

                <dt className="text-slate-500">{t('common.huFlag')}</dt>
                <dd className="font-medium text-slate-900">
                  {handover.patient.onHydroxyurea
                    ? t('common.huEnrolled')
                    : t('common.huNotEnrolled')}
                </dd>

                <dt className="text-slate-500">{t('overview.lastVisit')}</dt>
                <dd className="font-medium text-slate-900">
                  {formatDate(handover.patient.lastVisitDate, i18n.language)}
                </dd>

                <dt className="text-slate-500">
                  {handover.patient.abhaId ? t('handover.abhaId') : t('handover.provisionalId')}
                </dt>
                <dd className="font-mono text-xs text-slate-800">
                  {handover.patient.abhaId || handover.patient.provisionalId || '—'}
                </dd>
              </dl>
            </section>

            <section className="rounded-md border border-slate-200 p-4 space-y-3">
              <h3 className="text-base font-semibold text-slate-900">
                {t('handover.riskSection')}
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <RiskBadge level={handover.risk.level} />
                {!handover.redFlagMessage && (
                  <span className="text-sm font-semibold text-slate-900">
                    {t('common.score')}: {handover.risk.score}
                  </span>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('handover.firedRules')}
                </p>
                {handover.risk.firedRules.length === 0 ? (
                  <p className="text-sm text-slate-600">{t('common.none')}</p>
                ) : (
                  <ul className="list-disc pl-5 text-sm text-slate-800 space-y-0.5">
                    {handover.risk.firedRules.map((ruleKey) => (
                      <li key={ruleKey}>{translateRuleReason(ruleKey)}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-200 pt-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('handover.missedDosesSection')}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-3 text-sm">
                  <span>
                    {t('handover.missedTotal')}: <strong>{handover.missedDoses.total}</strong>
                  </span>
                  <span>
                    {t('handover.missedForgot')}: <strong>{handover.missedDoses.forgot}</strong>
                  </span>
                  <span className={handover.missedDoses.stockout > 0 ? 'font-semibold text-risk-moderate' : ''}>
                    {t('handover.missedStockout')}: <strong>{handover.missedDoses.stockout}</strong>
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* 90-Day Event Timeline */}
          <section className="rounded-md border border-slate-200 print-avoid-break">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <h3 className="text-base font-semibold text-slate-900">
                {t('handover.timelineSection')}
              </h3>
            </div>
            {handover.timeline90Days.length === 0 ? (
              <p className="p-4 text-sm text-slate-600">{t('handover.noEvents')}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('common.date')}</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>{t('common.notes')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {handover.timeline90Days.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="whitespace-nowrap text-sm text-slate-600">
                        {formatDate(ev.eventDate, i18n.language)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline">
                          {t(`handover.eventTypes.${ev.type}`, { defaultValue: ev.type })}
                        </Badge>
                        {typeof ev.severity === 'number' && (
                          <span className="ml-2 text-xs text-slate-600">
                            {t('handover.severity', { value: ev.severity })}
                          </span>
                        )}
                        {ev.missedDoseReason && (
                          <span className="ml-2 text-xs font-medium text-slate-700">
                            ({ev.missedDoseReason === 'stockout'
                              ? t('handover.missedStockout')
                              : t('handover.missedForgot')})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">
                        {ev.notes || '—'}
                        {ev.syncedFromOffline && (
                          <span className="ml-2 text-xs text-slate-500">
                            [{t('handover.offlineSync')}]
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {/* Pending Tasks & Referral History */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 print-compact-grid print-avoid-break">
            <section className="rounded-md border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <h3 className="text-base font-semibold text-slate-900">
                  {t('handover.tasksSection')}
                </h3>
              </div>
              {handover.pendingTasks.length === 0 ? (
                <p className="p-4 text-sm text-slate-600">{t('handover.noTasks')}</p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {handover.pendingTasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">
                          {t(`handover.taskTypes.${task.type}`, { defaultValue: task.type })}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(task.dueDate, i18n.language)} · {task.assignedTo}
                        </p>
                      </div>
                      <Badge variant={task.status === 'ESCALATED' ? 'high' : 'outline'}>
                        {t(`handover.taskStatuses.${task.status}`, { defaultValue: task.status })}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-md border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <h3 className="text-base font-semibold text-slate-900">
                  {t('handover.referralsSection')}
                </h3>
              </div>
              {handover.referralHistory.length === 0 ? (
                <p className="p-4 text-sm text-slate-600">{t('handover.noReferrals')}</p>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {handover.referralHistory.map((ref) => (
                    <li key={ref.id} className="px-4 py-2.5 text-sm space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={ref.escalated ? 'redFlag' : 'outline'}>
                          {t(`referrals.steps.${ref.status}`)}
                          {ref.escalated ? ` · ${t('referrals.escalatedBadge')}` : ''}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          {formatDate(ref.referredAt, i18n.language)}
                        </span>
                      </div>
                      <p className="text-slate-700">{ref.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Household Screening Status */}
          <section className="rounded-md border border-slate-200 p-4 space-y-2.5 print-avoid-break">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
              {t('handover.householdSection')}
            </h3>
            <div className="flex flex-wrap gap-4 text-sm">
              <span>
                {t('handover.totalMembers')}: <strong>{handover.household.totalMembers}</strong>
              </span>
              <span>
                {t('handover.screened')}: <strong>{handover.household.screenedCount}</strong>
              </span>
              <span>
                {t('handover.unscreened')}: <strong>{handover.household.unscreenedCount}</strong>
              </span>
            </div>
            {handover.household.unscreenedMembers.length > 0 ? (
              <p className="text-sm text-slate-700">
                <span className="font-medium">{t('handover.unscreenedMembersLabel')}:</span>{' '}
                {handover.household.unscreenedMembers.join(', ')}
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-sm text-risk-low font-medium">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {t('handover.allMembersScreened')}
              </p>
            )}
          </section>

          {/* Safety notes */}
          <div className="space-y-2 pt-2 print-avoid-break">
            <RuleBanner />
            <p className="text-xs text-slate-600 text-center">
              {t('handover.safetyNote')} {t('app.footerDisclaimer')}
            </p>
          </div>
        </article>
      ) : null}
    </div>
  );
}
