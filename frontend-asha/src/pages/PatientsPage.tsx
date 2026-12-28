import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, PlusCircle, Search, Users } from 'lucide-react';
import { api } from '../lib/api';
import { offlineDb } from '../lib/db';
import { PriorityListItem } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { AlertBox, Card, EmptyState, Input, Select, Skeleton } from '../components/ui';

const VILLAGES = ['ALL', 'Wardha', 'Nagpur (rural)', 'Gadchiroli', 'Chandrapur'];

export function PatientsPage() {
  const { t } = useTranslation();
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [search, setSearch] = useState('');
  const [village, setVillage] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPatients(await api.getPriorityList(village, 'ALL'));
    } catch (err) {
      const cached = await offlineDb.cachedPriorityList.toArray();
      if (cached.length > 0) setPatients(cached);
      else setError(err instanceof Error ? err.message : 'Unable to load patients');
    } finally {
      setLoading(false);
    }
  }, [village]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const filtered = patients.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.syntheticId.toLowerCase().includes(q) ||
      p.village.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
          {t('tabPatients', 'Patients')}
        </h1>
        <Link to="/events/new" className="btn-primary text-sm">
          <PlusCircle className="h-4 w-4" />
          {t('navAddEvent')}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPatients', 'Search name, ID, or village...')}
            className="pl-9"
          />
        </div>
        <Select value={village} onChange={(e) => setVillage(e.target.value)} aria-label={t('villageFilter')}>
          {VILLAGES.map((v) => (
            <option key={v} value={v}>
              {v === 'ALL' ? t('allVillages') : v}
            </option>
          ))}
        </Select>
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title={t('noPatients')} />
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <Link key={p.patientId} to={`/patients/${p.patientId}`} className="block">
              <Card className="ss-transition p-4 sm:p-5 hover:border-brand/40 flex items-center justify-between gap-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-lg font-bold text-ink">{p.name}</span>
                    <RiskBadge level={p.level} />
                  </div>
                  <p className="text-sm text-ink-secondary">
                    {p.syntheticId} · {p.age} {t('ageYears')} · {p.sex} · {p.village}
                  </p>
                  <p className="text-sm text-ink line-clamp-1">{p.reason}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-ink-secondary shrink-0" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
