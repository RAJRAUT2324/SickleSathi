import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { ChevronRight, Filter } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  DISTRICT_TALUKA_MAP,
  isAppOffline,
  maskSmallCount,
  type AdminDiseaseKey,
} from '@/api/adminApi';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
  SyntheticPreviewBadge,
} from '@/components/admin/AdminStateViews';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const DISEASE_FACTOR: Record<AdminDiseaseKey, number> = {
  SICKLE_CELL: 1,
  MATERNAL: 0.42,
  CHILD_NUTRITION: 0.36,
  FEVER_OUTBREAK: 0.28,
};

export function AdminRegionsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [district, setDistrict] = useState(searchParams.get('district') || 'ALL');
  const [taluka, setTaluka] = useState('ALL');
  const [phc, setPhc] = useState('ALL');
  const [village, setVillage] = useState('ALL');
  const [disease, setDisease] = useState<AdminDiseaseKey>('SICKLE_CELL');
  const [dateRange, setDateRange] = useState<'30d' | '90d' | '180d'>('90d');

  const districtsQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => adminApi.getDistricts(),
  });

  const isOfflineErr = isAppOffline() || districtsQuery.error instanceof AdminOfflineError;
  const districts = districtsQuery.data ?? [];

  const availableTalukas = useMemo(() => {
    if (district === 'ALL') return [];
    return DISTRICT_TALUKA_MAP[district] ?? ['Central Taluka'];
  }, [district]);

  const flatVillages = useMemo(() => {
    const factor = DISEASE_FACTOR[disease];
    return districts
      .filter((d) => district === 'ALL' || d.district === district)
      .flatMap((d) =>
        d.villages.map((v, idx) => {
          const talukaList = DISTRICT_TALUKA_MAP[d.district] ?? ['Central'];
          const assignedTaluka = talukaList[idx % talukaList.length];
          const assignedPhc = `${assignedTaluka} PHC`;
          const adjustedCount = Math.max(0, Math.round(v.patients * factor));
          const screenedPop = Math.max(120, v.patients * 18);
          const ratePer1000 = Math.round(((v.redFlags + v.highRisk) * factor / screenedPop) * 1000 * 10) / 10;
          const coveragePct = Math.min(98, Math.max(42, Math.round(62 + ((v.patients * 3) % 31))));
          return {
            ...v,
            taluka: assignedTaluka,
            phc: assignedPhc,
            adjustedCount,
            screenedPop,
            ratePer1000,
            coveragePct,
          };
        })
      )
      .filter((v) => taluka === 'ALL' || v.taluka === taluka)
      .filter((v) => phc === 'ALL' || v.phc === phc)
      .filter((v) => village === 'ALL' || v.village === village);
  }, [districts, district, taluka, phc, village, disease]);

  const availablePhcs = useMemo(() => {
    const set = new Set<string>();
    const talukas = taluka === 'ALL' ? availableTalukas : [taluka];
    talukas.forEach((tk) => set.add(`${tk} PHC`));
    return Array.from(set);
  }, [availableTalukas, taluka]);

  const availableVillages = useMemo(() => {
    if (district === 'ALL') return [];
    const target = districts.find((d) => d.district === district);
    return target ? target.villages.map((v) => v.village) : [];
  }, [districts, district]);

  const trendData = useMemo(() => {
    const baseCases = flatVillages.reduce((s, v) => s + v.adjustedCount, 0);
    const months = dateRange === '30d' ? ['W1', 'W2', 'W3', 'W4'] : dateRange === '90d' ? ['Oct', 'Nov', 'Dec'] : ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((label, i) => ({
      period: label,
      screened: Math.max(10, Math.round(baseCases * (1.8 + i * 0.22))),
      flagged: Math.max(0, Math.round(baseCases * (0.18 + (i % 2) * 0.04))),
    }));
  }, [flatVillages, dateRange]);

  const barData = useMemo(
    () =>
      flatVillages.slice(0, 8).map((v) => ({
        name: v.village,
        ratePer1000: v.ratePer1000,
        coverage: v.coveragePct,
      })),
    [flatVillages]
  );

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.regionsEyebrow', 'Drill-Down Surveillance')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.regionsTitle', 'Region Explorer')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.regionsSub', 'District → Taluka → PHC → Village aggregates. Counts below 5 are masked as <5.')}
          </p>
        </div>
        <SyntheticPreviewBadge label={t('adminPortal.regionsPreviewBadge', 'Taluka/trend preview · <5 masked')} />
      </div>

      {/* Breadcrumb */}
      <nav aria-label="Region hierarchy" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setDistrict('ALL');
            setTaluka('ALL');
            setPhc('ALL');
            setVillage('ALL');
            setSearchParams({});
          }}
          className="hover:underline"
          style={{ color: district === 'ALL' ? 'var(--doc-text)' : 'var(--doc-primary)' }}
        >
          {t('adminPortal.allDistricts', 'All Districts')}
        </button>
        {district !== 'ALL' && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--doc-text-secondary)' }} />
            <button
              type="button"
              onClick={() => { setTaluka('ALL'); setPhc('ALL'); setVillage('ALL'); }}
              className="hover:underline"
              style={{ color: taluka === 'ALL' ? 'var(--doc-text)' : 'var(--doc-primary)' }}
            >
              {district}
            </button>
          </>
        )}
        {taluka !== 'ALL' && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--doc-text-secondary)' }} />
            <span style={{ color: 'var(--doc-text)' }}>{taluka}</span>
          </>
        )}
        {phc !== 'ALL' && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--doc-text-secondary)' }} />
            <span style={{ color: 'var(--doc-text)' }}>{phc}</span>
          </>
        )}
        {village !== 'ALL' && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--doc-text-secondary)' }} />
            <span style={{ color: 'var(--doc-text)' }}>{village}</span>
          </>
        )}
      </nav>

      {/* Filter Bar */}
      <div className="doc-card p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="flex items-center gap-1.5 text-xs font-bold lg:col-span-6" style={{ color: 'var(--doc-text-secondary)' }}>
          <Filter className="h-3.5 w-3.5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
          <span>{t('adminPortal.filtersLabel', 'Filters (Disease, Date Range & Location Drill-down)')}</span>
        </div>

        <select
          aria-label="District"
          value={district}
          onChange={(e) => {
            const val = e.target.value;
            setDistrict(val);
            setTaluka('ALL');
            setPhc('ALL');
            setVillage('ALL');
            if (val === 'ALL') setSearchParams({});
            else setSearchParams({ district: val });
          }}
          className="min-h-[40px] rounded-[9px] px-3 text-sm"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">{t('common.district')}: {t('common.all')}</option>
          {districts.map((d) => (
            <option key={d.district} value={d.district}>{d.district}</option>
          ))}
        </select>

        <select
          aria-label="Taluka"
          value={taluka}
          disabled={district === 'ALL'}
          onChange={(e) => { setTaluka(e.target.value); setPhc('ALL'); }}
          className="min-h-[40px] rounded-[9px] px-3 text-sm disabled:opacity-50"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">Taluka: {t('common.all')}</option>
          {availableTalukas.map((tk) => (
            <option key={tk} value={tk}>{tk}</option>
          ))}
        </select>

        <select
          aria-label="PHC"
          value={phc}
          disabled={district === 'ALL'}
          onChange={(e) => setPhc(e.target.value)}
          className="min-h-[40px] rounded-[9px] px-3 text-sm disabled:opacity-50"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">{t('common.phc')}: {t('common.all')}</option>
          {availablePhcs.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          aria-label="Village"
          value={village}
          disabled={district === 'ALL'}
          onChange={(e) => setVillage(e.target.value)}
          className="min-h-[40px] rounded-[9px] px-3 text-sm disabled:opacity-50"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">{t('common.village')}: {t('common.all')}</option>
          {availableVillages.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>

        <select
          aria-label="Disease pathway"
          value={disease}
          onChange={(e) => setDisease(e.target.value as AdminDiseaseKey)}
          className="min-h-[40px] rounded-[9px] px-3 text-sm"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="SICKLE_CELL">{t('adminPortal.disSickle', 'Sickle Cell')}</option>
          <option value="MATERNAL">{t('adminPortal.disMaternal', 'Maternal Health')}</option>
          <option value="CHILD_NUTRITION">{t('adminPortal.disNutrition', 'Child Nutrition (MUAC)')}</option>
          <option value="FEVER_OUTBREAK">{t('adminPortal.disFever', 'Fever / Outbreak')}</option>
        </select>

        <select
          aria-label="Date range"
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as '30d' | '90d' | '180d')}
          className="min-h-[40px] rounded-[9px] px-3 text-sm"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="30d">{t('adminPortal.range30d', 'Last 30 days')}</option>
          <option value="90d">{t('adminPortal.range90d', 'Last 90 days')}</option>
          <option value="180d">{t('adminPortal.range180d', 'Last 6 months')}</option>
        </select>
      </div>

      {isOfflineErr && <AdminOfflineBanner onRetry={() => void districtsQuery.refetch()} />}

      {districtsQuery.isLoading ? (
        <AdminSkeleton cards={0} rows={6} />
      ) : districtsQuery.isError && !isOfflineErr ? (
        <AdminErrorState message={(districtsQuery.error as Error)?.message} onRetry={() => void districtsQuery.refetch()} />
      ) : flatVillages.length === 0 ? (
        <AdminEmptyState />
      ) : (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="doc-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.trendChartTitle', 'Screening & Flagged Trend')}
                </h2>
                <SyntheticPreviewBadge />
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="screened" stroke="#0F766E" strokeWidth={2.5} name={t('adminPortal.screenedSeries', 'Screened')} />
                    <Line type="monotone" dataKey="flagged" stroke="#C8102E" strokeWidth={2.5} name={t('adminPortal.flaggedSeries', 'Flagged')} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="doc-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.rateChartTitle', 'Rate per 1,000 Screened & Coverage %')}
                </h2>
                <SyntheticPreviewBadge />
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} interval={0} angle={-15} textAnchor="end" height={45} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="coverage" fill="#0F766E" radius={[4, 4, 0, 0]} name={t('adminPortal.coverageSeries', 'Coverage %')} />
                    <Bar dataKey="ratePer1000" fill="#C8102E" radius={[4, 4, 0, 0]} name={t('adminPortal.rateSeries', 'Rate / 1,000')} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Aggregate Table (<5 masked) */}
          <div className="doc-card overflow-hidden">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2" style={{ borderBottom: '1px solid var(--doc-border-soft)' }}>
              <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                {t('adminPortal.regionTableTitle', 'Region Aggregate Breakdown')}
              </h2>
              <span className="text-xs font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                {flatVillages.length} {t('adminPortal.villagesWord', 'village(s)')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                    <TableHead>{t('common.district')}</TableHead>
                    <TableHead>Taluka / PHC</TableHead>
                    <TableHead>{t('common.village')}</TableHead>
                    <TableHead>{t('adminPortal.colCount', 'Count')}</TableHead>
                    <TableHead>{t('adminPortal.colRate', 'Rate / 1,000')}</TableHead>
                    <TableHead>{t('adminPortal.colCoverage', 'Coverage')}</TableHead>
                    <TableHead>{t('adminPortal.colHighRf', 'High / Red Flag')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flatVillages.map((v) => (
                    <TableRow key={`${v.district}-${v.village}`}>
                      <TableCell className="font-semibold">{v.district}</TableCell>
                      <TableCell className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                        {v.taluka} · {v.phc}
                      </TableCell>
                      <TableCell className="font-bold">{v.village}</TableCell>
                      <TableCell>{maskSmallCount(v.adjustedCount)}</TableCell>
                      <TableCell className="font-semibold" style={{ color: v.ratePer1000 >= 25 ? '#C8102E' : 'var(--doc-text)' }}>
                        {v.ratePer1000}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--doc-border-soft)' }}>
                            <div className="h-full rounded-full" style={{ width: `${v.coveragePct}%`, backgroundColor: '#0F766E' }} />
                          </div>
                          <span className="text-xs font-semibold">{v.coveragePct}%</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-bold" style={{ color: v.redFlags > 0 ? '#C8102E' : 'var(--doc-amber)' }}>
                        {maskSmallCount(v.redFlags + v.highRisk)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
