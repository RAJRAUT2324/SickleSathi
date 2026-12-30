import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Lock, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  type CreatePatientResponse,
} from '@/api/adminApi';
import { RegisterPatientDialog } from '@/components/RegisterPatientDialog';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
} from '@/components/admin/AdminStateViews';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function AdminPatientsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<CreatePatientResponse | null>(null);

  const districtsQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => adminApi.getDistricts(),
  });

  const districtOptions = districtsQuery.data ?? [];

  const patientsQuery = useQuery({
    queryKey: ['admin-patients', search, districtFilter, page],
    queryFn: () =>
      adminApi.getPatients({
        q: search,
        district: districtFilter,
        page,
        size: 12,
      }),
  });

  const isOfflineErr = isAppOffline() || patientsQuery.error instanceof AdminOfflineError;
  const serverItems = patientsQuery.data?.items ?? [];

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.patientsEyebrow', 'Registry & Duplicate Check')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.patientsTitle', 'Patients Registry')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.patientsSub', 'Consent-gated directory. Genotype is hidden unless GENETIC_RESULTS consent is active.')}
          </p>
        </div>

        <button type="button" onClick={() => setAddOpen(true)} className="doc-btn-primary text-sm shrink-0">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('adminPortal.addPatientBtn', 'Add Patient')}</span>
        </button>
      </div>

      <div
        className="rounded-[12px] px-4 py-2.5 text-xs font-semibold flex items-center gap-2"
        style={{ backgroundColor: 'var(--doc-amber-bg)', border: '1px solid var(--doc-amber-border)', color: 'var(--doc-amber)' }}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('adminPortal.syntheticDataNotice', 'Demo uses synthetic data. Do not enter real patient information.')}</span>
      </div>

      {createdPatient && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-4 py-3 text-sm font-semibold"
          style={{ backgroundColor: 'var(--doc-primary-tint)', border: '1.5px solid #99F6E4', color: 'var(--doc-primary)' }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t('adminPortal.patientSavedSuccess', {
                name: createdPatient.name,
                id: createdPatient.syntheticId,
                defaultValue: `Registered ${createdPatient.name} (${createdPatient.syntheticId}) in MongoDB.`,
              })}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to={`/admin/patients/${encodeURIComponent(createdPatient.id)}`}
              className="underline font-bold"
              style={{ color: 'var(--doc-primary)' }}
            >
              {t('adminPortal.viewNewPatient', 'View patient record →')}
            </Link>
            <button type="button" onClick={() => setCreatedPatient(null)} aria-label="Dismiss" className="p-0.5 rounded hover:opacity-75">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="doc-card p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--doc-text-secondary)' }}
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder={t('adminPortal.searchPatientsPlaceholder', 'Search by name, ABHA number, or ID...')}
            aria-label={t('adminPortal.searchPatientsPlaceholder', 'Search by name, ABHA number, or ID...')}
            className="w-full min-h-[42px] rounded-[9px] pl-9 pr-3 text-sm"
            style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
          />
        </div>

        <select
          aria-label="Filter by district"
          value={districtFilter}
          onChange={(e) => {
            setDistrictFilter(e.target.value);
            setPage(0);
          }}
          className="min-h-[42px] rounded-[9px] px-3 text-sm"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">
            {t('common.district')}: {t('common.all')}
          </option>
          {districtOptions.map((d) => (
            <option key={d.district} value={d.district}>
              {d.district}
            </option>
          ))}
        </select>
      </div>

      {isOfflineErr && <AdminOfflineBanner onRetry={() => void patientsQuery.refetch()} />}

      {patientsQuery.isLoading ? (
        <AdminSkeleton cards={0} rows={6} />
      ) : patientsQuery.isError && !isOfflineErr ? (
        <AdminErrorState message={(patientsQuery.error as Error)?.message} onRetry={() => void patientsQuery.refetch()} />
      ) : serverItems.length === 0 ? (
        <AdminEmptyState />
      ) : (
        <div className="doc-card overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow style={{ backgroundColor: 'var(--doc-bg)' }}>
                  <TableHead>{t('overview.patient', 'Patient')}</TableHead>
                  <TableHead>{t('overview.location', 'Location')}</TableHead>
                  <TableHead>{t('adminPortal.colAbha', 'ABHA / ID')}</TableHead>
                  <TableHead>{t('adminPortal.colGenotype', 'Genotype (Consent-Gated)')}</TableHead>
                  <TableHead>{t('adminPortal.colRisk', 'Risk Level')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {serverItems.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="min-w-[190px]">
                      <Link
                        to={`/admin/patients/${encodeURIComponent(p.id)}`}
                        className="font-heading text-sm font-bold hover:underline"
                        style={{ color: 'var(--doc-text)' }}
                      >
                        {p.name}
                      </Link>
                      <div className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                        {p.age === 1 ? '1 yr' : `${p.age} yrs`} · {p.sex}
                        {p.isPregnant ? ' · Pregnant' : ''}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold" style={{ color: 'var(--doc-text)' }}>
                        {p.village}
                      </div>
                      <div style={{ color: 'var(--doc-text-secondary)' }}>{p.phc || p.district}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                      {p.abhaId || p.provisionalId || p.syntheticId}
                    </TableCell>
                    <TableCell>
                      {p.geneticConsentGranted && p.genotype ? (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}
                        >
                          {p.genotype}
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--doc-bg)',
                            border: '1px solid var(--doc-border)',
                            color: 'var(--doc-text-secondary)',
                          }}
                        >
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {t('common.consentRequired', 'Consent required')}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor:
                            p.level === 'RED_FLAG'
                              ? '#C8102E'
                              : p.level === 'HIGH' || p.level === 'MODERATE'
                              ? 'var(--doc-amber-bg)'
                              : 'var(--doc-primary-tint)',
                          color:
                            p.level === 'RED_FLAG'
                              ? '#FFFFFF'
                              : p.level === 'HIGH' || p.level === 'MODERATE'
                              ? 'var(--doc-amber)'
                              : 'var(--doc-primary)',
                        }}
                      >
                        {p.level.replace('_', ' ')}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {patientsQuery.data && patientsQuery.data.totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 text-xs" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
              <span style={{ color: 'var(--doc-text-secondary)' }}>
                {t('common.pageOf', {
                  page: patientsQuery.data.page + 1,
                  total: patientsQuery.data.totalPages,
                })}{' '}
                · {patientsQuery.data.total} total
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-[8px] px-3 py-1.5 font-semibold disabled:opacity-45"
                  style={{ border: '1.5px solid var(--doc-border)', backgroundColor: 'var(--doc-surface)', color: 'var(--doc-text)' }}
                >
                  {t('common.previous', 'Previous')}
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= patientsQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-[8px] px-3 py-1.5 font-semibold disabled:opacity-45"
                  style={{ border: '1.5px solid var(--doc-border)', backgroundColor: 'var(--doc-surface)', color: 'var(--doc-text)' }}
                >
                  {t('common.next', 'Next')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <RegisterPatientDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreated={(saved) => {
          setCreatedPatient(saved);
          void queryClient.invalidateQueries({ queryKey: ['admin-patients'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-districts'] });
        }}
      />
    </div>
  );
}
