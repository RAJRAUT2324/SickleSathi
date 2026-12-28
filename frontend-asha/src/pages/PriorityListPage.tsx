import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Phone, ShieldAlert, AlertTriangle, ChevronRight, Users, Baby } from 'lucide-react';
import { api } from '../lib/api';
import { offlineDb } from '../lib/db';
import { PriorityListItem } from '../types';
import { RiskBadge } from '../components/RiskBadge';

const VILLAGES = ['ALL', 'Wardha', 'Nagpur (rural)', 'Gadchiroli', 'Chandrapur'];
const RISK_LEVELS = ['ALL', 'RED_FLAG', 'HIGH', 'MODERATE', 'LOW'];

export function PriorityListPage() {
  const { t } = useTranslation();
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [village, setVillage] = useState('ALL');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPriorityList(village, riskLevel);
      setPatients(data);
    } catch (err) {
      // Fallback to IndexedDB cache when offline
      const cached = await offlineDb.cachedPriorityList.toArray();
      if (cached.length > 0) {
        const filtered = cached.filter((p) => {
          const matchVillage = village === 'ALL' || p.village.toLowerCase() === village.toLowerCase();
          const matchRisk = riskLevel === 'ALL' || p.level === riskLevel;
          return matchVillage && matchRisk;
        });
        setPatients(filtered);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load priority list');
      }
    } finally {
      setLoading(false);
    }
  }, [village, riskLevel]);

  useEffect(() => {
    loadList();
    const onSynced = () => loadList();
    window.addEventListener('sicklesathi:synced', onSynced);
    return () => window.removeEventListener('sicklesathi:synced', onSynced);
  }, [loadList]);

  const redFlagPatients = patients.filter((p) => p.level === 'RED_FLAG');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('navPriority')}</h1>
          <p className="mt-1 text-sm text-gray-600">{t('weightsDisclaimer')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="village-filter" className="block text-xs font-medium text-gray-600 mb-1">
              {t('villageFilter')}
            </label>
            <select
              id="village-filter"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              {VILLAGES.map((v) => (
                <option key={v} value={v}>
                  {v === 'ALL' ? t('allVillages') : v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="risk-filter" className="block text-xs font-medium text-gray-600 mb-1">
              {t('riskFilter')}
            </label>
            <select
              id="risk-filter"
              value={riskLevel}
              onChange={(e) => setRiskLevel(e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              {RISK_LEVELS.map((r) => (
                <option key={r} value={r}>
                  {r === 'ALL'
                    ? t('allRisks')
                    : r === 'RED_FLAG'
                    ? t('riskRedFlag')
                    : r === 'HIGH'
                    ? t('riskHigh')
                    : r === 'MODERATE'
                    ? t('riskModerate')
                    : t('riskLow')}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Prominent Red Flag Banner */}
      {redFlagPatients.length > 0 && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-6 w-6 text-red-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-semibold text-red-900">
                  {t('referImmediately')} ({redFlagPatients.length})
                </h2>
                <p className="text-sm text-red-800">
                  {redFlagPatients.map((p) => p.name).join(', ')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="tel:108" className="btn-danger">
                <Phone className="h-4 w-4" />
                {t('call108')}
              </a>
              <a
                href={`tel:${redFlagPatients[0].phcPhone || '108'}`}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-red-700 bg-white px-4 py-2.5 text-base font-medium text-red-800 hover:bg-red-100"
              >
                <Phone className="h-4 w-4" />
                {t('callPhc')}
              </a>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('loading')}</div>
      ) : patients.length === 0 ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('noPatients')}</div>
      ) : (
        <div className="space-y-3">
          {patients.map((p) => (
            <div
              key={p.patientId}
              className={`clinical-card p-4 sm:p-5 ${
                p.level === 'RED_FLAG' ? 'border-red-300' : 'border-gray-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <RiskBadge level={p.level} />
                    <Link
                      to={`/patients/${p.patientId}`}
                      className="text-lg font-semibold text-gray-900 hover:text-primary"
                    >
                      {p.name}
                    </Link>
                    <span className="text-sm text-gray-500">
                      {p.syntheticId} · {p.age} {t('ageYears')} · {p.sex} · {p.village}
                    </span>
                  </div>

                  <p className="text-base text-gray-800">
                    {p.level === 'RED_FLAG' ? (
                      <span className="font-semibold text-red-800">{t('referImmediately')}: </span>
                    ) : null}
                    {p.reason}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    {p.level !== 'RED_FLAG' && (
                      <span className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-gray-700">
                        {t('score')}: {p.score}
                      </span>
                    )}
                    {p.isPregnant && (
                      <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-800">
                        <Baby className="h-3.5 w-3.5" />
                        {t('pregnant')} {p.trimester ? `(${t('trimester')} ${p.trimester})` : ''}
                      </span>
                    )}
                    {p.onHydroxyurea && (
                      <span className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-gray-700">
                        {t('onHu')}
                      </span>
                    )}
                    {p.hasUnscreenedSiblings && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">
                        <Users className="h-3.5 w-3.5" />
                        {t('unscreenedSiblings')}
                      </span>
                    )}
                    {p.activeReferralEscalated && (
                      <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-red-800">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {t('escalated')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {p.level === 'RED_FLAG' && (
                    <>
                      <a href="tel:108" className="btn-danger text-sm px-3 py-2">
                        <Phone className="h-4 w-4" />
                        {t('call108')}
                      </a>
                      <a
                        href={`tel:${p.phcPhone || '108'}`}
                        className="btn-secondary text-sm px-3 py-2"
                      >
                        <Phone className="h-4 w-4" />
                        {t('callPhc')}
                      </a>
                    </>
                  )}
                  <Link
                    to={`/patients/${p.patientId}`}
                    className="btn-secondary text-sm px-3 py-2"
                  >
                    {t('patientProfile')}
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
