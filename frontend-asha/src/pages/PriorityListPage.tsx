import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Phone,
  ChevronRight,
  PlusCircle,
  ShieldAlert,
  AlertTriangle,
  Users,
  Baby,
  CheckCircle2,
  Calendar,
  CloudSun,
  Droplets,
  Thermometer,
  Wind,
} from 'lucide-react';
import { api, getStoredAuth } from '../lib/api';
import { enqueueOfflineEvent, offlineDb } from '../lib/db';
import { PriorityListItem, TodaySummary, WeatherContext } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { MissionListCard } from '../components/MissionListCard';
import { AlertBox, Card, EmptyState, Skeleton } from '../components/ui';

export function PriorityListPage() {
  const { t, i18n } = useTranslation();
  const auth = getStoredAuth();
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [summary, setSummary] = useState<TodaySummary | null>(null);
  const [weather, setWeather] = useState<WeatherContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visitedBusyId, setVisitedBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, sum, wx] = await Promise.all([
        api.getPriorityList(),
        api.getTodaySummary().catch(() => null),
        api.getWeather(auth?.district, auth?.village).catch(() => null),
      ]);
      setPatients(list);
      if (sum) setSummary(sum);
      if (wx) setWeather(wx);
    } catch (err) {
      const cached = await offlineDb.cachedPriorityList.toArray();
      if (cached.length > 0) {
        setPatients(cached);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load today plan');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onSynced = () => loadData();
    window.addEventListener('sicklesathi:synced', onSynced);
    return () => window.removeEventListener('sicklesathi:synced', onSynced);
  }, [loadData]);

  const handleMarkVisited = async (p: PriorityListItem) => {
    setVisitedBusyId(p.patientId);
    setToast(null);
    const todayIso = new Date().toISOString().slice(0, 10);
    const payload = {
      patientId: p.patientId,
      type: 'visit',
      eventDate: todayIso,
      syncedFromOffline: !navigator.onLine,
      clientEventId: `visit-${p.patientId}-${Date.now()}`,
      notes: 'Home visit marked completed from Today plan.',
    };

    try {
      if (!navigator.onLine) {
        await enqueueOfflineEvent(payload, [], p.name);
        window.dispatchEvent(new CustomEvent('sicklesathi:queue-updated'));
        setToast(t('savedLocally'));
      } else {
        await api.createEvent(payload);
        setToast(t('markedVisitedSuccess', 'Visit recorded.'));
        await loadData();
      }
    } catch {
      await enqueueOfflineEvent(payload, [], p.name);
      window.dispatchEvent(new CustomEvent('sicklesathi:queue-updated'));
      setToast(t('savedLocally'));
    } finally {
      setVisitedBusyId(null);
    }
  };

  // Order Today's plan: RED_FLAG first, then patients due today/open tasks, then HIGH, then rest
  const orderedPlan = [...patients].sort((a, b) => {
    const rank = (p: PriorityListItem) => {
      if (p.level === 'RED_FLAG') return 0;
      if (p.openTaskCount > 0 && p.level === 'HIGH') return 1;
      if (p.openTaskCount > 0) return 2;
      if (p.level === 'HIGH') return 3;
      if (p.level === 'MODERATE') return 4;
      return 5;
    };
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return b.score - a.score;
  });

  const referNowCount = summary?.referNow ?? patients.filter((p) => p.level === 'RED_FLAG').length;
  const highRiskCount = summary?.highRisk ?? patients.filter((p) => p.level === 'HIGH').length;
  const dueTodayCount = summary?.dueToday ?? patients.filter((p) => p.openTaskCount > 0).length;
  const visitsThisMonth = summary?.visitsDoneThisMonth ?? 0;

  const formattedDate = new Date().toLocaleDateString(
    i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
  );

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
            {auth ? `${t('greeting', 'Hello')}, ${auth.name.split(' ')[0]}` : t('tabToday', 'Today')}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <span>{auth?.village || summary?.village || 'Wardha'}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formattedDate}
            </span>
          </p>
        </div>
        <Link to="/events/new" className="btn-primary">
          <PlusCircle className="h-5 w-5" />
          {t('navAddEvent')}
        </Link>
      </div>

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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
        <Card className="p-4 border-l-4 border-l-risk-low">
          <div className="text-xs sm:text-sm font-medium text-ink-secondary">{t('visitsThisMonth', 'Visits done this month')}</div>
          <div className="mt-1 font-heading text-2xl sm:text-[28px] font-bold text-risk-low">{visitsThisMonth}</div>
        </Card>
      </div>

      {/* Compact Open-Meteo Weather Strip */}
      {weather && (
        <Card className="p-3.5 sm:p-4 bg-surface flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <CloudSun className="h-4 w-4 text-brand" />
              {weather.village}
            </span>
            {weather.available ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <Thermometer className="h-4 w-4 text-brand" />
                  {weather.temperatureC !== null ? `${weather.temperatureC.toFixed(1)} °C` : '—'}
                </span>
                <span className="inline-flex items-center gap-1 text-ink-secondary">
                  <Droplets className="h-4 w-4" />
                  {weather.humidityPct !== null ? `${Math.round(weather.humidityPct)}%` : '—'}
                </span>
                <span className="inline-flex items-center gap-1 text-ink-secondary">
                  <Wind className="h-4 w-4" />
                  {weather.windSpeedKmh !== null ? `${weather.windSpeedKmh.toFixed(1)} km/h` : '—'}
                </span>
                {weather.flags.map((flag) => (
                  <span key={flag} className="rounded-full border border-amber-300 bg-risk-moderateBg px-2 py-0.5 text-[11px] font-semibold text-risk-moderate">
                    {flag.replace(/_/g, ' ')}
                  </span>
                ))}
              </>
            ) : (
              <span className="text-xs text-ink-secondary">
                {t('weatherUnavailable', 'Weather data unavailable offline.')}
              </span>
            )}
          </div>
          <div className="text-[11px] text-ink-secondary">
            {t('weatherDisclaimer', 'Illustrative weather modifier. Clinical review required.')}
            {weather.fetchedAt && ` · ${weather.cached ? t('weatherCachedLabel', 'Cached') : t('weatherLiveLabel', 'Live')} ${new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
          </div>
        </Card>
      )}

      {toast && <AlertBox variant="success">{toast}</AlertBox>}

      <MissionListCard />
      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Today's Plan */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-[20px] font-bold text-ink">
            {t('todaysPlan', "Today's plan")}
          </h2>
          <span className="text-xs text-ink-secondary">{t('weightsDisclaimer')}</span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5 space-y-2">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-64" />
              </Card>
            ))}
          </div>
        ) : orderedPlan.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={t('noPatients')} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {orderedPlan.map((p) => (
              <Card
                key={p.patientId}
                className={`p-4 sm:p-5 space-y-3 flex flex-col justify-between ${
                  p.level === 'RED_FLAG' ? 'border border-risk-redflag/50 border-l-4 border-l-risk-redflag bg-risk-redflagBg/30' : 'border border-border'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <Link to={`/patients/${p.patientId}`} className="min-w-0 flex-1 space-y-1.5 group">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-lg font-bold text-ink group-hover:text-brand ss-transition">
                        {p.name}
                      </span>
                      <RiskBadge level={p.level} />
                    </div>
                    <p className="text-sm text-ink-secondary">
                      {p.age} {t('ageYears')} · {p.sex} · {p.village} · {p.syntheticId}
                    </p>
                    <p className="text-sm sm:text-base text-ink">{p.reason}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium pt-0.5">
                      {p.level !== 'RED_FLAG' && (
                        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-ink-secondary">
                          {t('score')}: {p.score}
                        </span>
                      )}
                      {p.openTaskCount > 0 && (
                        <span className="rounded-full border border-brand/30 bg-brand-tint px-2.5 py-0.5 text-brand">
                          {p.openTaskCount} {t('openTasksShort', 'due')}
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
                  </Link>

                  <div className="flex items-center gap-2 shrink-0 self-start">
                    <button
                      type="button"
                      disabled={visitedBusyId === p.patientId}
                      onClick={() => handleMarkVisited(p)}
                      className="btn-secondary text-sm px-3 py-2 min-h-[40px]"
                    >
                      <CheckCircle2 className="h-4 w-4 text-risk-low" />
                      {visitedBusyId === p.patientId
                        ? t('saving')
                        : t('markVisited', 'Mark visited')}
                    </button>
                    <Link
                      to={`/patients/${p.patientId}`}
                      aria-label={p.name}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-border text-ink-secondary hover:text-brand"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Link>
                  </div>
                </div>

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
      </section>
    </div>
  );
}
