import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Lock, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  AdminOfflineError,
  isAppOffline,
  loadLocalDemoPatients,
  saveLocalDemoPatient,
  type AdminPatientRow,
  type DuplicateMatch,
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

const DISTRICTS = ['Amravati', 'Wardha', 'Nagpur rural', 'Chandrapur', 'Gadchiroli'];

export function AdminPatientsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [localRows, setLocalRows] = useState<AdminPatientRow[]>(() => loadLocalDemoPatients());
  const [addOpen, setAddOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Add Patient form state
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'F' | 'M' | 'O'>('F');
  const [village, setVillage] = useState('');
  const [phc, setPhc] = useState('');
  const [district, setDistrict] = useState('Amravati');
  const [phone, setPhone] = useState('');
  const [condition, setCondition] = useState('Sickle Cell');
  const [screeningResult, setScreeningResult] = useState('Pending');
  const [consentGranted, setConsentGranted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [dupMatches, setDupMatches] = useState<DuplicateMatch[]>([]);
  const [dupChecked, setDupChecked] = useState(false);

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

  // Live phonetic duplicate check via real backend POST /api/patients/check-duplicate
  useEffect(() => {
    if (!addOpen || name.trim().length < 3 || !village.trim() || !age) {
      setDupMatches([]);
      setDupChecked(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const matches = await adminApi.checkDuplicate({
          name: name.trim(),
          village: village.trim(),
          age: Number(age),
        });
        if (active) {
          setDupMatches(matches);
          setDupChecked(true);
        }
      } catch {
        if (active) setDupMatches([]);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [addOpen, name, village, age]);

  const isOfflineErr = isAppOffline() || patientsQuery.error instanceof AdminOfflineError;
  const serverItems = patientsQuery.data?.items ?? [];
  const filteredLocal = localRows.filter((r) => {
    if (districtFilter !== 'ALL' && r.district !== districtFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        r.syntheticId.toLowerCase().includes(q) ||
        r.village.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const combinedItems = page === 0 ? [...filteredLocal, ...serverItems] : serverItems;

  const resetForm = () => {
    setName('');
    setAge('');
    setSex('F');
    setVillage('');
    setPhc('');
    setDistrict('Amravati');
    setPhone('');
    setCondition('Sickle Cell');
    setScreeningResult('Pending');
    setConsentGranted(false);
    setFormError(null);
    setDupMatches([]);
    setDupChecked(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAge = Number(age);
    if (!name.trim() || !village.trim() || !phc.trim()) {
      setFormError(t('adminPortal.errRequired', 'Name, Village, and PHC are required.'));
      return;
    }
    if (!Number.isFinite(numericAge) || numericAge < 0 || numericAge > 120) {
      setFormError(t('adminPortal.errAge', 'Please enter a valid age between 0 and 120.'));
      return;
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setFormError(t('adminPortal.errPhone', 'Phone number should be 10 digits (or leave blank).'));
      return;
    }

    const created = saveLocalDemoPatient({
      name,
      age: numericAge,
      sex,
      village,
      phc,
      district,
      phone,
      condition,
      screeningResult,
      consentGranted,
    });
    setLocalRows(loadLocalDemoPatients());
    setAddOpen(false);
    resetForm();
    setToast(
      t('adminPortal.patientAddedToast', {
        id: created.syntheticId,
        defaultValue: `Saved local preview record (${created.syntheticId}). POST /api/patients pending on backend.`,
      })
    );
    window.setTimeout(() => setToast(null), 5000);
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
          onClick={() => { resetForm(); setAddOpen(true); }}
          className="doc-btn-primary text-sm shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('adminPortal.addPatientBtn', 'Add Patient')}</span>
        </button>
      </div>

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
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            placeholder={t('adminPortal.searchPatientsPlaceholder', 'Search by name, ABHA number, or ID...')}
            aria-label={t('adminPortal.searchPatientsPlaceholder', 'Search by name, ABHA number, or ID...')}
            className="w-full min-h-[42px] rounded-[9px] pl-9 pr-3 text-sm"
            style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
          />
        </div>

        <select
          aria-label="Filter by district"
          value={districtFilter}
          onChange={(e) => { setDistrictFilter(e.target.value); setPage(0); }}
          className="min-h-[42px] rounded-[9px] px-3 text-sm"
          style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
        >
          <option value="ALL">{t('common.district')}: {t('common.all')}</option>
          {DISTRICTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        {localRows.length > 0 && (
          <SyntheticPreviewBadge label={`${localRows.length} local preview`} />
        )}
      </div>

      {isOfflineErr && <AdminOfflineBanner onRetry={() => void patientsQuery.refetch()} />}

      {patientsQuery.isLoading && combinedItems.length === 0 ? (
        <AdminSkeleton cards={0} rows={6} />
      ) : patientsQuery.isError && !isOfflineErr && combinedItems.length === 0 ? (
        <AdminErrorState message={(patientsQuery.error as Error)?.message} onRetry={() => void patientsQuery.refetch()} />
      ) : combinedItems.length === 0 ? (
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
                {combinedItems.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="min-w-[190px]">
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                          {p.name}
                        </span>
                        {p.isSyntheticLocal && <SyntheticPreviewBadge label="Local" />}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                        {p.age === 1 ? '1 yr' : `${p.age} yrs`} · {p.sex}
                        {p.isPregnant ? ' · Pregnant' : ''}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold" style={{ color: 'var(--doc-text)' }}>{p.village}</div>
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
                          style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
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

      {/* Add Patient Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2">
              <span>{t('adminPortal.addPatientBtn', 'Add Patient')}</span>
              <SyntheticPreviewBadge />
            </DialogTitle>
            <DialogDescription>
              {t(
                'adminPortal.addPatientDesc',
                'Phonetic duplicate check runs live via backend API. New records save locally in browser preview until POST /api/patients is enabled.'
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--doc-safety-bg)', border: '1px solid var(--doc-safety-border)', color: '#C8102E' }}
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Phonetic Duplicate Warning (non-blocking) */}
            {dupMatches.length > 0 && (
              <div
                role="alert"
                className="rounded-[12px] p-3 text-xs space-y-1.5"
                style={{ backgroundColor: 'var(--doc-amber-bg)', border: '1.5px solid var(--doc-amber-border)', color: 'var(--doc-amber)' }}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('adminPortal.dupWarningTitle', 'Possible existing match(es) found — please verify before saving:')}</span>
                </div>
                <ul className="pl-5 list-disc space-y-0.5 font-medium">
                  {dupMatches.map((m) => (
                    <li key={m.id}>
                      {m.name} ({m.syntheticId}) · {m.village} · {m.age}y · {Math.round(m.similarity * 100)}% match
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {dupChecked && dupMatches.length === 0 && (
              <p className="text-[11px] font-semibold" style={{ color: 'var(--doc-primary)' }}>
                {t('adminPortal.noDupFound', 'No phonetic duplicates detected in this village/age band.')}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.fName', 'Full Name *')}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sunita Gavhane"
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('common.age', 'Age')} *
                </label>
                <input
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
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('common.sex', 'Sex')}
                </label>
                <select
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
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('common.district', 'District')}
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                >
                  {DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('common.village', 'Village')} *
                </label>
                <input
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder="e.g., Chikhaldara"
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('common.phc', 'PHC')} *
                </label>
                <input
                  required
                  value={phc}
                  onChange={(e) => setPhc(e.target.value)}
                  placeholder="e.g., Chikhaldara PHC"
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.fPhone', 'Phone (optional)')}
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.fCondition', 'Pathway / Condition')}
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                >
                  <option>Sickle Cell</option>
                  <option>Maternal / Pregnancy</option>
                  <option>Child Nutrition</option>
                  <option>Fever / Outbreak</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
                  {t('adminPortal.fScreening', 'Screening Result')}
                </label>
                <select
                  value={screeningResult}
                  onChange={(e) => setScreeningResult(e.target.value)}
                  className="w-full min-h-[40px] rounded-[9px] px-3 text-sm"
                  style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                >
                  <option>Pending</option>
                  <option>AA</option>
                  <option>AS</option>
                  <option>SS</option>
                  <option>SC</option>
                  <option>Sbeta0</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs font-medium cursor-pointer pt-1" style={{ color: 'var(--doc-text)' }}>
              <input
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => setConsentGranted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-teal-700"
              />
              <span>
                {t(
                  'adminPortal.fConsent',
                  'GENETIC_RESULTS consent obtained (without this, screening genotype remains masked).'
                )}
              </span>
            </label>

            <DialogFooter className="pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="min-h-[40px] rounded-[9px] px-4 text-sm font-semibold"
                style={{ border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button type="submit" className="doc-btn-primary text-sm">
                {t('adminPortal.savePatientBtn', 'Save Preview Record')}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
