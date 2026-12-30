import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Lock, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  type CreatePatientPayload,
  type CreatePatientResponse,
  type DuplicateMatch,
} from '@/api/adminApi';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminOfflineBanner,
  AdminSkeleton,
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

type GenotypeOption = 'SS' | 'SC' | 'Sbeta0' | 'Carrier' | 'Unknown';
type HouseholdMode = 'NONE' | 'EXISTING' | 'NEW';

const AADHAAR_REGEX = /(?<![\d-])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?![\d-])/;
const PHONE_REGEX = /^\d{10}$/;
const GENOTYPE_OPTIONS: GenotypeOption[] = ['SS', 'SC', 'Sbeta0', 'Carrier', 'Unknown'];

function containsAadhaarLikeNumber(value: string): boolean {
  if (!value || !value.trim()) return false;
  const trimmed = value.trim();
  if (AADHAAR_REGEX.test(trimmed)) return true;
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length === 12 && /^[\d\s-]+$/.test(trimmed);
}

export function AdminPatientsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<CreatePatientResponse | null>(null);

  // Registration form state
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'F' | 'M' | 'O'>('F');
  const [district, setDistrict] = useState('');
  const [village, setVillage] = useState('');
  const [phone, setPhone] = useState('');
  const [genotype, setGenotype] = useState<GenotypeOption>('Unknown');
  const [onHydroxyurea, setOnHydroxyurea] = useState(false);
  const [isPregnant, setIsPregnant] = useState(false);
  const [priorCrises12m, setPriorCrises12m] = useState('0');
  const [lastVisitDate, setLastVisitDate] = useState('');
  const [abhaId, setAbhaId] = useState('');
  const [provisionalId, setProvisionalId] = useState('');
  const [householdMode, setHouseholdMode] = useState<HouseholdMode>('NONE');
  const [householdId, setHouseholdId] = useState('');
  const [newHouseholdHead, setNewHouseholdHead] = useState('');
  const [assignedAsha, setAssignedAsha] = useState('');
  const [careConsentGranted, setCareConsentGranted] = useState(false);
  const [geneticConsentGranted, setGeneticConsentGranted] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dupMatches, setDupMatches] = useState<DuplicateMatch[] | null>(null);
  const [pendingPayload, setPendingPayload] = useState<CreatePatientPayload | null>(null);

  const districtsQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => adminApi.getDistricts(),
  });

  const districtOptions = districtsQuery.data ?? [];

  const villageOptions = useMemo(() => {
    const selected = districtOptions.find((d) => d.district === district);
    return selected ? selected.villages.map((v) => v.village) : [];
  }, [districtOptions, district]);

  // Keep dependent district/village initialized once GET /api/districts loads
  useEffect(() => {
    if (!addOpen || districtOptions.length === 0) return;
    if (!district || !districtOptions.some((d) => d.district === district)) {
      const firstDist = districtOptions[0];
      setDistrict(firstDist.district);
      setVillage(firstDist.villages[0]?.village || '');
    }
  }, [addOpen, districtOptions, district]);

  useEffect(() => {
    if (!addOpen || !district) return;
    if (villageOptions.length > 0 && !villageOptions.includes(village)) {
      setVillage(villageOptions[0]);
    }
  }, [addOpen, district, villageOptions, village]);

  const householdsQuery = useQuery({
    queryKey: ['admin-households', village],
    queryFn: () => adminApi.getHouseholds(village),
    enabled: addOpen && Boolean(village),
  });

  const ashaQuery = useQuery({
    queryKey: ['admin-asha-users', village],
    queryFn: () => adminApi.getAshaUsers(village),
    enabled: addOpen && Boolean(village),
  });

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
  const todayIso = new Date().toISOString().slice(0, 10);

  const resetForm = () => {
    const firstDist = districtOptions[0];
    setName('');
    setAge('');
    setSex('F');
    setDistrict(firstDist?.district || '');
    setVillage(firstDist?.villages[0]?.village || '');
    setPhone('');
    setGenotype('Unknown');
    setOnHydroxyurea(false);
    setIsPregnant(false);
    setPriorCrises12m('0');
    setLastVisitDate('');
    setAbhaId('');
    setProvisionalId('');
    setHouseholdMode('NONE');
    setHouseholdId('');
    setNewHouseholdHead('');
    setAssignedAsha('');
    setCareConsentGranted(false);
    setGeneticConsentGranted(false);
    setFormError(null);
    setDupMatches(null);
    setPendingPayload(null);
  };

  const buildAndValidatePayload = (): CreatePatientPayload | null => {
    const fieldsToCheck = [
      name,
      district,
      village,
      phone,
      abhaId,
      provisionalId,
      newHouseholdHead,
      assignedAsha,
    ];
    if (fieldsToCheck.some((val) => containsAadhaarLikeNumber(val))) {
      setFormError(
        t(
          'adminPortal.errAadhaar',
          'Possible 12-digit Aadhaar number detected. Demo uses synthetic data — do not enter real Aadhaar numbers.'
        )
      );
      return null;
    }

    if (name.trim().length < 2 || name.trim().length > 100) {
      setFormError(t('adminPortal.errNameLength', 'Full name must be between 2 and 100 characters.'));
      return null;
    }

    const numericAge = Number(age);
    if (age.trim() === '' || !Number.isFinite(numericAge) || numericAge < 0 || numericAge > 120) {
      setFormError(t('adminPortal.errAge', 'Please enter a valid age between 0 and 120.'));
      return null;
    }

    if (!district.trim() || !village.trim()) {
      setFormError(t('adminPortal.errLocation', 'Please select both district and village.'));
      return null;
    }

    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      setFormError(t('adminPortal.errPhone', 'Phone number should be 10 digits (or leave blank).'));
      return null;
    }

    const numericCrises = Number(priorCrises12m || '0');
    if (!Number.isInteger(numericCrises) || numericCrises < 0 || numericCrises > 50) {
      setFormError(t('adminPortal.errCrises', 'Prior crises in 12 months must be a whole number from 0 to 50.'));
      return null;
    }

    if (lastVisitDate && lastVisitDate > todayIso) {
      setFormError(t('adminPortal.errFutureDate', 'Last visit date cannot be in the future.'));
      return null;
    }

    if (householdMode === 'EXISTING' && !householdId) {
      setFormError(t('adminPortal.errHouseholdSelect', 'Please choose an existing household or switch option.'));
      return null;
    }

    if (householdMode === 'NEW' && newHouseholdHead.trim().length < 2) {
      setFormError(t('adminPortal.errHouseholdHead', 'Please enter the new household head name.'));
      return null;
    }

    if (!careConsentGranted) {
      setFormError(t('adminPortal.errCareConsent', 'Care-record consent is required before registering a patient.'));
      return null;
    }

    return {
      name: name.trim(),
      age: numericAge,
      sex,
      district: district.trim(),
      village: village.trim(),
      phone: phone.trim() || undefined,
      genotype,
      onHydroxyurea,
      isPregnant,
      priorCrises12m: numericCrises,
      lastVisitDate: lastVisitDate || undefined,
      abhaId: abhaId.trim() || undefined,
      provisionalId: provisionalId.trim() || undefined,
      householdId: householdMode === 'EXISTING' ? householdId : undefined,
      newHousehold:
        householdMode === 'NEW'
          ? {
              headName: newHouseholdHead.trim(),
              village: village.trim(),
              district: district.trim(),
            }
          : undefined,
      assignedAsha: assignedAsha.trim() || undefined,
      phc: `${village.trim()} PHC`,
      careConsentGranted: true,
      geneticConsentGranted,
    };
  };

  const commitPatient = async (payload: CreatePatientPayload) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const saved = await adminApi.createPatient(payload);
      setCreatedPatient(saved);
      setAddOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['admin-patients'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-districts'] });
    } catch (err) {
      setFormError((err as Error)?.message || t('adminPortal.errSaveFailed', 'Unable to save patient record.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload = buildAndValidatePayload();
    if (!payload) return;

    setSubmitting(true);
    try {
      const matches = await adminApi.checkDuplicate({
        name: payload.name,
        village: payload.village,
        age: payload.age,
      });
      if (matches.length > 0) {
        setDupMatches(matches);
        setPendingPayload(payload);
        setSubmitting(false);
        return;
      }
    } catch {
      // Proceed to save if duplicate endpoint temporarily fails; server still validates
    }

    await commitPatient(payload);
  };

  const handleContinueAfterDuplicate = async () => {
    if (!pendingPayload) return;
    setDupMatches(null);
    await commitPatient(pendingPayload);
  };

  const handleCancelDuplicate = () => {
    setDupMatches(null);
    setPendingPayload(null);
  };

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

        <button
          type="button"
          onClick={() => {
            resetForm();
            setAddOpen(true);
          }}
          className="doc-btn-primary text-sm shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('adminPortal.addPatientBtn', 'Add Patient')}</span>
        </button>
      </div>

      {/* Mandatory synthetic-data banner */}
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
            <button
              type="button"
              onClick={() => setCreatedPatient(null)}
              aria-label="Dismiss"
              className="p-0.5 rounded hover:opacity-75"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Search & District Filter */}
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

      {/* Register Patient Dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) {
            setDupMatches(null);
            setPendingPayload(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('adminPortal.addPatientBtn', 'Add Patient')}</DialogTitle>
            <DialogDescription>
              {t(
                'adminPortal.addPatientDesc',
                'Register a synthetic patient record directly to MongoDB. Duplicate check runs before saving.'
              )}
            </DialogDescription>
          </DialogHeader>

          <div
            className="rounded-[10px] px-3 py-2 text-[11px] font-semibold flex items-center gap-2"
            style={{ backgroundColor: 'var(--doc-amber-bg)', border: '1px solid var(--doc-amber-border)', color: 'var(--doc-amber)' }}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('adminPortal.syntheticDataNotice', 'Demo uses synthetic data. Do not enter real patient information.')}</span>
          </div>

          {dupMatches && dupMatches.length > 0 ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-[12px] p-4 text-xs space-y-2"
                style={{ backgroundColor: 'var(--doc-amber-bg)', border: '1.5px solid var(--doc-amber-border)', color: 'var(--doc-amber)' }}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('adminPortal.dupWarningTitle', 'Possible duplicate patient(s) found')}</span>
                </div>
                <p>{t('adminPortal.dupPromptDesc', 'Review matches below. Continue only if this is a different person.')}</p>
                <ul className="pl-5 list-disc space-y-1 font-semibold">
                  {dupMatches.map((m) => (
                    <li key={m.id}>
                      {m.name} ({m.syntheticId}) · {m.village} · {m.age}y · {Math.round(m.similarity * 100)}% match
                    </li>
                  ))}
                </ul>
              </div>

              <DialogFooter>
                <button
                  type="button"
                  onClick={handleCancelDuplicate}
                  disabled={submitting}
                  className="min-h-[40px] rounded-[9px] px-4 text-sm font-semibold"
                  style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleContinueAfterDuplicate()}
                  disabled={submitting}
                  className="doc-btn-primary text-sm"
                >
                  {submitting ? t('adminPortal.savingBtn', 'Saving...') : t('adminPortal.continueSaveBtn', 'Continue & Save')}
                </button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--doc-safety-bg)', border: '1px solid var(--doc-safety-border)', color: '#C8102E' }}
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-name">
                    {t('adminPortal.fName', 'Full Name *')}
                  </label>
                  <input
                    id="reg-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Sunita Gavhane"
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-age">
                    {t('common.age', 'Age')} *
                  </label>
                  <input
                    id="reg-age"
                    required
                    type="number"
                    min={0}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-sex">
                    {t('common.sex', 'Sex')} *
                  </label>
                  <select
                    id="reg-sex"
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'F' | 'M' | 'O')}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    <option value="F">{t('common.female', 'Female')}</option>
                    <option value="M">{t('common.male', 'Male')}</option>
                    <option value="O">{t('common.other', 'Other')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-district">
                    {t('common.district', 'District')} *
                  </label>
                  <select
                    id="reg-district"
                    value={district}
                    onChange={(e) => {
                      const nextDist = e.target.value;
                      setDistrict(nextDist);
                      const found = districtOptions.find((d) => d.district === nextDist);
                      setVillage(found?.villages[0]?.village || '');
                      setHouseholdId('');
                      setAssignedAsha('');
                    }}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    {districtOptions.map((d) => (
                      <option key={d.district} value={d.district}>
                        {d.district}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-village">
                    {t('common.village', 'Village')} *
                  </label>
                  <select
                    id="reg-village"
                    value={village}
                    onChange={(e) => {
                      setVillage(e.target.value);
                      setHouseholdId('');
                      setAssignedAsha('');
                    }}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    {villageOptions.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-phone">
                    {t('adminPortal.fPhone', 'Phone (optional)')}
                  </label>
                  <input
                    id="reg-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-genotype">
                    {t('adminPortal.fGenotype', 'Genotype *')}
                  </label>
                  <select
                    id="reg-genotype"
                    value={genotype}
                    onChange={(e) => setGenotype(e.target.value as GenotypeOption)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    {GENOTYPE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-crises">
                    {t('adminPortal.fPriorCrises', 'Prior Crises (12 months)')}
                  </label>
                  <input
                    id="reg-crises"
                    type="number"
                    min={0}
                    max={50}
                    value={priorCrises12m}
                    onChange={(e) => setPriorCrises12m(e.target.value)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-last-visit">
                    {t('adminPortal.fLastVisit', 'Last Visit Date (optional)')}
                  </label>
                  <input
                    id="reg-last-visit"
                    type="date"
                    max={todayIso}
                    value={lastVisitDate}
                    onChange={(e) => setLastVisitDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-abha">
                    {t('adminPortal.fAbha', 'ABHA ID (optional, 14 digits)')}
                  </label>
                  <input
                    id="reg-abha"
                    value={abhaId}
                    onChange={(e) => setAbhaId(e.target.value)}
                    placeholder="91-XXXX-XXXX-XXXX"
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-prov">
                    {t('adminPortal.fProvisional', 'Provisional ID (auto-generated if blank)')}
                  </label>
                  <input
                    id="reg-prov"
                    value={provisionalId}
                    onChange={(e) => setProvisionalId(e.target.value)}
                    placeholder="Auto-generated if left blank"
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-asha">
                    {t('adminPortal.fAssignedAsha', 'Assigned ASHA (by village)')}
                  </label>
                  <select
                    id="reg-asha"
                    value={assignedAsha}
                    onChange={(e) => setAssignedAsha(e.target.value)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    <option value="">{t('adminPortal.unassignedOption', '— Unassigned / default —')}</option>
                    {(ashaQuery.data ?? []).map((u) => (
                      <option key={u.id} value={u.username}>
                        {u.name} ({u.username})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="reg-hh-mode">
                    {t('adminPortal.fHousehold', 'Household')}
                  </label>
                  <select
                    id="reg-hh-mode"
                    value={householdMode}
                    onChange={(e) => setHouseholdMode(e.target.value as HouseholdMode)}
                    className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    <option value="NONE">{t('adminPortal.hhNone', 'None / assign later')}</option>
                    <option value="EXISTING">{t('adminPortal.hhExisting', 'Select existing household')}</option>
                    <option value="NEW">{t('adminPortal.hhNew', 'Create new household')}</option>
                  </select>
                </div>

                {householdMode === 'EXISTING' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1" htmlFor="reg-hh-existing">
                      {t('adminPortal.fHouseholdExisting', 'Existing Household *')}
                    </label>
                    <select
                      id="reg-hh-existing"
                      value={householdId}
                      onChange={(e) => setHouseholdId(e.target.value)}
                      className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                      style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                    >
                      <option value="">{t('adminPortal.chooseHousehold', 'Select household...')}</option>
                      {(householdsQuery.data ?? []).map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.headName || h.id} · {h.village}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {householdMode === 'NEW' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1" htmlFor="reg-hh-head">
                      {t('adminPortal.fHouseholdHead', 'New Household Head Name *')}
                    </label>
                    <input
                      id="reg-hh-head"
                      value={newHouseholdHead}
                      onChange={(e) => setNewHouseholdHead(e.target.value)}
                      placeholder="e.g., Ramesh Gavhane"
                      className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                      style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                    />
                  </div>
                )}

                <div className="flex items-center gap-6 sm:col-span-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onHydroxyurea}
                      onChange={(e) => setOnHydroxyurea(e.target.checked)}
                      className="h-4 w-4 accent-teal-700"
                    />
                    <span>{t('adminPortal.fHydroxyurea', 'On Hydroxyurea')}</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPregnant}
                      onChange={(e) => setIsPregnant(e.target.checked)}
                      className="h-4 w-4 accent-teal-700"
                    />
                    <span>{t('adminPortal.fPregnant', 'Pregnant (SCD context)')}</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                <label className="flex items-start gap-2.5 text-xs font-semibold cursor-pointer" style={{ color: 'var(--doc-text)' }}>
                  <input
                    type="checkbox"
                    checked={careConsentGranted}
                    onChange={(e) => setCareConsentGranted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-teal-700"
                  />
                  <span>
                    {t(
                      'adminPortal.fCareConsent',
                      'Care-record consent obtained (required to register and track care continuity). *'
                    )}
                  </span>
                </label>

                <label className="flex items-start gap-2.5 text-xs font-medium cursor-pointer" style={{ color: 'var(--doc-text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={geneticConsentGranted}
                    onChange={(e) => setGeneticConsentGranted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-teal-700"
                  />
                  <span>
                    {t(
                      'adminPortal.fConsent',
                      'GENETIC_RESULTS consent obtained (optional — without this, genotype remains masked).'
                    )}
                  </span>
                </label>
              </div>

              <DialogFooter className="pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  disabled={submitting}
                  className="min-h-[40px] rounded-[9px] px-4 text-sm font-semibold"
                  style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="doc-btn-primary text-sm">
                  {submitting ? t('adminPortal.savingBtn', 'Saving...') : t('adminPortal.savePatientBtn', 'Register Patient')}
                </button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
