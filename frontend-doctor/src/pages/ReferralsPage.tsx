import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Check, FileText, PhoneCall } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import { getMockFilterOptions } from '@/mocks/mockEngine';
import { LocationFilters } from '@/components/LocationFilters';
import { RiskBadge } from '@/components/RiskBadge';
import { EmptyState, ErrorState, LoadingTableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label, Select } from '@/components/ui/form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { FilterParams, ReferralStatus } from '@/types/contract';

const STEPS: ReferralStatus[] = ['REFERRED', 'REACHED', 'ADMITTED', 'DISCHARGED'];

function ReferralStepper({ status }: { status: ReferralStatus }) {
  const { t } = useTranslation();
  const activeIndex = STEPS.indexOf(status);

  return (
    <ol className="flex items-center gap-1" aria-label={t('common.status')}>
      {STEPS.map((step, idx) => {
        const isDone = idx <= activeIndex;
        const isCurrent = idx === activeIndex;
        return (
          <li key={step} className="flex items-center gap-1">
            <div className="flex items-center gap-1">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-xs font-semibold ${
                  isDone
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-300 bg-white text-slate-400'
                }`}
              >
                {idx < activeIndex ? <Check className="h-3 w-3" aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-xs whitespace-nowrap ${
                  isCurrent ? 'font-bold text-slate-900' : isDone ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                {t(`referrals.steps.${step}`)}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <span
                className={`h-0.5 w-3 ${idx < activeIndex ? 'bg-primary' : 'bg-slate-200'}`}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function ReferralsPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState<FilterParams>({});
  const [statusFilter, setStatusFilter] = useState<ReferralStatus | ''>('');
  const [escalatedOnly, setEscalatedOnly] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ['doctor-overview', {}],
    queryFn: () => api.getOverview({}),
  });

  const referralsQuery = useQuery({
    queryKey: ['doctor-referrals', filters, statusFilter, escalatedOnly],
    queryFn: () =>
      api.getReferrals({
        ...filters,
        status: statusFilter,
        escalated: escalatedOnly,
      }),
  });

  const filterOptions = overviewQuery.data?.filterOptions ?? getMockFilterOptions();
  const referrals = referralsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('referrals.title')}</h1>
        <p className="mt-1 text-base text-slate-600">{t('referrals.subtitle')}</p>
      </div>

      <div className="space-y-3">
        <LocationFilters filters={filters} options={filterOptions} onChange={setFilters} />

        <div className="flex flex-wrap items-end gap-4 rounded-lg border border-slate-200 bg-white p-4">
          <div className="min-w-[200px] space-y-1.5">
            <Label htmlFor="ref-status-filter">{t('common.status')}</Label>
            <Select
              id="ref-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReferralStatus | '')}
            >
              <option value="">{t('referrals.allStatuses')}</option>
              {STEPS.map((s) => (
                <option key={s} value={s}>
                  {t(`referrals.steps.${s}`)}
                </option>
              ))}
            </Select>
          </div>

          <label className="flex h-10 cursor-pointer items-center gap-2.5 rounded-md border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-800 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={escalatedOnly}
              onChange={(e) => setEscalatedOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
            />
            {t('referrals.escalatedOnly')}
          </label>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-lg">
            {t('referrals.summaryCount', { count: referrals.length })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {referralsQuery.isLoading ? (
            <div className="p-5">
              <LoadingTableSkeleton rows={6} />
            </div>
          ) : referralsQuery.isError ? (
            <div className="p-5">
              <ErrorState
                message={(referralsQuery.error as { message?: string })?.message}
                onRetry={() => void referralsQuery.refetch()}
              />
            </div>
          ) : referrals.length === 0 ? (
            <div className="p-5">
              <EmptyState />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('overview.patient')}</TableHead>
                  <TableHead>{t('common.reason')}</TableHead>
                  <TableHead>{t('common.status')}</TableHead>
                  <TableHead>{t('referrals.referredAt')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {referrals.map((ref) => (
                  <TableRow
                    key={ref.id}
                    className={ref.escalated ? 'bg-risk-high-bg/50 hover:bg-risk-high-bg/80' : undefined}
                  >
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {ref.patientName || ref.patientId}
                        </span>
                        {ref.escalated && (
                          <Badge variant="redFlag">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            {t('referrals.escalatedBadge')}
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                        <span>{ref.syntheticId}</span>
                        <span>·</span>
                        <span>
                          {ref.village}, {ref.phc}
                        </span>
                      </div>
                      {ref.riskLevel && (
                        <div className="mt-1.5">
                          <RiskBadge level={ref.riskLevel} />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs text-sm text-slate-800">{ref.reason}</TableCell>
                    <TableCell>
                      <ReferralStepper status={ref.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-slate-600">
                      <div>{formatDateTime(ref.referredAt, i18n.language)}</div>
                      {ref.reachedAt && (
                        <div className="text-xs text-slate-500">
                          {t('referrals.reachedAt')}: {formatDateTime(ref.reachedAt, i18n.language)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {ref.phcPhone && (
                          <Button asChild variant="default" size="sm">
                            <a
                              href={`tel:${ref.phcPhone}`}
                              aria-label={t('referrals.phcPhoneLabel', {
                                phc: ref.phc,
                                phone: ref.phcPhone,
                              })}
                            >
                              <PhoneCall className="h-4 w-4" aria-hidden="true" />
                              {t('referrals.contactPhc')}
                            </a>
                          </Button>
                        )}
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/handover?patientId=${encodeURIComponent(ref.patientId)}`}>
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            {t('common.viewHandover')}
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
