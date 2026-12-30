import { useQuery } from '@tanstack/react-query';
import { Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getAuthToken } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export interface DatabricksRecordRow {
  district?: string | null;
  village?: string | null;
  temp_bucket?: string | null;
  humidity_bucket?: string | null;
  patients_total?: number | null;
  red_flag_count?: number | null;
  red_flag_rate_pct?: number | null;
  avg_prior_crises_12m?: number | null;
}

export interface DatabricksRecordsResponse {
  source: string;
  lastSyncedAt?: string | null;
  rows: DatabricksRecordRow[];
  configured: boolean;
  note?: string | null;
}

interface DatabricksRecordsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

async function fetchDatabricksRecords(): Promise<DatabricksRecordsResponse> {
  const token = getAuthToken('admin');
  const res = await fetch(`${API_BASE}/admin/databricks-records`, {
    headers: token
      ? { Authorization: `Bearer ${token}`, Accept: 'application/json' }
      : { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as DatabricksRecordsResponse;
}

export function DatabricksRecordsDialog({ open, onOpenChange }: DatabricksRecordsDialogProps) {
  const { t } = useTranslation();

  const query = useQuery({
    queryKey: ['admin-databricks-records'],
    queryFn: fetchDatabricksRecords,
    enabled: open,
  });

  const data = query.data;
  const rows = data?.rows ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
              <span>{t('adminPortal.dbRecordsTitle', 'Databricks records')}</span>
            </DialogTitle>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--doc-primary-tint)',
                color: 'var(--doc-primary)',
                border: '1px solid #99F6E4',
              }}
            >
              <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{t('adminPortal.dbDeidentifiedLabel', 'De-identified aggregate only')}</span>
            </span>
          </div>
          <DialogDescription>
            {t(
              'adminPortal.dbRecordsDesc',
              'Read-only climate and sickle-cell summary snapshot from Databricks sidecar sync.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3.5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--doc-bg)',
            border: '1px solid var(--doc-border)',
            color: 'var(--doc-text-secondary)',
          }}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              <strong>{t('adminPortal.dbSourceLabel', 'Source')}:</strong> {data?.source || 'none'}
            </span>
            <span>
              <strong>{t('adminPortal.dbLastSyncedLabel', 'Last synced')}:</strong>{' '}
              {data?.lastSyncedAt || t('adminPortal.dbNeverSynced', 'Not synced yet')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--doc-surface)',
              border: '1px solid var(--doc-border)',
              color: 'var(--doc-text)',
            }}
          >
            <RefreshCw className={`h-3 w-3 ${query.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('common.retry', 'Refresh')}</span>
          </button>
        </div>

        {query.isLoading ? (
          <div className="py-10 text-center text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.dbLoading', 'Loading aggregate snapshot...')}
          </div>
        ) : query.isError ? (
          <div
            role="status"
            className="rounded-[12px] p-6 text-center space-y-1"
            style={{
              backgroundColor: 'var(--doc-amber-bg)',
              border: '1px solid var(--doc-amber-border)',
              color: 'var(--doc-amber)',
            }}
          >
            <p className="text-sm font-bold">
              {t('adminPortal.dbEmptyTitle', 'Offline sidecar snapshot not synced yet')}
            </p>
            <p className="text-xs">
              {t(
                'adminPortal.dbOfflineDesc',
                'Unable to reach the sidecar endpoint right now. Existing admin screens remain unaffected.'
              )}
            </p>
          </div>
        ) : rows.length === 0 ? (
          <div
            role="status"
            className="rounded-[12px] p-8 text-center space-y-1.5"
            style={{
              backgroundColor: 'var(--doc-bg)',
              border: '1px solid var(--doc-border)',
              color: 'var(--doc-text-secondary)',
            }}
          >
            <p className="text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
              {data?.note || t('adminPortal.dbEmptyTitle', 'Offline sidecar snapshot not synced yet')}
            </p>
            <p className="text-xs">
              {t(
                'adminPortal.dbEmptyDesc',
                'No rows were found in analytics/databricks/summary.json or MongoDB collection databricks_climate_summary.'
              )}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[12px]" style={{ border: '1px solid var(--doc-border)' }}>
            <Table>
              <TableHeader>
                <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                  <TableHead>{t('adminPortal.dbColDistrict', 'district')}</TableHead>
                  <TableHead>{t('adminPortal.dbColVillage', 'village')}</TableHead>
                  <TableHead>{t('adminPortal.dbColTemp', 'temp_bucket')}</TableHead>
                  <TableHead>{t('adminPortal.dbColHumidity', 'humidity_bucket')}</TableHead>
                  <TableHead>{t('adminPortal.dbColPatients', 'patients_total')}</TableHead>
                  <TableHead>{t('adminPortal.dbColRedFlags', 'red_flag_count')}</TableHead>
                  <TableHead>{t('adminPortal.dbColRedFlagRate', 'red_flag_rate_pct')}</TableHead>
                  <TableHead>{t('adminPortal.dbColAvgCrises', 'avg_prior_crises_12m')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow key={`${row.district ?? 'd'}-${row.village ?? 'v'}-${row.temp_bucket ?? 't'}-${idx}`}>
                    <TableCell className="text-xs font-semibold">{row.district ?? '-'}</TableCell>
                    <TableCell className="text-xs">{row.village ?? '-'}</TableCell>
                    <TableCell className="text-xs font-mono">{row.temp_bucket ?? '-'}</TableCell>
                    <TableCell className="text-xs font-mono">{row.humidity_bucket ?? '-'}</TableCell>
                    <TableCell className="text-xs font-semibold">{row.patients_total ?? 0}</TableCell>
                    <TableCell className="text-xs font-semibold">{row.red_flag_count ?? 0}</TableCell>
                    <TableCell className="text-xs font-mono">
                      {row.red_flag_rate_pct != null ? `${row.red_flag_rate_pct}%` : '-'}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {row.avg_prior_crises_12m ?? '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
