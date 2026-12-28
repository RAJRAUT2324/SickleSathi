import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, MapPin, PlusCircle, Search, Users } from 'lucide-react';
import { api } from '../lib/api';
import { DistrictSummary, PatientListItem, ScopeMode } from '../types';
import { RiskBadge } from '../components/RiskBadge';
import { AlertBox, Card, EmptyState, Input, Select, Skeleton } from '../components/ui';

function highlightMatch(text: string | null | undefined, query: string) {
  if (!text) return '—';
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-brand-tint px-0.5 text-brand font-semibold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

const PAGE_SIZE = 15;

export function PatientsPage() {
  const { t } = useTranslation();

  const [scope, setScope] = useState<ScopeMode>('MY_VILLAGE');
  const [broaderAllowed, setBroaderAllowed] = useState(true);
  const [demoBanner, setDemoBanner] = useState(false);

  const [districts, setDistricts] = useState<DistrictSummary[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState('ALL');
  const [selectedVillage, setSelectedVillage] = useState('ALL');
  const [risk, setRisk] = useState('ALL');
  const [genotype, setGenotype] = useState('ALL');
  const [pregnantOnly, setPregnantOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sort, setSort] = useState('risk');

  const [rawSearch, setRawSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(0);

  const [items, setItems] = useState<PatientListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 300ms debounce on search bar
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawSearch.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [rawSearch]);

  const loadDistricts = useCallback(async () => {
    try {
      const data = await api.getDistricts(scope);
      setDistricts(data);
    } catch {
      // silent fallback; patient call surfaces error
    }
  }, [scope]);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPatients({
        q: debouncedQuery || undefined,
        district: selectedDistrict,
        village: selectedVillage,
        risk,
        genotype,
        pregnant: pregnantOnly,
        overdue: overdueOnly,
        sort,
        page,
        size: PAGE_SIZE,
        scope,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setBroaderAllowed(res.broaderScopeAllowed);
      setDemoBanner(res.demoBanner);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patients');
      setItems([]);
      setTotal(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, selectedDistrict, selectedVillage, risk, genotype, pregnantOnly, overdueOnly, sort, page, scope]);

  useEffect(() => {
    loadDistricts();
  }, [loadDistricts]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const visibleVillages = useMemo(() => {
    if (selectedDistrict === 'ALL') {
      return districts.flatMap((d) => d.villages);
    }
    const found = districts.find((d) => d.district.toLowerCase() === selectedDistrict.toLowerCase());
    return found ? found.villages : [];
  }, [districts, selectedDistrict]);

  const handleScopeChange = (next: ScopeMode) => {
    setScope(next);
    setSelectedDistrict('ALL');
    setSelectedVillage('ALL');
    setPage(0);
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setSelectedDistrict(nextDistrict);
    setSelectedVillage('ALL');
    setPage(0);
  };

  const handleVillageCardTap = (districtName: string, villageName: string) => {
    if (selectedVillage === villageName) {
      setSelectedVillage('ALL');
    } else {
      setSelectedDistrict(districtName);
      setSelectedVillage(villageName);
    }
    setPage(0);
  };

  return (
    <div className="space-y-5">
      {/* Header + Scope switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
            {t('tabPatients', 'Patients')}
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {t('patientsSubtitle', 'Search, filter by village, and review care continuity.')}
          </p>
        </div>
        <Link to="/events/new" className="btn-primary text-sm">
          <PlusCircle className="h-4 w-4" />
          {t('navAddEvent')}
        </Link>
      </div>

      {/* Scope switch */}
      {broaderAllowed && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-control border border-border bg-white p-1" role="group" aria-label={t('scopeLabel', 'View scope')}>
            {(
              [
                ['MY_VILLAGE', t('scopeMyVillage', 'My village')],
                ['MY_DISTRICT', t('scopeMyDistrict', 'My district')],
                ['ALL_DISTRICTS', t('scopeAllDistricts', 'All districts')],
              ] as [ScopeMode, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => handleScopeChange(val)}
                className={`ss-transition min-h-[38px] rounded-md px-3 text-xs sm:text-sm font-semibold ${
                  scope === val ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {demoBanner && (
            <span className="rounded-full border border-amber-300 bg-risk-moderateBg px-3 py-1 text-xs font-medium text-risk-moderate">
              {t('broaderScopeDemoNote', 'Demonstration view — broader read logged to audit trail.')}
            </span>
          )}
        </div>
      )}

      {/* District selector + Village cards grid */}
      {districts.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-brand" />
              {t('villagesHeading', 'Districts & villages')}
            </h2>
            {districts.length > 1 && (
              <Select
                value={selectedDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                aria-label={t('districtFilter', 'District')}
                className="w-auto min-w-[180px]"
              >
                <option value="ALL">{t('allDistricts', 'All districts')}</option>
                {districts.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district} ({d.patients})
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {visibleVillages.map((v) => {
              const active = selectedVillage === v.village;
              return (
                <button
                  key={`${v.district}-${v.village}`}
                  type="button"
                  onClick={() => handleVillageCardTap(v.district, v.village)}
                  className={`ss-transition text-left rounded-card border p-3 ${
                    active
                      ? 'border-brand bg-brand-tint/60'
                      : 'border-border bg-white hover:border-brand/40'
                  }`}
                >
                  <div className="font-heading text-sm font-bold text-ink truncate">{v.village}</div>
                  <div className="text-xs text-ink-secondary truncate">{v.district}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold text-ink">{v.patients}</span>
                    <span className="text-ink-secondary">{t('ptsShort', 'pts')}</span>
                    {v.redFlags > 0 && (
                      <span className="rounded-full bg-risk-redflagBg px-1.5 py-0.5 font-semibold text-risk-redflag">
                        {v.redFlags} RF
                      </span>
                    )}
                    {v.overdue > 0 && (
                      <span className="rounded-full bg-risk-moderateBg px-1.5 py-0.5 font-semibold text-risk-moderate">
                        {v.overdue} {t('dueShort', 'due')}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Sticky Search Bar */}
      <div className="sticky top-[56px] z-20 -mx-4 bg-white/95 px-4 py-3 border-y border-border backdrop-blur-sm space-y-3 sm:mx-0 sm:rounded-card sm:border">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <Input
              type="search"
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              placeholder={t('searchPatientsFull', 'Search name, synthetic ID, ABHA ID, or provisional ID...')}
              className="pl-9"
              aria-label={t('searchPatientsFull', 'Search patients')}
            />
          </div>
          <div className="text-sm font-semibold text-ink-secondary whitespace-nowrap">
            {loading ? '…' : `${total} ${t('resultsLabel', 'results')}`}
          </div>
        </div>

        {/* Filter & Sort row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <Select
            value={selectedVillage}
            onChange={(e) => {
              setSelectedVillage(e.target.value);
              setPage(0);
            }}
            aria-label={t('villageFilter')}
          >
            <option value="ALL">{t('allVillages')}</option>
            {visibleVillages.map((v) => (
              <option key={v.village} value={v.village}>
                {v.village}
              </option>
            ))}
          </Select>

          <Select
            value={risk}
            onChange={(e) => {
              setRisk(e.target.value);
              setPage(0);
            }}
            aria-label={t('riskFilter')}
          >
            <option value="ALL">{t('allRisks')}</option>
            <option value="RED_FLAG">{t('referImmediately')}</option>
            <option value="HIGH">{t('riskHigh')}</option>
            <option value="MODERATE">{t('riskModerate')}</option>
            <option value="LOW">{t('riskLow')}</option>
          </Select>

          <Select
            value={genotype}
            onChange={(e) => {
              setGenotype(e.target.value);
              setPage(0);
            }}
            aria-label={t('genotypeLabel')}
          >
            <option value="ALL">{t('allGenotypes', 'All genotypes')}</option>
            <option value="SS">SS</option>
            <option value="SC">SC</option>
            <option value="Sbeta0">Sbeta0</option>
          </Select>

          <button
            type="button"
            onClick={() => {
              setPregnantOnly((v) => !v);
              setPage(0);
            }}
            className={`ss-transition min-h-[44px] rounded-control border px-3 text-sm font-semibold ${
              pregnantOnly
                ? 'border-brand bg-brand-tint text-brand'
                : 'border-border bg-white text-ink-secondary hover:text-ink'
            }`}
          >
            {t('pregnant')}
          </button>

          <button
            type="button"
            onClick={() => {
              setOverdueOnly((v) => !v);
              setPage(0);
            }}
            className={`ss-transition min-h-[44px] rounded-control border px-3 text-sm font-semibold ${
              overdueOnly
                ? 'border-brand bg-brand-tint text-brand'
                : 'border-border bg-white text-ink-secondary hover:text-ink'
            }`}
          >
            {t('overdueLabel', 'Overdue')}
          </button>

          <Select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            aria-label={t('sortLabel', 'Sort by')}
          >
            <option value="risk">{t('sortRisk', 'Sort: Risk')}</option>
            <option value="name">{t('sortName', 'Sort: Name')}</option>
            <option value="age">{t('sortAge', 'Sort: Age')}</option>
            <option value="last_visit">{t('sortLastVisit', 'Sort: Last visit')}</option>
            <option value="next_due">{t('sortNextDue', 'Sort: Next due')}</option>
          </Select>
        </div>
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Results list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4 sm:p-5 space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-72" />
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t('noPatientsMatch', 'No patients match your search')}
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((p) => (
            <Link key={p.id} to={`/patients/${p.id}`} className="block">
              <Card className="ss-transition p-4 hover:border-brand/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-base sm:text-lg font-bold text-ink">
                      {highlightMatch(p.name, debouncedQuery)}
                    </span>
                    <RiskBadge level={p.level} />
                    {p.isPregnant && (
                      <span className="rounded-full bg-brand-tint px-2 py-0.5 text-xs font-semibold text-brand">
                        {t('pregnant')} {p.trimester ? `T${p.trimester}` : ''}
                      </span>
                    )}
                    {p.overdue && (
                      <span className="rounded-full border border-amber-300 bg-risk-moderateBg px-2 py-0.5 text-xs font-semibold text-risk-moderate">
                        {t('overdueLabel', 'Overdue')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-ink-secondary">
                    {p.age} {t('ageYears')} · {p.sex} · {p.village}, {p.district} ·{' '}
                    <span className="font-mono">{highlightMatch(p.syntheticId, debouncedQuery)}</span>
                    {p.geneticConsentGranted && p.genotype ? ` · ${p.genotype}` : ''}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {t('lastVisit')}: <span className="font-medium text-ink">{p.lastVisitDate || '—'}</span> ·{' '}
                    {t('nextDueDate', 'Next due')}: <span className="font-medium text-ink">{p.nextDueDate || '—'}</span>
                    {p.abhaId && (
                      <>
                        {' '}· ABHA: <span className="font-mono">{highlightMatch(p.abhaId, debouncedQuery)}</span>
                      </>
                    )}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-ink-secondary shrink-0 self-end sm:self-center" />
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="btn-secondary text-sm px-3 py-2 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            {t('prevPage', 'Previous')}
          </button>
          <span className="text-sm font-medium text-ink-secondary">
            {t('pageLabel', 'Page')} {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="btn-secondary text-sm px-3 py-2 disabled:opacity-40"
          >
            {t('nextPage', 'Next')}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
