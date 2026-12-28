import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Download, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { downloadCsv, formatDate } from '@/lib/utils';
import { getMockFilterOptions } from '@/mocks/mockEngine';
import { LocationFilters } from '@/components/LocationFilters';
import { RiskBadge } from '@/components/RiskBadge';
import { EmptyState, ErrorState, LoadingTableSkeleton } from '@/components/StateViews';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { FilterParams } from '@/types/contract';

export function AnalyticsPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState<FilterParams>({});

  const overviewQuery = useQuery({
    queryKey: ['doctor-overview', {}],
    queryFn: () => api.getOverview({}),
  });

  const analyticsQuery = useQuery({
    queryKey: ['doctor-analytics', filters],
    queryFn: () => api.getAnalytics(filters),
  });

  const filterOptions = overviewQuery.data?.filterOptions ?? getMockFilterOptions();
  const data = analyticsQuery.data;

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'Village',
      'PHC',
      'District',
      'Low',
      'Moderate',
      'High',
      'Red Flag',
    ];
    const rows = data.riskByVillage.map((v) => [
      v.village,
      v.phc,
      v.district,
      v.LOW,
      v.MODERATE,
      v.HIGH,
      v.RED_FLAG,
    ]);
    downloadCsv('sicklesathi-risk-by-village.csv', headers, rows);
  };

  const stockoutStat = data?.missedDoseReasons.find((m) => m.reason === 'stockout');
  const forgotStat = data?.missedDoseReasons.find((m) => m.reason === 'forgot');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('analytics.title')}</h1>
          <p className="mt-1 text-base text-slate-600">{t('analytics.subtitle')}</p>
        </div>
        <Button onClick={handleExportCsv} disabled={!data || data.riskByVillage.length === 0}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('analytics.exportCsv')}
        </Button>
      </div>

      <LocationFilters filters={filters} options={filterOptions} onChange={setFilters} />

      {analyticsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <LoadingTableSkeleton rows={5} />
          <LoadingTableSkeleton rows={5} />
          <LoadingTableSkeleton rows={4} />
          <LoadingTableSkeleton rows={4} />
        </div>
      ) : analyticsQuery.isError ? (
        <ErrorState
          message={(analyticsQuery.error as { message?: string })?.message}
          onRetry={() => void analyticsQuery.refetch()}
        />
      ) : data ? (
        <div className="space-y-6">
          {/* Top row: Risk by Village + Overdue Follow-ups 12 Weeks */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.riskByVillageTitle')}</CardTitle>
                <CardDescription>{t('analytics.riskByVillageSubtitle')}</CardDescription>
              </CardHeader>
              <CardContent>
                {data.riskByVillage.length === 0 ? (
                  <EmptyState />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.riskByVillage}
                        margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="village" tick={{ fill: '#334155', fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fill: '#334155', fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="LOW" stackId="a" name={t('risk.LOW')} fill="#166534" />
                        <Bar dataKey="MODERATE" stackId="a" name={t('risk.MODERATE')} fill="#D97706" />
                        <Bar dataKey="HIGH" stackId="a" name={t('risk.HIGH')} fill="#B91C1C" />
                        <Bar dataKey="RED_FLAG" stackId="a" name={t('risk.RED_FLAG')} fill="#7F1D1D" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.overdueTrendTitle')}</CardTitle>
                <CardDescription>{t('analytics.overdueTrendSubtitle')}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data.overdueByWeek}
                      margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fill: '#334155', fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: '#334155', fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="overdueCount"
                        name={t('analytics.overdueTasksLabel')}
                        stroke="#C8102E"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="escalatedCount"
                        name={t('analytics.escalatedTasksLabel')}
                        stroke="#B91C1C"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Middle row: Referral Completion Rate + Missed Dose Reasons */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.referralCompletionTitle')}</CardTitle>
                <CardDescription>{t('analytics.referralCompletionSubtitle')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-4xl font-bold text-primary">
                    {data.referralStats.completionRate}%
                  </span>
                  <span className="text-sm text-slate-600">
                    {t('analytics.completedLabel')}: {data.referralStats.DISCHARGED} /{' '}
                    {data.referralStats.total}
                  </span>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuenow={data.referralStats.completionRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${data.referralStats.completionRate}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-600">{t('referrals.steps.REFERRED')}</p>
                    <p className="text-xl font-bold text-slate-900">{data.referralStats.REFERRED}</p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-600">{t('referrals.steps.REACHED')}</p>
                    <p className="text-xl font-bold text-slate-900">{data.referralStats.REACHED}</p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-600">{t('referrals.steps.ADMITTED')}</p>
                    <p className="text-xl font-bold text-slate-900">{data.referralStats.ADMITTED}</p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-600">{t('referrals.steps.DISCHARGED')}</p>
                    <p className="text-xl font-bold text-slate-900">{data.referralStats.DISCHARGED}</p>
                  </div>
                </div>
                <p className="text-sm text-slate-600">
                  {t('analytics.escalatedLabel')}:{' '}
                  <strong className="text-risk-high">{data.referralStats.escalated}</strong>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.missedDoseTitle')}</CardTitle>
                <CardDescription>{t('analytics.missedDoseSubtitle')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={[
                        {
                          label: t('analytics.forgot'),
                          count: forgotStat?.count ?? 0,
                          percentage: forgotStat?.percentage ?? 0,
                        },
                        {
                          label: t('analytics.stockout'),
                          count: stockoutStat?.count ?? 0,
                          percentage: stockoutStat?.percentage ?? 0,
                        },
                      ]}
                      margin={{ top: 4, right: 24, left: 24, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: '#334155', fontSize: 12 }} />
                      <YAxis type="category" dataKey="label" width={140} tick={{ fill: '#334155', fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name={t('common.count')} fill="#C8102E" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {stockoutStat && stockoutStat.count > 0 && (
                  <div className="flex items-start gap-2.5 rounded-md border border-risk-moderate-border bg-risk-moderate-bg px-4 py-3 text-sm text-risk-moderate">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium">
                      {t('analytics.stockoutAlert', {
                        count: stockoutStat.count,
                        pct: stockoutStat.percentage,
                      })}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Pregnant Patients with SCD List */}
          <Card>
            <CardHeader>
              <CardTitle>{t('analytics.pregnantListTitle')}</CardTitle>
              <CardDescription>{t('analytics.pregnantListSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {data.pregnantPatients.length === 0 ? (
                <div className="p-5">
                  <EmptyState description={t('analytics.noPregnant')} />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('overview.patient')}</TableHead>
                      <TableHead>{t('overview.location')}</TableHead>
                      <TableHead>{t('handover.pregnancyStatus')}</TableHead>
                      <TableHead>{t('overview.genotype')}</TableHead>
                      <TableHead>{t('risk.level')}</TableHead>
                      <TableHead>{t('overview.lastVisit')}</TableHead>
                      <TableHead className="text-right">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.pregnantPatients.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-sm text-slate-500">
                            {p.syntheticId} · {t('common.years', { count: p.age })}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>{p.village}</div>
                          <div className="text-sm text-slate-500">{p.phc}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="primary">
                            {p.trimester
                              ? t('common.trimester', { num: p.trimester })
                              : t('common.pregnant')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {p.geneticConsentGranted && p.genotype ? (
                            <Badge variant="outline">{p.genotype}</Badge>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('common.consentRequired')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <RiskBadge level={p.riskLevel} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-slate-600">
                          {formatDate(p.lastVisitDate, i18n.language)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link to={`/handover?patientId=${encodeURIComponent(p.id)}`}>
                              {t('common.viewHandover')}
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
