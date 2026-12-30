import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Lock,
  MessageSquare,
  Search,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getAuthToken } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface TeleConsultRow {
  id: string;
  patientId: string;
  submittedBy: string;
  symptomsSummary: string;
  vitalsSnapshot?: Record<string, unknown>;
  voiceNoteText?: string;
  doctorAdvice?: string;
  doctorNotes?: string;
  status: string;
  createdAt: string;
}

interface PreConsultCard {
  patientId: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  bloodGroup?: string;
  genotype?: string | null;
  genotypeConsent: boolean;
  malnutritionStatus?: string;
  muacCm?: number;
  isPregnant: boolean;
  trimester?: number;
  allergies: string[];
  activeMedications: string[];
  vitalsTrend: Array<Record<string, unknown>>;
  lastAshaNote?: string;
  openTasks: Array<{ id: string; title?: string; type?: string; dueDate?: string; status?: string }>;
  disclaimer: string;
}

interface CounselingPatientOption {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  phc?: string;
  genotype?: string | null;
  geneticConsentGranted: boolean;
  abhaId?: string | null;
  provisionalId?: string | null;
}

function mapGenotypeToStatus(genotype?: string | null): 'NORMAL' | 'CARRIER' | 'DISEASE' | null {
  if (!genotype) return null;
  const g = genotype.trim().toUpperCase();
  if (g === 'AA' || g === 'NORMAL') return 'NORMAL';
  if (g === 'AS' || g === 'AC' || g === 'CARRIER' || g === 'TRAIT') return 'CARRIER';
  if (g === 'SS' || g === 'SC' || g === 'SBETA0' || g === 'Sβ0' || g === 'SB0' || g === 'DISEASE') return 'DISEASE';
  return null;
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

function PartnerPicker({
  label,
  selected,
  excludeId,
  status,
  consent,
  onSelect,
  onClear,
  onStatusChange,
  onConsentChange,
  consentLabel,
}: {
  label: string;
  selected: CounselingPatientOption | null;
  excludeId?: string;
  status: string;
  consent: boolean;
  onSelect: (p: CounselingPatientOption) => void;
  onClear: () => void;
  onStatusChange: (val: string) => void;
  onConsentChange: (checked: boolean) => void;
  consentLabel: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<CounselingPatientOption[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(null);
      try {
        const qs = new URLSearchParams({
          scope: 'ALL_DISTRICTS',
          sort: 'name',
          page: '0',
          size: '8',
        });
        if (query.trim()) qs.set('q', query.trim());
        const res = await fetch(`${API_BASE}/patients?${qs.toString()}`, {
          headers: authHeaders(),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { items?: CounselingPatientOption[] };
        if (active) setResults(json.items ?? []);
      } catch {
        if (active) {
          setResults([]);
          setSearchError(t('counseling.searchError', 'Could not search patient database.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, t]);

  const mappedStatus = selected?.geneticConsentGranted ? mapGenotypeToStatus(selected.genotype) : null;
  const ageText = (age: number) =>
    age === 1 ? t('overview.ageSingular', '1 yr') : t('overview.agePlural', '{{count}} yrs', { count: age });

  return (
    <div
      className="rounded-[16px] p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--doc-surface)',
        border: '1.5px solid var(--doc-border)',
        boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
          {label}
        </p>
        {selected && (
          <button
            type="button"
            onClick={() => {
              onClear();
              setQuery('');
            }}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--doc-bg)',
              border: '1px solid var(--doc-border)',
              color: 'var(--doc-text-secondary)',
            }}
          >
            <X className="h-3 w-3" aria-hidden="true" />
            {t('counseling.clearPartner', 'Clear')}
          </button>
        )}
      </div>

      {/* Database lookup by Name or ABHA number */}
      {!selected ? (
        <div className="relative">
          <label className="block text-[11px] font-bold uppercase tracking-wide mb-1.5" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('counseling.lookupLabel', 'Select from database (Name or ABHA ID)')}
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--doc-text-secondary)' }}
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder={t('counseling.searchPlaceholder', 'Type name, ABHA number, or ID...')}
              aria-label={t('counseling.searchPlaceholder', 'Type name, ABHA number, or ID...')}
              className="w-full min-h-[42px] rounded-[10px] pl-9 pr-8 text-sm"
              style={{
                backgroundColor: 'var(--doc-bg)',
                border: '1.5px solid var(--doc-border)',
                color: 'var(--doc-text)',
              }}
            />
            {open && (
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('common.close', 'Close')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
                style={{ color: 'var(--doc-text-secondary)' }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {open && (
            <div
              className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-[12px] p-1.5 shadow-lg"
              style={{
                backgroundColor: 'var(--doc-surface)',
                border: '1.5px solid var(--doc-border)',
              }}
            >
              {loading ? (
                <p className="px-3 py-3 text-xs text-center" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('common.loading', 'Loading...')}
                </p>
              ) : searchError ? (
                <p className="px-3 py-3 text-xs text-center" style={{ color: 'var(--doc-safety)' }}>
                  {searchError}
                </p>
              ) : results.length === 0 ? (
                <p className="px-3 py-3 text-xs text-center" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('counseling.noMatches', 'No matching patients found. Try name or ABHA number.')}
                </p>
              ) : (
                <ul className="space-y-1">
                  {results.map((p) => {
                    const isSamePartner = Boolean(excludeId && p.id === excludeId);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          disabled={isSamePartner}
                          onClick={() => {
                            onSelect(p);
                            setOpen(false);
                            setQuery('');
                          }}
                          className="w-full rounded-[9px] px-3 py-2 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: 'transparent',
                            color: 'var(--doc-text)',
                          }}
                          onMouseEnter={(e) => {
                            if (!isSamePartner) e.currentTarget.style.backgroundColor = 'var(--doc-primary-tint)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm truncate">{p.name}</span>
                            {p.geneticConsentGranted && p.genotype ? (
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0"
                                style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}
                              >
                                {p.genotype}
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0"
                                style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
                              >
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                {t('counseling.consentShort', 'Masked')}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] flex flex-wrap gap-x-2" style={{ color: 'var(--doc-text-secondary)' }}>
                            <span>{ageText(p.age)} · {p.sex}</span>
                            <span>{p.village}, {p.district}</span>
                            {p.abhaId ? (
                              <span className="font-mono">{t('counseling.abhaPrefix', 'ABHA')}: {p.abhaId}</span>
                            ) : (
                              <span className="font-mono">{p.syntheticId}</span>
                            )}
                            {isSamePartner && (
                              <span className="font-semibold" style={{ color: 'var(--doc-amber)' }}>
                                ({t('counseling.alreadySelected', 'Selected as other partner')})
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-[12px] p-3.5 space-y-1.5"
          style={{ backgroundColor: 'var(--doc-primary-tint)', border: '1px solid #99F6E4' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
              {selected.name}
            </span>
            {selected.geneticConsentGranted && selected.genotype ? (
              <Badge variant="primary">{selected.genotype}</Badge>
            ) : (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--doc-surface)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                {t('common.consentHidden')}
              </span>
            )}
          </div>
          <p className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
            {ageText(selected.age)} · {selected.sex} · {selected.village}, {selected.district}
          </p>
          <p className="font-mono text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
            {selected.syntheticId}
            {selected.abhaId ? ` · ABHA: ${selected.abhaId}` : selected.provisionalId ? ` · ID: ${selected.provisionalId}` : ''}
          </p>
          {mappedStatus ? (
            <p className="text-[11px] font-semibold" style={{ color: 'var(--doc-primary)' }}>
              {t('counseling.autoFilledHint', 'Status auto-filled from consented record. Confirm explicit counseling consent below.')}
            </p>
          ) : (
            <p className="text-[11px]" style={{ color: 'var(--doc-amber)' }}>
              {t('counseling.maskedHint', 'Genotype hidden without record consent. Select status manually if verified offline.')}
            </p>
          )}
        </div>
      )}

      {/* Carrier Status Dropdown */}
      <div className="space-y-1">
        <label className="block text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
          {t('counseling.statusLabel', 'Carrier / Genotype Status')}
        </label>
        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="w-full min-h-[42px] rounded-[10px] px-3 text-sm"
          style={{
            backgroundColor: 'var(--doc-surface)',
            border: '1.5px solid var(--doc-border)',
            color: 'var(--doc-text)',
          }}
        >
          <option value="NORMAL">{t('counseling.normal', 'Normal (AA)')}</option>
          <option value="CARRIER">{t('counseling.carrier', 'Carrier / Trait (AS)')}</option>
          <option value="DISEASE">{t('counseling.disease', 'Disease (SS / SC / Sβ0)')}</option>
        </select>
      </div>

      {/* Explicit Consent Toggle */}
      <label className="flex items-center gap-2 text-sm cursor-pointer pt-1" style={{ color: 'var(--doc-text)' }}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => onConsentChange(e.target.checked)}
          className="h-4 w-4 accent-teal-700"
        />
        <span>{consentLabel}</span>
      </label>
    </div>
  );
}

export function DoctorWorkspacePage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'counseling' ? 'counseling' : 'triage';

  const [consults, setConsults] = useState<TeleConsultRow[]>([]);
  const [selected, setSelected] = useState<TeleConsultRow | null>(null);
  const [preConsult, setPreConsult] = useState<PreConsultCard | null>(null);
  const [advice, setAdvice] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Carrier compatibility state
  const [partnerA, setPartnerA] = useState<CounselingPatientOption | null>(null);
  const [partnerB, setPartnerB] = useState<CounselingPatientOption | null>(null);
  const [status1, setStatus1] = useState('CARRIER');
  const [status2, setStatus2] = useState('CARRIER');
  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [referred, setReferred] = useState(false);

  const loadConsults = async () => {
    try {
      const res = await fetch(`${API_BASE}/tele-consults`, { headers: authHeaders() });
      if (res.ok) {
        const list = (await res.json()) as TeleConsultRow[];
        // Sort waiting first (urgency order), then reviewed
        const sorted = [...list].sort((a, b) => {
          const rank = (s: string) => (s === 'WAITING' ? 0 : s === 'REFERRED' ? 1 : 2);
          return rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt);
        });
        setConsults(sorted);
        if (sorted.length > 0 && !selected) {
          void selectConsult(sorted[0]);
        }
      }
    } catch {
      setFeedback({ type: 'err', text: t('doctorWs.loadError', 'Unable to load tele-triage queue.') });
    }
  };

  const selectConsult = async (tc: TeleConsultRow) => {
    setSelected(tc);
    setAdvice(tc.doctorAdvice || '');
    setNotes(tc.doctorNotes || '');
    try {
      const res = await fetch(`${API_BASE}/patients/${encodeURIComponent(tc.patientId)}/preconsult`, {
        headers: authHeaders(),
      });
      if (res.ok) setPreConsult(await res.json());
      else setPreConsult(null);
    } catch {
      setPreConsult(null);
    }
  };

  useEffect(() => {
    void loadConsults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitReview = async (status: 'REVIEWED' | 'REFERRED') => {
    if (!selected) return;
    const res = await fetch(`${API_BASE}/tele-consults/${selected.id}/review`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ doctorAdvice: advice, doctorNotes: notes, status }),
    });
    if (res.ok) {
      setFeedback({ type: 'ok', text: t('doctorWs.reviewSaved', 'Tele-consult marked {{status}}.', { status }) });
      void loadConsults();
    } else {
      setFeedback({ type: 'err', text: t('doctorWs.reviewError', 'Could not save review.') });
    }
  };

  const probs = useMemo(() => {
    if (!consent1 || !consent2) return null;
    const pair = [status1, status2].sort().join('x');
    const table: Record<string, { disease: number; carrier: number; normal: number }> = {
      'CARRIERxCARRIER': { disease: 25, carrier: 50, normal: 25 },
      'CARRIERxDISEASE': { disease: 50, carrier: 50, normal: 0 },
      'DISEASExDISEASE': { disease: 100, carrier: 0, normal: 0 },
      'DISEASExNORMAL': { disease: 0, carrier: 100, normal: 0 },
      'CARRIERxNORMAL': { disease: 0, carrier: 50, normal: 50 },
      'NORMALxNORMAL': { disease: 0, carrier: 0, normal: 100 },
    };
    return table[pair] || { disease: 0, carrier: 0, normal: 100 };
  }, [consent1, consent2, status1, status2]);

  const vitalsChart = (preConsult?.vitalsTrend || [])
    .map((r) => ({
      date: String(r.date || '').slice(5),
      bp: r.bpSystolic ? Number(r.bpSystolic) : undefined,
      spo2: r.spo2 ? Number(r.spo2) : undefined,
    }))
    .reverse();

  const ageLabel = (age: number) =>
    age === 1 ? t('overview.ageSingular', '1 yr') : t('overview.agePlural', '{{count}} yrs', { count: age });

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="ss-heading-accent font-heading text-2xl font-bold text-ink">
            {activeTab === 'counseling'
              ? t('doctorWs.counselingTitle', 'Premarital Carrier Counseling')
              : t('doctorWs.triageTitle', 'Waiting Requests')}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {activeTab === 'counseling'
              ? t('doctorWs.counselingSub', 'Consent-gated probability guidance with clear talking points.')
              : t('doctorWs.triageSub', 'Patient check-ins sent by ASHA workers with quick summary and advice panel.')}
          </p>
        </div>

        <div className="inline-flex rounded-control border border-border bg-white p-0.5 shadow-card w-fit">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'triage' })}
            className={`ss-transition inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'triage' ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Stethoscope className="h-3.5 w-3.5" />
            {t('tabs.waitingRequests', 'Waiting Requests')}
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'counseling' })}
            className={`ss-transition inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold ${
              activeTab === 'counseling' ? 'bg-brand text-white' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            {t('tabs.carrierCounseling', 'Carrier Counseling')}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-card border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-risk-low-border bg-risk-low-bg text-risk-low'
              : 'border-risk-redflag-border bg-risk-redflag-bg text-risk-redflag'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {activeTab === 'triage' ? (
        <div className="space-y-5">
          {/* HERO: 5-Second Pre-Consult Card (2-column clean grid) */}
          {preConsult && (
            <Card className="p-5 sm:p-6 border-l-4 border-l-brand">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Identity, Badges, Allergies, Active Meds */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: '#0F766E' }}>
                        {t('preconsult.heroEyebrow', 'Quick Summary')}
                      </p>
                      <h2 className="mt-1 font-heading text-2xl font-bold text-ink">{preConsult.name}</h2>
                      <p className="text-sm text-ink-secondary">
                        {preConsult.syntheticId} · {ageLabel(preConsult.age)} · {preConsult.sex} · {preConsult.village}, {preConsult.district}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">
                      {t('preconsult.bloodGroup', 'Blood')}: {preConsult.bloodGroup || '—'}
                    </Badge>
                    {preConsult.genotypeConsent && preConsult.genotype ? (
                      <Badge variant="primary">{preConsult.genotype}</Badge>
                    ) : (
                      <Badge variant="outline">
                        <Lock className="h-3 w-3" />
                        {t('common.consentRequired')}
                      </Badge>
                    )}
                    {preConsult.isPregnant && (
                      <Badge variant="high">
                        {t('common.pregnant')} · T{preConsult.trimester || '?'}
                      </Badge>
                    )}
                    {preConsult.malnutritionStatus && preConsult.malnutritionStatus !== 'NORMAL' && (
                      <Badge variant={preConsult.malnutritionStatus === 'SAM' ? 'redFlag' : 'moderate'}>
                        {preConsult.malnutritionStatus} ({preConsult.muacCm} cm)
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                        {t('preconsult.allergies', 'Allergies')}
                      </p>
                      <p className="mt-1 text-sm font-medium text-ink">
                        {preConsult.allergies.length ? preConsult.allergies.join(', ') : t('preconsult.noneRecorded', 'None recorded')}
                      </p>
                    </div>
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                        {t('preconsult.activeMeds', 'Active Meds (names only)')}
                      </p>
                      <p className="mt-1 text-sm font-medium text-ink">
                        {preConsult.activeMedications.length
                          ? preConsult.activeMedications.join(', ')
                          : t('preconsult.noneRecorded', 'None recorded')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Column: Vitals Trend, Last ASHA Note, Open Tasks */}
                <div className="lg:col-span-6 space-y-3 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary mb-1.5">
                      {t('preconsult.vitalsTrend', 'Vitals Trend')}
                    </p>
                    {vitalsChart.length === 0 ? (
                      <div className="rounded-control border border-border bg-surface py-6 text-center text-xs text-ink-secondary">
                        {t('preconsult.noVitals', 'No structured vitals trend logged yet.')}
                      </div>
                    ) : (
                      <div className="h-28 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={vitalsChart}>
                            <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} width={30} />
                            <Tooltip />
                            <Line type="monotone" dataKey="bp" stroke="#B91C1C" strokeWidth={2} dot={{ r: 3 }} name="BP Sys" />
                            <Line type="monotone" dataKey="spo2" stroke="#0F766E" strokeWidth={1.75} dot={{ r: 2 }} name="SpO2" />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  {preConsult.lastAshaNote && (
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                        {t('preconsult.lastAshaNote', 'Last ASHA Note')}
                      </p>
                      <p className="mt-1 text-xs text-ink leading-relaxed">{preConsult.lastAshaNote}</p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-secondary">
                      {t('preconsult.openTasks', 'Open Tasks')}: <strong className="text-ink">{preConsult.openTasks.length}</strong>
                    </span>
                    <span className="text-[11px] text-ink-secondary">{preConsult.disclaimer}</span>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Split-Pane Async Tele-Triage Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-ink-secondary flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 text-brand" />
                  {t('doctorWs.queueLabel', 'Waiting Queue')} ({consults.length})
                </h2>
              </div>
              {consults.length === 0 ? (
                <Card className="p-6 text-center text-sm text-ink-secondary">
                  {t('doctorWs.noConsults', 'No pending tele-consult submissions.')}
                </Card>
              ) : (
                consults.map((tc) => {
                  const active = selected?.id === tc.id;
                  return (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => void selectConsult(tc)}
                      className={`ss-transition w-full text-left rounded-card border p-4 space-y-1.5 ${
                        active
                          ? 'border-brand bg-brand-tint/50 shadow-card'
                          : 'border-border bg-white hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={tc.status === 'WAITING' ? 'high' : tc.status === 'REFERRED' ? 'moderate' : 'low'}>
                          {tc.status}
                        </Badge>
                        <span className="text-[11px] font-medium text-ink-secondary">{tc.submittedBy}</span>
                      </div>
                      <p className="text-sm font-semibold text-ink line-clamp-2">{tc.symptomsSummary}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {new Date(tc.createdAt).toLocaleString()}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-8">
              {selected ? (
                <Card className="p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 rounded-control border border-risk-moderate-border bg-risk-moderate-bg px-3.5 py-2 text-xs font-semibold text-risk-moderate">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{t('doctorWs.adviceDisclaimer', 'Doctor advice (demo, not a legal prescription)')}</span>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                      {t('doctorWs.symptomsSummary', 'Symptoms Summary')}
                    </p>
                    <p className="mt-1 text-sm font-medium text-ink">{selected.symptomsSummary}</p>
                  </div>

                  {selected.vitalsSnapshot && Object.keys(selected.vitalsSnapshot).length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {Object.entries(selected.vitalsSnapshot).map(([k, v]) => (
                        <div key={k} className="rounded-control border border-border bg-surface p-2.5 text-center">
                          <p className="text-[10px] font-bold uppercase text-ink-secondary">{k}</p>
                          <p className="mt-0.5 font-heading text-base font-bold text-ink">{String(v)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {selected.voiceNoteText && (
                    <div className="rounded-control border border-border bg-surface p-3 text-xs text-ink-secondary">
                      <strong className="text-ink">{t('doctorWs.voiceNote', 'Voice note')}:</strong> {selected.voiceNoteText}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                      {t('doctorWs.doctorAdvice', 'Doctor Advice (no auto-generated drug doses)')}
                    </label>
                    <textarea
                      rows={3}
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                      placeholder={t('doctorWs.advicePlaceholder', 'Enter follow-up guidance for the PHC nurse / ASHA...')}
                      className="w-full rounded-control border border-border bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                      {t('doctorWs.internalNotes', 'Internal Clinical Notes')}
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t('doctorWs.notesPlaceholder', 'Optional review notes...')}
                      className="w-full rounded-control border border-border bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button onClick={() => void submitReview('REVIEWED')}>
                      {t('doctorWs.markReviewed', 'Mark Reviewed')}
                    </Button>
                    <Button variant="outline" className="border-brand/50 text-brand" onClick={() => void submitReview('REFERRED')}>
                      {t('doctorWs.referHigher', 'Refer to Higher Facility')}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card className="p-10 text-center text-sm text-ink-secondary">
                  {t('doctorWs.selectConsult', 'Select a submission from the queue to review.')}
                </Card>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Carrier Compatibility Counseling Tab */
        <div className="doc-card p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <PartnerPicker
              label={t('counseling.partnerA', 'Partner A')}
              selected={partnerA}
              excludeId={partnerB?.id}
              status={status1}
              consent={consent1}
              consentLabel={t('counseling.consentA', 'Explicit consent obtained (Partner A)')}
              onSelect={(p) => {
                setPartnerA(p);
                setReferred(false);
                setConsent1(false);
                const mapped = p.geneticConsentGranted ? mapGenotypeToStatus(p.genotype) : null;
                if (mapped) setStatus1(mapped);
              }}
              onClear={() => {
                setPartnerA(null);
                setConsent1(false);
                setReferred(false);
              }}
              onStatusChange={(val) => {
                setStatus1(val);
                setReferred(false);
              }}
              onConsentChange={setConsent1}
            />

            <PartnerPicker
              label={t('counseling.partnerB', 'Partner B')}
              selected={partnerB}
              excludeId={partnerA?.id}
              status={status2}
              consent={consent2}
              consentLabel={t('counseling.consentB', 'Explicit consent obtained (Partner B)')}
              onSelect={(p) => {
                setPartnerB(p);
                setReferred(false);
                setConsent2(false);
                const mapped = p.geneticConsentGranted ? mapGenotypeToStatus(p.genotype) : null;
                if (mapped) setStatus2(mapped);
              }}
              onClear={() => {
                setPartnerB(null);
                setConsent2(false);
                setReferred(false);
              }}
              onStatusChange={(val) => {
                setStatus2(val);
                setReferred(false);
              }}
              onConsentChange={setConsent2}
            />
          </div>

          {!probs ? (
            <div
              className="flex items-center gap-2.5 rounded-[12px] p-4 text-sm"
              style={{
                backgroundColor: 'var(--doc-bg)',
                border: '1px solid var(--doc-border)',
                color: 'var(--doc-text-secondary)',
              }}
            >
              <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--doc-primary)' }} />
              <span>{t('counseling.consentLock', 'Calculation locked until explicit consent is confirmed for both Partner A and Partner B.')}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
                {t('counseling.resultsHeading', 'Inheritance Probabilities (per pregnancy)')}
                {(partnerA || partnerB) && (
                  <span className="ml-2 text-xs font-medium" style={{ color: 'var(--doc-text-secondary)' }}>
                    ({partnerA ? partnerA.name : t('counseling.partnerA', 'Partner A')} × {partnerB ? partnerB.name : t('counseling.partnerB', 'Partner B')})
                  </span>
                )}
              </p>

              {[
                { label: t('counseling.diseaseLabel', 'Sickle Cell Disease'), pct: probs.disease, color: '#B91C1C' },
                { label: t('counseling.carrierLabel', 'Carrier (Trait)'), pct: probs.carrier, color: '#B45309' },
                { label: t('counseling.normalLabel', 'Unaffected'), pct: probs.normal, color: '#0F766E' },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold" style={{ color: 'var(--doc-text)' }}>{bar.label}</span>
                    <span className="font-heading font-bold" style={{ color: 'var(--doc-text)' }}>{bar.pct}%</span>
                  </div>
                  <div
                    className="h-3.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)' }}
                  >
                    <div
                      className="h-full transition-all duration-500 ease-out"
                      style={{ width: `${bar.pct}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                <p className="text-xs max-w-xl" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('counseling.talkingPoint', 'Share calmly without blame. Encourage follow-up with a trained genetic counselor for personal decisions.')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReferred(true);
                    setFeedback({ type: 'ok', text: t('counseling.referredMsg', 'Referral to trained genetic counselor recorded (demo).') });
                  }}
                  className={referred ? 'inline-flex min-h-[42px] items-center gap-2 rounded-[9px] px-4 text-sm font-semibold' : 'doc-btn-primary text-sm'}
                  style={
                    referred
                      ? {
                          border: '1.5px solid #0F766E',
                          backgroundColor: 'var(--doc-primary-tint)',
                          color: 'var(--doc-primary)',
                        }
                      : undefined
                  }
                >
                  <UserCheck className="h-4 w-4" />
                  {referred ? t('counseling.referredDone', 'Referred to Counselor') : t('counseling.referAction', 'Refer to Counselor')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
