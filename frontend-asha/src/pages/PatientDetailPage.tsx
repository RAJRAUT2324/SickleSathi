import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Phone, PlusCircle, ShieldAlert, Lock, Unlock, Info } from 'lucide-react';
import { api } from '../lib/api';
import { PatientDetail, PatientEvent } from '../types';
import { RiskBadge } from '../components/RiskBadge';

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();

  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [events, setEvents] = useState<PatientEvent[]>([]);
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

  if (loading) return <div className="clinical-card p-8 text-center text-gray-600">{t('loading')}</div>;
  if (error || !patient) {
    return (
      <div className="space-y-4">
        <Link to="/" className="btn-secondary text-sm">
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-red-800">{error || 'Patient not found'}</div>
      </div>
    );
  }

  const risk = patient.latestRisk;
  const ml = risk?.mlSecondOpinion;

  return (
    <div className="space-y-6">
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
          <button type="button" onClick={handleQuickReferral} className="btn-secondary text-sm px-3.5 py-2">
            {t('quickReferral')}
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {actionMsg}
        </div>
      )}

      {/* Red Flag Banner */}
      {risk?.level === 'RED_FLAG' && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-6 w-6 text-red-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-semibold text-red-900">{t('referImmediately')}</h2>
                <ul className="mt-1 list-disc list-inside text-sm text-red-800">
                  {risk.redFlagReasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="flex gap-2">
              <a href="tel:108" className="btn-danger">
                <Phone className="h-4 w-4" />
                {t('call108')}
              </a>
              <a href={`tel:${patient.phcPhone || '108'}`} className="btn-secondary border-red-700 text-red-800">
                <Phone className="h-4 w-4" />
                {t('callPhc')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Profile Header */}
      <div className="clinical-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">{patient.name}</h1>
              {risk && <RiskBadge level={risk.level} />}
            </div>
            <p className="mt-1 text-sm text-gray-600">
              {patient.syntheticId} · {patient.provisionalId} · {patient.age} {t('ageYears')} · {patient.sex} · {patient.village}, {patient.district}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="rounded-md border border-gray-200 p-3">
            <div className="text-gray-500">{t('genotypeLabel')}</div>
            {patient.geneticConsentGranted ? (
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-gray-900">
                <Unlock className="h-4 w-4 text-green-700" />
                {patient.genotype}
              </div>
            ) : (
              <div className="mt-1 space-y-1.5">
                <div className="flex items-center gap-1.5 text-gray-600">
                  <Lock className="h-4 w-4" />
                  {t('genotypeMasked')}
                </div>
                <button
                  type="button"
                  onClick={handleGrantGeneticConsent}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {t('grantGeneticConsent')}
                </button>
              </div>
            )}
          </div>
          <div className="rounded-md border border-gray-200 p-3">
            <div className="text-gray-500">{t('lastVisit')}</div>
            <div className="mt-1 font-semibold text-gray-900">{patient.lastVisitDate || '—'}</div>
          </div>
          <div className="rounded-md border border-gray-200 p-3">
            <div className="text-gray-500">{t('lastCbc')}</div>
            <div className="mt-1 font-semibold text-gray-900">{patient.lastCbcDate || '—'}</div>
          </div>
          <div className="rounded-md border border-gray-200 p-3">
            <div className="text-gray-500">{t('priorCrises')}</div>
            <div className="mt-1 font-semibold text-gray-900">{patient.priorCrises12m}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Why this risk? Panel */}
        <section className="clinical-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">{t('whyThisRisk')}</h2>
            {risk && risk.level !== 'RED_FLAG' && (
              <span className="rounded border border-gray-200 bg-gray-50 px-2.5 py-1 text-sm font-semibold text-gray-800">
                {t('score')}: {risk.score}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500">{t('weightsDisclaimer')}</p>

          {risk?.level === 'RED_FLAG' ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">
              <p className="font-semibold">{t('referImmediately')}</p>
              <p className="mt-1">{risk.redFlagReasons.join('; ')}</p>
            </div>
          ) : risk && risk.firedRules.length > 0 ? (
            <ul className="divide-y divide-gray-200 border border-gray-200 rounded-md">
              {risk.firedRules.map((rule) => (
                <li key={rule.ruleId} className="flex items-center justify-between px-3 py-2.5 text-sm">
                  <div>
                    <div className="font-medium text-gray-900">{rule.label}</div>
                    <div className="text-gray-500">{rule.detail}</div>
                  </div>
                  <span className="font-semibold text-gray-800">+{rule.points}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-600">{risk?.summaryReason || 'No active risk signals.'}</p>
          )}
        </section>

        {/* Experimental ML Second Opinion Card */}
        <section className="clinical-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Info className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-lg font-semibold text-gray-900">{t('mlSecondOpinion')}</h2>
          </div>

          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
            {t('mlDisclaimer')}
          </div>

          {ml ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-md border border-gray-200 p-3">
                <span className="text-gray-700">{t('mlProbability')}</span>
                <span className="text-lg font-semibold text-gray-900">{Math.round(ml.probability * 100)}%</span>
              </div>
              {ml.topFeatures && ml.topFeatures.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                    Top Contributing Features
                  </div>
                  <ul className="space-y-1.5">
                    {ml.topFeatures.map((f) => (
                      <li key={f.feature} className="flex items-center justify-between rounded border border-gray-100 bg-gray-50 px-2.5 py-1.5">
                        <span className="font-mono text-xs text-gray-800">{f.feature}</span>
                        <span className="text-xs text-gray-600">{(f.importance * 100).toFixed(1)}% ({f.direction})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-600">{t('mlUnavailable')}</p>
          )}
        </section>
      </div>

      {/* Dated Timeline */}
      <section className="clinical-card p-5">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('timeline')}</h2>
        {events.length === 0 ? (
          <p className="text-sm text-gray-600">{t('noEvents')}</p>
        ) : (
          <ol className="space-y-3">
            {events.map((ev) => (
              <li key={ev.id} className="rounded-md border border-gray-200 p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">{t(`type_${ev.type}`, ev.type)}</span>
                    {ev.severity !== null && ev.severity !== undefined && (
                      <span className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-700">
                        {t('severity')}: {ev.severity}/10
                      </span>
                    )}
                    {ev.syncedFromOffline && (
                      <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs text-blue-800">
                        Offline synced
                      </span>
                    )}
                  </div>
                  <span className="text-gray-500">{ev.eventDate}</span>
                </div>
                {ev.missedDoseReason && (
                  <p className="mt-1 text-gray-700">
                    {t('missedDoseReason')}: {ev.missedDoseReason}
                  </p>
                )}
                {ev.notes && <p className="mt-1 text-gray-700">{ev.notes}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
