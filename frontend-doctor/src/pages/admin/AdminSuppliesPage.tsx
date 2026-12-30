import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, Package } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  MISSING_ADMIN_ENDPOINTS,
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

type StockFilter = 'ALL' | 'STOCKOUT' | 'LOW' | 'HEALTHY';

export function AdminSuppliesPage() {
  const { t } = useTranslation();
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilter>('ALL');

  const invQuery = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: () => adminApi.getInventory(),
  });

  const isOfflineErr = isAppOffline() || invQuery.error instanceof AdminOfflineError;
  const items = invQuery.data ?? [];

  const districts = useMemo(
    () => Array.from(new Set(items.map((i) => i.district))).sort(),
    [items]
  );

  // Derive illustrative predicted 30-day demand (clearly tagged [Synthetic Preview])
  const enriched = useMemo(
    () =>
      items.map((item) => {
        const predictedDemand = Math.max(
          item.reorderThreshold + 2,
          Math.round(item.reorderThreshold * 1.65)
        );
        const gap = item.quantity - predictedDemand;
        const isCritical = item.quantity === 0;
        const isShortage = gap < 0 || item.lowStock;
        return { ...item, predictedDemand, gap, isCritical, isShortage };
      }),
    [items]
  );

  const filtered = enriched
    .filter((i) => districtFilter === 'ALL' || i.district === districtFilter)
    .filter((i) => {
      if (stockFilter === 'STOCKOUT') return i.isCritical;
      if (stockFilter === 'LOW') return !i.isCritical && i.isShortage;
      if (stockFilter === 'HEALTHY') return !i.isShortage;
      return true;
    })
    .sort((a, b) => Number(b.isCritical) - Number(a.isCritical) || a.gap - b.gap);

  const counts = {
    stockout: enriched.filter((i) => i.isCritical).length,
    low: enriched.filter((i) => !i.isCritical && i.isShortage).length,
    healthy: enriched.filter((i) => !i.isShortage).length,
  };

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.suppliesEyebrow', 'Logistics & Stock Readiness')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.suppliesTitle', 'PHC Supplies & Demand')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.suppliesSub', 'Live PHC stock quantities compared against [Synthetic Preview] predicted demand.')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void adminApi.downloadExportCsv('inventory')}
          className="doc-btn-primary text-sm shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Export Stock CSV</span>
        </button>
      </div>

      {isOfflineErr && <AdminOfflineBanner onRetry={() => void invQuery.refetch()} />}

      <div
        className="rounded-[12px] px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
      >
        <span>
          Stock quantities are <strong>live</strong> from <code>GET /api/inventory</code>. Predicted demand awaits{' '}
          <code>{MISSING_ADMIN_ENDPOINTS.supplyForecast}</code>.
        </span>
        <SyntheticPreviewBadge label="Demand: [Synthetic Preview]" />
      </div>

      {invQuery.isLoading ? (
        <AdminSkeleton cards={3} rows={8} />
      ) : invQuery.isError && !isOfflineErr ? (
        <AdminErrorState message={(invQuery.error as Error)?.message} onRetry={() => void invQuery.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setStockFilter((s) => (s === 'STOCKOUT' ? 'ALL' : 'STOCKOUT'))}
              className="doc-card doc-lift p-4 text-left"
              style={{ borderLeftWidth: '4px', borderLeftColor: '#C8102E' }}
            >
              <div className="flex items-center justify-between" style={{ color: '#C8102E' }}>
                <span className="text-xs font-bold uppercase tracking-wide">Stock-Outs (Qty 0)</span>
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: '#C8102E' }}>{counts.stockout}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>Hydroxyurea / Blood O- / Oxygen alerts</p>
            </button>

            <button
              type="button"
              onClick={() => setStockFilter((s) => (s === 'LOW' ? 'ALL' : 'LOW'))}
              className="doc-card doc-lift p-4 text-left"
              style={{ borderLeftWidth: '4px', borderLeftColor: '#B45309' }}
            >
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-amber)' }}>
                <span className="text-xs font-bold uppercase tracking-wide">Below Demand / Low</span>
                <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>{counts.low}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>Reorder suggested</p>
            </button>

            <button
              type="button"
              onClick={() => setStockFilter((s) => (s === 'HEALTHY' ? 'ALL' : 'HEALTHY'))}
              className="doc-card doc-lift p-4 text-left"
              style={{ borderLeftWidth: '4px', borderLeftColor: '#0F766E' }}
            >
              <div className="flex items-center justify-between" style={{ color: 'var(--doc-primary)' }}>
                <span className="text-xs font-bold uppercase tracking-wide">Healthy Stock</span>
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-2 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>{counts.healthy}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>Above forecast threshold</p>
            </button>
          </div>

          <div className="doc-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'STOCKOUT', 'LOW', 'HEALTHY'] as StockFilter[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStockFilter(key)}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: stockFilter === key ? (key === 'STOCKOUT' ? '#C8102E' : '#0F766E') : 'var(--doc-bg)',
                    color: stockFilter === key ? '#FFFFFF' : 'var(--doc-text-secondary)',
                    border: `1px solid ${stockFilter === key ? 'transparent' : 'var(--doc-border)'}`,
                  }}
                >
                  {key === 'ALL' ? 'All Items' : key === 'STOCKOUT' ? 'Stock-Out' : key === 'LOW' ? 'Low / Gap' : 'Healthy'}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="min-h-[38px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            >
              <option value="ALL">District: All</option>
              {districts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {filtered.length === 0 ? (
            <AdminEmptyState />
          ) : (
            <div className="doc-card overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                      <TableHead>Facility</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Current Stock</TableHead>
                      <TableHead>Predicted Demand *</TableHead>
                      <TableHead>Gap</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.slice(0, 60).map((row) => (
                      <TableRow
                        key={row.id}
                        style={{
                          borderLeft: row.isCritical ? '4px solid #C8102E' : row.isShortage ? '4px solid #B45309' : '4px solid transparent',
                        }}
                      >
                        <TableCell className="min-w-[180px]">
                          <div className="font-semibold text-sm" style={{ color: 'var(--doc-text)' }}>{row.facilityName}</div>
                          <div className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>{row.district} · {row.facilityCode}</div>
                        </TableCell>
                        <TableCell className="font-medium text-sm">{row.itemName}</TableCell>
                        <TableCell className="font-heading font-bold">
                          {row.quantity} <span className="text-xs font-normal" style={{ color: 'var(--doc-text-secondary)' }}>{row.unit}</span>
                        </TableCell>
                        <TableCell className="text-xs font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                          {row.predictedDemand} {row.unit}
                        </TableCell>
                        <TableCell
                          className="font-bold text-xs"
                          style={{ color: row.gap < 0 ? '#C8102E' : 'var(--doc-primary)' }}
                        >
                          {row.gap >= 0 ? `+${row.gap}` : row.gap} {row.unit}
                        </TableCell>
                        <TableCell>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
                            style={{
                              backgroundColor: row.isCritical ? '#C8102E' : row.isShortage ? 'var(--doc-amber-bg)' : 'var(--doc-primary-tint)',
                              color: row.isCritical ? '#FFFFFF' : row.isShortage ? 'var(--doc-amber)' : 'var(--doc-primary)',
                            }}
                          >
                            {row.isCritical ? 'STOCK-OUT' : row.isShortage ? 'LOW STOCK' : 'OK'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
