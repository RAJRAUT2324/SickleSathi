import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ClipboardList,
  Lock,
  OctagonAlert,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { LocationFilters } from '@/components/LocationFilters';
import { RiskBadge } from '@/components/RiskBadge';
import { RuleBanner } from '@/components/RuleBanner';
import { EmptyState, ErrorState, LoadingCardsSkeleton, LoadingTableSkeleton } from '@/components/StateViews';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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

export function OverviewPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState<FilterParams>({});

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['doctor-overview', filters],
    queryFn: () => api.getOverview(filters),
  });

  const translateRuleReason = (key: string) => {
    const translated = t(`ruleLabels.${key}`, { defaultValue: '' });
    if (translated) return translated;
    const rf = t(`redFlagLabels.${key}`, { defaultValue: '' });
    return rf || key;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('overview.title')}</h1>
          <p className="mt-1 text-base text-slate-600">{t('overview.subtitle')}</p>
        </div>
        {data && (
          <Badge variant="outline" className="w-fit">
            {t('overview.rulesVersionNote', { version: data.rulesVersion })}
          </Badge>
        )}
      </div>

      <RuleBanner />

      {data && (
        <LocationFilters
          filters={filters}
          options={data.filterOptions}
          onChange={setFilters}
        />
      )}

      {isLoading ? (
        <div className="space-y-6">
          <LoadingCardsSkeleton count={5} />
          <LoadingTableSkeleton rows={6} />
        </div>
      ) : isError ? (
        <ErrorState
          message={(error as { message?: string })?.message}
          onRetry={() => void refetch()}
        />
      ) : data ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="text-sm font-medium">{t('overview.totalPatients')}</span>
                  <Users className="h-5 w-5 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.summary.totalPatients}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t('overview.activePatientsNote')}</p>
              </CardContent>
            </Card>

            <Card className="border-risk-high-border">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-risk-high">
                  <span className="text-sm font-medium">{t('overview.highRiskCases')}</span>
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-risk-high">
                  {data.summary.highRiskCount}
                </p>
                <p className="mt-1 text-xs text-slate-600">{t('overview.needsAttentionNote')}</p>
              </CardContent>
            </Card>

            <Card className="border-risk-redflag-border bg-risk-redflag-bg">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-risk-redflag">
                  <span className="text-sm font-semibold">{t('overview.redFlagCases')}</span>
                  <OctagonAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-risk-redflag">
                  {data.summary.redFlagCount}
                </p>
                <p className="mt-1 text-xs font-medium text-risk-redflag">
                  {t('overview.overrideNote')}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="text-sm font-medium">{t('overview.overdueFollowUps')}</span>
                  <Clock className="h-5 w-5 text-slate-600" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.summary.overdueFollowUps}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t('overview.tasksNote')}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-slate-600">
                  <span className="text-sm font-medium">{t('overview.incompleteReferrals')}</span>
                  <ClipboardList className="h-5 w-5 text-slate-600" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {data.summary.incompleteReferrals}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t('overview.referralsNote')}</p>
              </CardContent>
            </Card>
          </div>

          {/* Highest-Risk Patients Table */}
          <Card>
            <CardHeader>
              <CardTitle>{t('overview.highestRiskTableTitle')}</CardTitle>
              <CardDescription>{t('overview.highestRiskTableSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {data.highestRiskPatients.length === 0 ? (
                <div className="p-5">
                  <EmptyState />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('overview.patient')}</TableHead>
                      <TableHead>{t('overview.location')}</TableHead>
                      <TableHead>{t('overview.genotype')}</TableHead>
                      <TableHead>{t('risk.level')}</TableHead>
                      <TableHead>{t('common.score')}</TableHead>
                      <TableHead>{t('overview.riskReasons')}</TableHead>
                      <TableHead>{t('overview.lastVisit')}</TableHead>
                      <TableHead className="text-right">{t('common.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.highestRiskPatients.map((patient) => (
                      <TableRow key={patient.id}>
                        <TableCell>
                          <div className="font-semibold text-slate-900">{patient.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
                            <span>{patient.syntheticId}</span>
                            <span>·</span>
                            <span>{t('common.years', { count: patient.age })}</span>
                            {patient.isPregnant && (
                              <Badge variant="primary" className="text-xs px-2 py-0">
                                {t('common.pregnant')}
                                {patient.trimester ? ` (T${patient.trimester})` : ''}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-slate-900">{patient.village}</div>
                          <div className="text-sm text-slate-500">{patient.phc}</div>
                        </TableCell>
                        <TableCell>
                          {patient.geneticConsentGranted && patient.genotype ? (
                            <Badge variant="outline">{patient.genotype}</Badge>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('common.consentRequired')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <RiskBadge
                            level={patient.riskLevel}
                            showReferOverride={patient.riskLevel === 'RED_FLAG'}
                          />
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900">
                          {patient.redFlagTriggered ? '—' : patient.score}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {patient.firedRules.length === 0 ? (
                              <span className="text-sm text-slate-500">{t('common.none')}</span>
                            ) : (
                              patient.firedRules.map((ruleKey) => (
                                <span
                                  key={ruleKey}
                                  className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                                >
                                  {translateRuleReason(ruleKey)}
                                </span>
                              ))
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-slate-600">
                          {formatDate(patient.lastVisitDate, i18n.language)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild variant="outline" size="sm">
                            <Link to={`/handover?patientId=${encodeURIComponent(patient.id)}`}>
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
        </>
      ) : null}
    </div>
  );
}
