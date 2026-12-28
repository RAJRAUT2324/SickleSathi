import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Info, Lock, Phone, PlusCircle, ShieldAlert, Unlock } from 'lucide-react';
import { api } from '../lib/api';
import { PatientDetail, PatientEvent } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { AlertBox, Breadcrumbs, Button, Card, EmptyState, Skeleton } from '../components/ui';

type TabId = 'overview' | 'timeline' | 'tasks' | 'family';

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();

  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [events, setEvents] = useState<PatientEvent[]>([]);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, timeline] = await Promise.all([
        api.getPatientDetail(id),
        api.getPatientTimeline(id),
      ]);
      setPatient(detail);
      setEvents(timeline.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patient details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGrantGeneticConsent = async () => {
    if (!patient) return;
    try {
      await api.recordConsent(patient.id, 'GENETIC_RESULTS', true);
      setActionMsg('Consent recorded.');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record consent');
    }
  };

  const handleQuickReferral = async () => {
    if (!patient) return;
    const reason =
      patient.latestRisk?.level === 'RED_FLAG'
        ? patient.latestRisk.redFlagReasons.join('; ') || t('referImmediately')
        : 'Follow-up evaluation requested by ASHA worker';
    try {
      await api.createReferral(patient.id, reason);
      setActionMsg('Referral created.');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create referral');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Card className="p-6 space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </Card>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="space-y-4">
        <Link to="/" className="btn-secondary text-sm">
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        <AlertBox variant="danger">{error || 'Patient not found'}</AlertBox>
      </div>
    );
  }

  const risk = patient.latestRisk;
  const ml = risk?.mlSecondOpinion;
  const tabs: { id: TabId; label: string }[] = [
    { id: 'overview', label: t('tabOverview', 'Overview') },
    { id: 'timeline', label: t('timeline') },
    { id: 'tasks', label: t('tabTasks', 'Tasks') },
    { id: 'family', label: t('tabFamily', 'Family') },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs items={[{ label: t('tabPatients', 'Patients') }, { label: patient.name }]} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="btn-secondary text-sm px-3 py-2">
            <ArrowLeft className="h-4 w-4" />
            {t('back')}
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link to={`/events/new?patientId=${patient.id}`} className="btn-primary text-sm px-3.5 py-2">
              <PlusCircle className="h-4 w-4" />
              {t('navAddEvent')}
            </Link>
            <Button variant="secondary" size="sm" onClick={handleQuickReferral}>
              {t('quickReferral')}
            </Button>
          </div>
        </div>
      </div>

      {actionMsg && <AlertBox variant="success">{actionMsg}</AlertBox>}

      {risk?.level === 'RED_FLAG' && (
        <AlertBox variant="danger" className="border-2 border-risk-redflag">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-6 w-6 text-risk-redflag shrink-0 mt-0.5" />
              <div>
                <h2 className="font-heading text-lg font-bold text-risk-redflag">{t('referImmediately')}</h2>
                <p className="mt-1 text-sm text-red-900">{risk.redFlagReasons.join('; ')}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="tel:108" className="btn-danger text-sm">
                <Phone className="h-4 w-4" />
                {t('call108')}
              </a>
              <a href={`tel:${patient.phcPhone || '108'}`} className="btn-secondary border-risk-redflag text-risk-redflag text-sm">
                <Phone className="h-4 w-4" />
                {t('callPhc')}
              </a>
            </div>
          </div>
        </AlertBox>
      )}

      {/* Profile Header Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-[28px] font-bold text-ink">{patient.name}</h1>
          {risk && <RiskBadge level={risk.level} />}
        </div>
        <p className="mt-1 text-sm text-ink-secondary">
          {patient.syntheticId} · {patient.provisionalId} · {patient.age} {t('ageYears')} · {patient.sex} · {patient.village}, {patient.district}
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div className="rounded-control border border-border bg-surface p-3">
            <div className="text-ink-secondary">{t('genotypeLabel')}</div>
            {patient.geneticConsentGranted ? (
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-ink">
                <Unlock className="h-4 w-4 text-risk-low" />
                {patient.genotype}
              </div>
            ) : (
              <div className="mt-1 space-y-1">
                <div className="flex items-center gap-1.5 text-ink-secondary">
                  <Lock className="h-4 w-4" />
                  <span>{t('genotypeMasked')}</span>
                </div>
                <button type="button" onClick={handleGrantGeneticConsent} className="text-xs font-semibold text-brand hover:underline">
                  {t('grantGeneticConsent')}
                </button>
              </div>
            )}
          </div>
          <div className="rounded-control border border-border bg-surface p-3">
            <div className="text-ink-secondary">{t('lastVisit')}</div>
            <div className="mt-1 font-semibold text-ink">{patient.lastVisitDate || '—'}</div>
          </div>
          <div className="rounded-control border border-border bg-surface p-3">
            <div className="text-ink-secondary">{t('lastCbc')}</div>
            <div className="mt-1 font-semibold text-ink">{patient.lastCbcDate || '—'}</div>
          </div>
          <div className="rounded-control border border-border bg-surface p-3">
            <div className="text-ink-secondary">{t('priorCrises')}</div>
            <div className="mt-1 font-semibold text-ink">{patient.priorCrises12m}</div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="border-b border-border flex flex-wrap gap-1" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`ss-transition min-h-[44px] border-b-2 px-4 py-2 text-sm font-semibold leading-snug ${
              activeTab === tab.id
                ? 'border-brand text-brand'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="ss-heading-accent font-heading text-[18px] font-bold">{t('whyThisRisk')}</h2>
              {risk && risk.level !== 'RED_FLAG' && (
                <span className="rounded-full border border-border bg-surface px-3 py-1 text-sm font-semibold text-ink">
                  {t('score')}: {risk.score}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-secondary">{t('weightsDisclaimer')}</p>

            {risk?.level === 'RED_FLAG' ? (
              <AlertBox variant="danger">
                <p className="font-semibold">{t('referImmediately')}</p>
                <p className="mt-1">{risk.redFlagReasons.join('; ')}</p>
              </AlertBox>
            ) : risk && risk.firedRules.length > 0 ? (
              <ul className="divide-y divide-border rounded-control border border-border">
                {risk.firedRules.map((rule) => (
                  <li key={rule.ruleId} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
                    <div>
                      <div className="font-semibold text-ink">{rule.label}</div>
                      <div className="text-ink-secondary">{rule.detail}</div>
                    </div>
                    <span className="font-bold text-brand shrink-0">+{rule.points}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-secondary">{risk?.summaryReason || 'No active risk signals.'}</p>
            )}
          </Card>

          <Card className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5 text-brand shrink-0" />
              <h2 className="font-heading text-[18px] font-bold">{t('mlSecondOpinion')}</h2>
            </div>
            <AlertBox variant="warning">
              Experimental, trained on synthetic data, does not change the risk level.
            </AlertBox>
            {ml ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-control border border-border bg-surface p-3.5">
                  <span className="text-ink-secondary">{t('mlProbability')}</span>
                  <span className="font-heading text-xl font-bold text-ink">{Math.round(ml.probability * 100)}%</span>
                </div>
                {ml.topFeatures && ml.topFeatures.length > 0 && (
                  <ul className="space-y-1.5">
                    {ml.topFeatures.map((f) => (
                      <li key={f.feature} className="flex items-center justify-between rounded-control border border-border px-3 py-2">
                        <span className="font-mono text-xs text-ink">{f.feature}</span>
                        <span className="text-xs text-ink-secondary">{(f.importance * 100).toFixed(1)}% ({f.direction})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-secondary">{t('mlUnavailable')}</p>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'timeline' && (
        <Card className="p-5 sm:p-6">
          {events.length === 0 ? (
            <EmptyState icon={<Info className="h-6 w-6" />} title={t('noEvents')} />
          ) : (
            <ol className="space-y-3">
              {events.map((ev) => (
                <li key={ev.id} className="rounded-control border border-border bg-surface p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{t(`type_${ev.type}`, ev.type)}</span>
                      {ev.severity !== null && ev.severity !== undefined && (
                        <span className="rounded-full border border-border bg-white px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                          {t('severity')}: {ev.severity}/10
                        </span>
                      )}
                    </div>
                    <span className="text-ink-secondary">{ev.eventDate}</span>
                  </div>
                  {ev.notes && <p className="mt-1.5 text-ink">{ev.notes}</p>}
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {activeTab === 'tasks' && (
        <Card className="p-5 sm:p-6 space-y-3">
          {patient.tasks.length === 0 ? (
            <EmptyState icon={<Info className="h-6 w-6" />} title={t('noTasks')} />
          ) : (
            patient.tasks.map((task) => (
              <div key={task.id} className="rounded-control border border-border p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-ink">{task.title}</div>
                  <div className="text-sm text-ink-secondary">Due: {task.dueDate}</div>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink">
                  {t(`status_${task.status}`)}
                </span>
              </div>
            ))
          )}
        </Card>
      )}

      {activeTab === 'family' && (
        <Card className="p-5 sm:p-6 space-y-3">
          {!patient.household ? (
            <EmptyState icon={<Info className="h-6 w-6" />} title="No household linked yet." />
          ) : (
            <>
              <div className="font-heading text-lg font-bold text-ink">{patient.household.headName}</div>
              <ul className="divide-y divide-border rounded-control border border-border">
                {patient.household.members.map((m) => (
                  <li key={m.memberId} className="flex items-center justify-between px-4 py-3 text-sm">
                    <span>
                      <span className="font-semibold text-ink">{m.name}</span>{' '}
                      <span className="text-ink-secondary">({m.relation}, {m.age} {t('ageYears')})</span>
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      m.screeningStatus === 'SCREENED' ? 'bg-risk-lowBg text-risk-low' : 'bg-risk-moderateBg text-risk-moderate'
                    }`}>
                      {m.screeningStatus}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
