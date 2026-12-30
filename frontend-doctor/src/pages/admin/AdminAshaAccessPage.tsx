import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Download, ShieldOff, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  type DeviceSessionRow,
} from '@/api/adminApi';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
  SyntheticPreviewBadge,
} from '@/components/admin/AdminStateViews';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

export function AdminAshaAccessPage() {
  const { t } = useTranslation();
  const [revokeTarget, setRevokeTarget] = useState<DeviceSessionRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const devicesQuery = useQuery({
    queryKey: ['admin-devices'],
    queryFn: () => adminApi.getDevices(),
  });

  const incentivesQuery = useQuery({
    queryKey: ['admin-incentives'],
    queryFn: () => adminApi.getIncentives(),
  });

  const isOfflineErr =
    isAppOffline() ||
    devicesQuery.error instanceof AdminOfflineError ||
    incentivesQuery.error instanceof AdminOfflineError;
  const isLoading = devicesQuery.isLoading || incentivesQuery.isLoading;
  const hasError = !isOfflineErr && (devicesQuery.isError || incentivesQuery.isError);

  const devices = devicesQuery.data ?? [];
  const incentives = incentivesQuery.data ?? [];

  const handleApprove = async (id: string) => {
    try {
      await adminApi.approveIncentive(id);
      setToast('Incentive approved (illustrative rate).');
      void incentivesQuery.refetch();
      window.setTimeout(() => setToast(null), 4000);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    try {
      await adminApi.revokeDevice(revokeTarget.userId, revokeTarget.deviceId);
      setToast(`Device ${revokeTarget.deviceId} revoked. Next API call returns 401.`);
      setRevokeTarget(null);
      void devicesQuery.refetch();
      window.setTimeout(() => setToast(null), 5000);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  const handleExport = async (type: 'patients' | 'referrals' | 'alerts' | 'inventory') => {
    try {
      await adminApi.downloadExportCsv(type);
      setToast(`Downloaded illustrative ${type} CSV.`);
      window.setTimeout(() => setToast(null), 4000);
    } catch (e) {
      setToast((e as Error).message);
    }
  };

  return (
    <div className="space-y-6 doc-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.ashaEyebrow', 'Devices & Illustrative Ledger')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.ashaTitle', 'ASHA Access & Incentives')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.ashaSub', 'Revoke lost/compromised ASHA devices and approve illustrative monthly incentives.')}
          </p>
        </div>
        <SyntheticPreviewBadge label="Illustrative rates" />
      </div>

      {isOfflineErr && (
        <AdminOfflineBanner
          onRetry={() => {
            void devicesQuery.refetch();
            void incentivesQuery.refetch();
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] px-4 py-3 text-sm font-semibold"
          style={{ backgroundColor: 'var(--doc-primary-tint)', border: '1.5px solid #99F6E4', color: 'var(--doc-primary)' }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {isLoading ? (
        <AdminSkeleton cards={2} rows={6} />
      ) : hasError ? (
        <AdminErrorState
          message={(devicesQuery.error as Error)?.message || (incentivesQuery.error as Error)?.message}
          onRetry={() => {
            void devicesQuery.refetch();
            void incentivesQuery.refetch();
          }}
        />
      ) : (
        <>
          {/* Device Management Table */}
          <section className="doc-card overflow-hidden">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2" style={{ borderBottom: '1px solid var(--doc-border-soft)' }}>
              <h2 className="font-heading text-base font-bold flex items-center gap-2" style={{ color: 'var(--doc-text)' }}>
                <Smartphone className="h-5 w-5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                <span>ASHA Device Access</span>
              </h2>
              <span className="text-xs font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                {devices.filter((d) => !d.revoked).length} active / {devices.length} total
              </span>
            </div>

            {devices.length === 0 ? (
              <div className="p-6"><AdminEmptyState /></div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                      <TableHead>User</TableHead>
                      <TableHead>Device ID</TableHead>
                      <TableHead>Last Seen</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {devices.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-semibold">{d.username}</TableCell>
                        <TableCell className="font-mono text-xs">{d.deviceId}</TableCell>
                        <TableCell className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                          {d.lastSeen ? new Date(d.lastSeen).toLocaleString() : '—'}
                        </TableCell>
                        <TableCell>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: d.revoked ? '#C8102E' : 'var(--doc-primary-tint)',
                              color: d.revoked ? '#FFFFFF' : 'var(--doc-primary)',
                            }}
                          >
                            {d.revoked ? 'REVOKED' : 'ACTIVE'}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {!d.revoked && (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(d)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-[8px] px-3 text-xs font-bold"
                              style={{
                                border: '1.5px solid #C8102E',
                                color: '#C8102E',
                                backgroundColor: 'var(--doc-surface)',
                              }}
                            >
                              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                              Revoke
                            </button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          {/* Incentive Ledger */}
          <section className="doc-card overflow-hidden">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2" style={{ borderBottom: '1px solid var(--doc-border-soft)' }}>
              <h2 className="font-heading text-base font-bold flex items-center gap-2" style={{ color: 'var(--doc-text)' }}>
                <Award className="h-5 w-5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                <span>ASHA Incentive Ledger</span>
              </h2>
              <SyntheticPreviewBadge label="Illustrative rates (not official)" />
            </div>

            {incentives.length === 0 ? (
              <div className="p-6"><AdminEmptyState /></div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                      <TableHead>ASHA</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead>Activity</TableHead>
                      <TableHead>INR (Illustrative)</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {incentives.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-semibold">{row.ashaId}</TableCell>
                        <TableCell>{row.monthYear}</TableCell>
                        <TableCell>{row.activityType.replace(/_/g, ' ')}</TableCell>
                        <TableCell className="font-bold">₹{row.amountInr}</TableCell>
                        <TableCell>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: row.status === 'APPROVED' ? 'var(--doc-primary-tint)' : 'var(--doc-amber-bg)',
                              color: row.status === 'APPROVED' ? 'var(--doc-primary)' : 'var(--doc-amber)',
                            }}
                          >
                            {row.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {row.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => void handleApprove(row.id)}
                              className="inline-flex min-h-[34px] items-center rounded-[8px] px-3 text-xs font-bold"
                              style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
                            >
                              Approve
                            </button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>

          {/* HMIS-style Illustrative CSV Exports */}
          <section className="space-y-3">
            <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
              HMIS-Style Illustrative CSV Exports
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {(['patients', 'referrals', 'alerts', 'inventory'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => void handleExport(type)}
                  className="doc-card doc-lift p-4 flex items-center justify-between gap-2 text-left"
                >
                  <div>
                    <p className="font-heading text-sm font-bold capitalize" style={{ color: 'var(--doc-text)' }}>{type} CSV</p>
                    <p className="text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>Synthetic illustrative export</p>
                  </div>
                  <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Confirm Revoke Dialog */}
      <Dialog open={Boolean(revokeTarget)} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke ASHA Device Access?</DialogTitle>
            <DialogDescription>
              Revoking <strong>{revokeTarget?.deviceId}</strong> for <strong>{revokeTarget?.username}</strong> will return 401 on the next request and wipe local cached data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setRevokeTarget(null)}
              className="min-h-[40px] rounded-[9px] px-4 text-sm font-semibold"
              style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmRevoke()}
              className="min-h-[40px] rounded-[9px] px-4 text-sm font-bold"
              style={{ backgroundColor: '#C8102E', color: '#FFFFFF' }}
            >
              Confirm Revoke
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
