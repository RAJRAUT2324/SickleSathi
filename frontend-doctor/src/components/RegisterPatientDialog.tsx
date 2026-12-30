import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminApi,
  type CreatePatientPayload,
  type CreatePatientResponse,
  type DuplicateMatch,
} from '@/api/adminApi';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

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

interface RegisterPatientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (patient: CreatePatientResponse) => void;
}

export function RegisterPatientDialog({ open, onOpenChange, onCreated }: RegisterPatientDialogProps) {
  const { t } = useTranslation();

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
    enabled: open,
  });

  const districtOptions = districtsQuery.data ?? [];

  const villageOptions = useMemo(() => {
    const selected = districtOptions.find((d) => d.district === district);
    return selected ? selected.villages.map((v) => v.village) : [];
  }, [districtOptions, district]);

  useEffect(() => {
    if (!open || districtOptions.length === 0) return;
    if (!district || !districtOptions.some((d) => d.district === district)) {
      const firstDist = districtOptions[0];
      setDistrict(firstDist.district);
      setVillage(firstDist.villages[0]?.village || '');
    }
  }, [open, districtOptions, district]);

  useEffect(() => {
    if (!open || !district) return;
    if (villageOptions.length > 0 && !villageOptions.includes(village)) {
      setVillage(villageOptions[0]);
    }
  }, [open, district, villageOptions, village]);

  const householdsQuery = useQuery({
    queryKey: ['admin-households', village],
    queryFn: () => adminApi.getHouseholds(village),
    enabled: open && Boolean(village),
  });

  const ashaQuery = useQuery({
    queryKey: ['admin-asha-users', village],
    queryFn: () => adminApi.getAshaUsers(village),
    enabled: open && Boolean(village),
  });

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

  useEffect(() => {
    if (open) {
      resetForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
      onCreated(saved);
      onOpenChange(false);
      resetForm();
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
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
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
                onClick={() => onOpenChange(false)}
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
  );
}
