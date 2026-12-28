import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Phone, ChevronRight, PlusCircle, ShieldAlert, AlertTriangle, Users, Baby } from 'lucide-react';
import { api, getStoredAuth } from '../lib/api';
import { offlineDb } from '../lib/db';
import { PriorityListItem } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { AlertBox, Card, EmptyState, Select, Skeleton } from '../components/ui';

const VILLAGES = ['ALL', 'Wardha', 'Nagpur (rural)', 'Gadchiroli', 'Chandrapur'];
const RISK_LEVELS = ['ALL', 'RED_FLAG', 'HIGH', 'MODERATE', 'LOW'];

export function PriorityListPage() {
  const { t } = useTranslation();
  const auth = getStoredAuth();
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [village, setVillage] = useState('ALL');
  const [riskLevel, setRiskLevel] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPatients(await api.getPriorityList(village, riskLevel));
    } catch (err) {
      const cached = await offlineDb.cachedPriorityList.toArray();
      if (cached.length > 0) {
        setPatients(
          cached.filter((p) => {
            const mv = village === 'ALL' || p.village.toLowerCase() === village.toLowerCase();
            const mr = riskLevel === 'ALL' || p.level === riskLevel;
            return mv && mr;
          })
        );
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

  const referNowCount = patients.filter((p) => p.level === 'RED_FLAG').length;
  const highRiskCount = patients.filter((p) => p.level === 'HIGH').length;
  const dueTodayCount = patients.reduce((acc, p) => acc + (p.openTaskCount > 0 ? 1 : 0), 0);

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
            {auth ? `${t('greeting', 'Hello')}, ${auth.name.split(' ')[0]}` : t('tabToday', 'Today')}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {auth ? `${auth.village} · ` : ''}{t('weightsDisclaimer')}
          </p>
        </div>
        <Link to="/events/new" className="btn-primary">
          <PlusCircle className="h-5 w-5" />
          {t('navAddEvent')}
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4 border-l-4 border-l-risk-redflag">
          <div className="text-xs sm:text-sm font-medium text-ink-secondary">{t('referNow', 'Refer now')}</div>
          <div className="mt-1 font-heading text-2xl sm:text-[28px] font-bold text-risk-redflag">{referNowCount}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-risk-high">
          <div className="text-xs sm:text-sm font-medium text-ink-secondary">{t('riskHigh')}</div>
          <div className="mt-1 font-heading text-2xl sm:text-[28px] font-bold text-risk-high">{highRiskCount}</div>
        </Card>
        <Card className="p-4 border-l-4 border-l-brand">
          <div className="text-xs sm:text-sm font-medium text-ink-secondary">{t('dueToday', 'Due today')}</div>
          <div className="mt-1 font-heading text-2xl sm:text-[28px] font-bold text-ink">{dueTodayCount}</div>
        </Card>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="village-filter" className="block text-xs font-semibold text-ink-secondary mb-1">
            {t('villageFilter')}
          </label>
          <Select id="village-filter" value={village} onChange={(e) => setVillage(e.target.value)}>
            {VILLAGES.map((v) => (
              <option key={v} value={v}>
                {v === 'ALL' ? t('allVillages') : v}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="risk-filter" className="block text-xs font-semibold text-ink-secondary mb-1">
            {t('riskFilter')}
          </label>
          <Select id="risk-filter" value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}>
            {RISK_LEVELS.map((r) => (
              <option key={r} value={r}>
                {r === 'ALL'
                  ? t('allRisks')
                  : r === 'RED_FLAG'
                  ? t('referImmediately')
                  : r === 'HIGH'
                  ? t('riskHigh')
                  : r === 'MODERATE'
                  ? t('riskModerate')
                  : t('riskLow')}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-64" />
            </Card>
          ))}
        </div>
      ) : patients.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title={t('noPatients')} />
      ) : (
        <div className="space-y-3">
          {patients.map((p) => (
            <Card
              key={p.patientId}
              className={`p-4 sm:p-5 space-y-3 ${
                p.level === 'RED_FLAG' ? 'border-2 border-risk-redflag' : 'border border-border'
              }`}
            >
              <Link to={`/patients/${p.patientId}`} className="flex items-start justify-between gap-3 group">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-lg font-bold text-ink group-hover:text-brand ss-transition">
                      {p.name}
                    </span>
                    <RiskBadge level={p.level} />
                  </div>
                  <p className="text-sm text-ink-secondary">
                    {p.age} {t('ageYears')} · {p.sex} · {p.village} · {p.syntheticId}
                  </p>
                  <p className="text-base text-ink">{p.reason}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium pt-0.5">
                    {p.level !== 'RED_FLAG' && (
                      <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-ink-secondary">
                        {t('score')}: {p.score}
                      </span>
                    )}
                    {p.isPregnant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-0.5 text-brand">
                        <Baby className="h-3.5 w-3.5" />
                        {t('pregnant')} {p.trimester ? `T${p.trimester}` : ''}
                      </span>
                    )}
                    {p.hasUnscreenedSiblings && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-risk-moderateBg px-2.5 py-0.5 text-risk-moderate">
                        <Users className="h-3.5 w-3.5" />
                        {t('unscreenedSiblings')}
                      </span>
                    )}
                    {p.activeReferralEscalated && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-risk-redflagBg px-2.5 py-0.5 text-risk-redflag">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {t('escalated')}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-ink-secondary group-hover:text-brand shrink-0 mt-1" />
              </Link>

              {/* Bordered Red-Flag Action Strip */}
              {p.level === 'RED_FLAG' && (
                <div className="rounded-control border border-red-200 bg-risk-redflagBg p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-risk-redflag">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>{t('referImmediately')}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href="tel:108" className="btn-danger text-sm px-3.5 py-2">
                      <Phone className="h-4 w-4" />
                      {t('call108')}
                    </a>
                    <a
                      href={`tel:${p.phcPhone || '108'}`}
                      className="btn-secondary border-risk-redflag text-risk-redflag text-sm px-3.5 py-2"
                    >
                      <Phone className="h-4 w-4" />
                      {t('callPhc')}
                    </a>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
