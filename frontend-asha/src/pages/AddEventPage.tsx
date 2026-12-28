import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bandage,
  CalendarCheck,
  Droplets,
  Eye,
  Forward,
  Mic,
  MicOff,
  Phone,
  Pill,
  Save,
  ShieldAlert,
  Thermometer,
  WifiOff,
  Wind,
} from 'lucide-react';
import { api } from '../lib/api';
import { enqueueOfflineEvent, offlineDb } from '../lib/db';
import { evaluateLocalRedFlags } from '../lib/redFlags';
import {
  processRecognitionEvent,
  RecognitionEventLike,
  speechLocaleForLanguage,
  VoiceState,
} from '../lib/voiceTranscript';
import { CreateEventPayload, PriorityListItem } from '../types';
import { AlertBox, Button, Card, Input, Select } from '../components/ui';

interface SpeechRecognitionHandle {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: RecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

const EVENT_META = [
  { id: 'fever', icon: Thermometer, descKey: 'desc_fever', defaultDesc: 'High temperature or hot body' },
  { id: 'pain', icon: Bandage, descKey: 'desc_pain', defaultDesc: 'Body, joint, chest, or belly pain' },
  { id: 'low_fluid', icon: Droplets, descKey: 'desc_low_fluid', defaultDesc: 'Drinking less water than usual' },
  { id: 'infection', icon: Activity, descKey: 'desc_infection', defaultDesc: 'Cough, urine burn, loose motions' },
  { id: 'missed_dose', icon: Pill, descKey: 'desc_missed_dose', defaultDesc: 'Skipped scheduled medicine' },
  { id: 'visit', icon: CalendarCheck, descKey: 'desc_visit', defaultDesc: 'Routine home or clinic follow-up' },
  { id: 'referral', icon: Forward, descKey: 'desc_referral', defaultDesc: 'Sent patient to PHC or hospital' },
  { id: 'breathlessness', icon: Wind, descKey: 'desc_breathlessness', defaultDesc: 'Hard to breathe or chest tightness' },
  { id: 'pallor', icon: Eye, descKey: 'desc_pallor', defaultDesc: 'Pale skin/lips or yellow eyes' },
] as const;

const WARNING_GROUPS = [
  {
    titleKey: 'wgBreathing',
    defaultTitle: 'Breathing and chest',
    items: [
      { id: 'chest_pain_or_breathlessness', label: 'Chest pain or trouble breathing', help: 'Fast breathing, tight chest, or cannot finish sentences.' },
    ],
  },
  {
    titleKey: 'wgPain',
    defaultTitle: 'Pain',
    items: [
      { id: 'severe_abdominal_pain_distension', label: 'Severe belly pain with swelling', help: 'Tight, swollen abdomen or sudden sharp belly pain.' },
      { id: 'pain_with_severe_pallor', label: 'Pain with very pale face or hands', help: 'Noticeably white/pale palms, eyelids, or lips with pain.' },
      { id: 'joint_swelling_or_redness', label: 'Swelling and redness in joints', help: 'Warm, red, or swollen joint limiting movement.' },
    ],
  },
  {
    titleKey: 'wgBrain',
    defaultTitle: 'Brain and body',
    items: [
      { id: 'severe_headache_or_limb_weakness', label: 'Severe headache or weak arm/leg', help: 'Sudden strong headache or trouble lifting a limb.' },
      { id: 'stroke_signs', label: 'Signs of stroke', help: 'Face droop, slurred speech, confusion, or sudden weakness.' },
    ],
  },
  {
    titleKey: 'wgFever',
    defaultTitle: 'Fever and infection',
    items: [
      { id: 'any_fever_or_infection', label: 'Any fever or suspected infection', help: 'Fever or chills in sickle cell disease always needs urgent review.' },
    ],
  },
  {
    titleKey: 'wgChild',
    defaultTitle: 'Child under 2 years',
    items: [
      { id: 'severe_illness_child_under_2', label: 'Severe illness in a child under 2', help: 'Drowsy, refusing feeds, crying weakly, or very unwell infant.' },
    ],
  },
];

function isoOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function painLabel(score: number): string {
  if (score === 0) return 'No pain';
  if (score <= 3) return 'Mild';
  if (score <= 6) return 'Moderate';
  if (score <= 8) return 'Severe';
  return 'Very severe';
}

export function AddEventPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '');
  const [type, setType] = useState('pain');
  const [eventDate, setEventDate] = useState(() => isoOffset(0));

  // Type-specific structured details (Part 6)
  const [temperatureC, setTemperatureC] = useState('38.2');
  const [feverDays, setFeverDays] = useState(1);
  const [feverStillPresent, setFeverStillPresent] = useState(true);

  const [painArea, setPainArea] = useState('joints');
  const [severity, setSeverity] = useState(4);
  const [painDuration, setPainDuration] = useState('1 day');
  const [homeReliefWorked, setHomeReliefWorked] = useState(false);

  const [glassesPerDay, setGlassesPerDay] = useState(3);
  const [vomitingOrDiarrhoea, setVomitingOrDiarrhoea] = useState(false);

  const [infectionSymptoms, setInfectionSymptoms] = useState<string[]>([]);

  const [medicineGroup, setMedicineGroup] = useState('hydroxyurea');
  const [daysMissed, setDaysMissed] = useState(1);
  const [missedDoseReason, setMissedDoseReason] = useState('forgot');

  const [pulse, setPulse] = useState('');
  const [spo2, setSpo2] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [cbcDone, setCbcDone] = useState(false);

  const [referralFacility, setReferralFacility] = useState('');
  const [referralReason, setReferralReason] = useState('');

  const [yellowEyes, setYellowEyes] = useState(false);
  const [severePallor, setSeverePallor] = useState(false);
  const [redFlagCodes, setRedFlagCodes] = useState<string[]>([]);
  const [confirmedWarning, setConfirmedWarning] = useState(false);
  const [notes, setNotes] = useState('');

  // Voice entry (Part 7: single ref, StrictMode-safe cleanup, zero duplicate commits)
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const stoppedRef = useRef(true);
  const seenFinalRef = useRef<Set<number>>(new Set());
  const [voiceState, setVoiceState] = useState<VoiceState>('stopped');
  const [interimText, setInterimText] = useState('');
  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPatients = async () => {
      try {
        const list = await api.getPriorityList('ALL', 'ALL');
        setPatients(list);
        if (!patientId && list.length > 0) setPatientId(list[0].patientId);
      } catch {
        const cached = await offlineDb.cachedPriorityList.toArray();
        setPatients(cached);
        if (!patientId && cached.length > 0) setPatientId(cached[0].patientId);
      }
    };
    loadPatients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Create SpeechRecognition instance once and clean up on unmount (StrictMode safe)
  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionHandle;
      webkitSpeechRecognition?: new () => SpeechRecognitionHandle;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      if (!stoppedRef.current) setVoiceState('listening');
    };

    rec.onresult = (event) => {
      if (stoppedRef.current) return;
      setNotes((prevCommitted) => {
        const res = processRecognitionEvent(prevCommitted, event, stoppedRef.current, seenFinalRef.current);
        setInterimText(res.interimText);
        if (res.interimText) setVoiceState('processing');
        else if (!stoppedRef.current) setVoiceState('listening');
        return res.committedText;
      });
    };

    rec.onerror = () => {
      stoppedRef.current = true;
      setInterimText('');
      setVoiceState('stopped');
    };

    rec.onend = () => {
      stoppedRef.current = true;
      setInterimText('');
      setVoiceState('stopped');
    };

    recognitionRef.current = rec;

    return () => {
      stoppedRef.current = true;
      rec.onresult = null;
      rec.onstart = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
      recognitionRef.current = null;
    };
  }, []);

  const toggleVoice = () => {
    const rec = recognitionRef.current;
    if (!rec) return;

    if (voiceState === 'listening' || voiceState === 'processing') {
      stoppedRef.current = true;
      setInterimText('');
      setVoiceState('stopped');
      try {
        rec.stop();
      } catch {
        // ignore
      }
      return;
    }

    if (voiceState === 'starting') return;

    stoppedRef.current = false;
    seenFinalRef.current = new Set();
    setInterimText('');
    rec.lang = speechLocaleForLanguage(i18n.language || 'en');
    setVoiceState('starting');
    try {
      rec.start();
    } catch {
      stoppedRef.current = true;
      setVoiceState('stopped');
    }
  };

  const selectedPatient = patients.find((p) => p.patientId === patientId);

  const buildDetails = (): Record<string, unknown> => {
    switch (type) {
      case 'fever':
        return {
          temperatureC: Number(temperatureC) || null,
          feverDays,
          stillPresent: feverStillPresent,
        };
      case 'pain':
        return {
          bodyArea: painArea,
          painScore: severity,
          duration: painDuration,
          homeReliefWorked,
        };
      case 'low_fluid':
        return { glassesPerDay, vomitingOrDiarrhoea };
      case 'infection':
        return { symptoms: infectionSymptoms };
      case 'missed_dose':
        return { medicineGroup, daysMissed, reason: missedDoseReason };
      case 'visit':
        return {
          pulse: pulse ? Number(pulse) : null,
          spo2: spo2 ? Number(spo2) : null,
          bloodPressure: bloodPressure || null,
          weightKg: weightKg ? Number(weightKg) : null,
          cbcDone,
        };
      case 'referral':
        return { destinationFacility: referralFacility || null, reason: referralReason || null };
      default:
        return {};
    }
  };

  const currentPayload: CreateEventPayload = {
    patientId,
    type,
    eventDate,
    severity: ['pain', 'fever', 'infection', 'breathlessness', 'pallor'].includes(type) ? severity : null,
    missedDoseReason: type === 'missed_dose' ? missedDoseReason : null,
    feverDays: type === 'fever' ? feverDays : null,
    maxTempC: type === 'fever' ? Number(temperatureC) || null : null,
    yellowEyes,
    severePallor,
    redFlagCodes,
    notes: notes.trim() || undefined,
    details: buildDetails(),
    clientEventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  };

  const localRedFlags = evaluateLocalRedFlags(currentPayload, selectedPatient?.age);
  const hasWarning = localRedFlags.length > 0;

  const toggleRedFlag = (id: string) => {
    setRedFlagCodes((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
    setConfirmedWarning(false);
  };

  const toggleInfectionSym = (sym: string) => {
    setInfectionSymptoms((prev) => (prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]));
  };

  const handleSave = async () => {
    if (!patientId) {
      setError('Please select a patient.');
      return;
    }
    if (hasWarning && !confirmedWarning) {
      setError(t('confirmWarningRequired', 'Please confirm the warning sign alert before saving.'));
      setStep(3);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSavedBanner(null);

    const payload = { ...currentPayload, syncedFromOffline: !navigator.onLine };

    const saveOffline = async () => {
      await enqueueOfflineEvent(payload, localRedFlags, selectedPatient?.name);
      window.dispatchEvent(new CustomEvent('sicklesathi:queue-updated'));
      setSavedBanner(
        hasWarning ? `${t('savedLocally')} — ${t('localRedFlagWarning')}` : t('savedLocally')
      );
    };

    try {
      if (!navigator.onLine) {
        await saveOffline();
        return;
      }
      await api.createEvent(payload);
      navigate(`/patients/${patientId}`);
    } catch {
      await saveOffline();
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { num: 1, label: t('stepWhatHappened', 'What happened') },
    { num: 2, label: t('stepDetails', 'Details') },
    { num: 3, label: t('stepWarningSigns', 'Warning signs') },
    { num: 4, label: t('stepReviewSave', 'Review & save') },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="ss-heading-accent font-heading text-[28px] font-bold text-ink">
          {t('addEventTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">{t('weightsDisclaimer')}</p>
      </div>

      {/* Progress Stepper */}
      <nav aria-label="Event steps" className="grid grid-cols-4 gap-2">
        {stepsMeta.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => setStep(s.num as 1 | 2 | 3 | 4)}
            className={`ss-transition rounded-control border p-2.5 text-left ${
              step === s.num
                ? 'border-brand bg-brand-tint/70 text-brand'
                : step > s.num
                ? 'border-brand/30 bg-white text-ink'
                : 'border-border bg-white text-ink-secondary'
            }`}
          >
            <div className="text-xs font-bold">{s.num}/4</div>
            <div className="text-xs font-semibold leading-tight mt-0.5">{s.label}</div>
          </button>
        ))}
      </nav>

      {savedBanner && (
        <AlertBox variant="warning">
          <div className="flex items-center gap-2 font-medium">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{savedBanner}</span>
          </div>
        </AlertBox>
      )}
      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Persistent offline red-flag alert if triggered */}
      {hasWarning && (
        <AlertBox variant="danger" className="border-2 border-risk-redflag">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 text-risk-redflag shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-risk-redflag">{t('referImmediately')}</div>
                <ul className="mt-1 text-sm text-red-900 list-disc list-inside">
                  {localRedFlags.map((flag) => (
                    <li key={flag}>{flag}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="flex gap-2">
              <a href="tel:108" className="btn-danger text-sm px-3 py-2">
                <Phone className="h-4 w-4" />
                {t('call108')}
              </a>
              <a href={`tel:${selectedPatient?.phcPhone || '108'}`} className="btn-secondary border-risk-redflag text-risk-redflag text-sm px-3 py-2">
                <Phone className="h-4 w-4" />
                {t('callPhc')}
              </a>
            </div>
          </div>
        </AlertBox>
      )}

      <Card className="p-5 sm:p-6 space-y-5">
        {/* STEP 1: What happened */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="patient" className="block text-sm font-semibold text-ink mb-1">
                {t('selectPatient')}
              </label>
              <Select id="patient" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                {patients.map((p) => (
                  <option key={p.patientId} value={p.patientId}>
                    {p.name} ({p.syntheticId} · {p.village})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold text-ink">{t('eventType')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {EVENT_META.map((item) => {
                  const Icon = item.icon;
                  const active = type === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setType(item.id)}
                      className={`ss-transition min-h-[76px] rounded-card border p-3.5 text-left flex items-start gap-3 ${
                        active
                          ? 'border-brand bg-brand-tint text-brand'
                          : 'border-border bg-white text-ink hover:bg-surface'
                      }`}
                    >
                      <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${active ? 'text-brand' : 'text-ink-secondary'}`} />
                      <div>
                        <div className="font-semibold text-sm leading-snug">{t(`type_${item.id}`)}</div>
                        <div className={`text-xs mt-0.5 leading-snug ${active ? 'text-brand/90' : 'text-ink-secondary'}`}>
                          {t(item.descKey, item.defaultDesc)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date chips */}
            <div className="space-y-2">
              <div className="text-sm font-semibold text-ink">{t('eventDate')}</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEventDate(isoOffset(0))}
                  className={`min-h-[42px] rounded-full border px-4 text-sm font-semibold ${
                    eventDate === isoOffset(0) ? 'border-brand bg-brand text-white' : 'border-border bg-white text-ink'
                  }`}
                >
                  {t('dateToday', 'Today')}
                </button>
                <button
                  type="button"
                  onClick={() => setEventDate(isoOffset(1))}
                  className={`min-h-[42px] rounded-full border px-4 text-sm font-semibold ${
                    eventDate === isoOffset(1) ? 'border-brand bg-brand text-white' : 'border-border bg-white text-ink'
                  }`}
                >
                  {t('dateYesterday', 'Yesterday')}
                </button>
                <Input
                  type="date"
                  max={isoOffset(0)}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-auto"
                  aria-label={t('pickDate', 'Pick a date')}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Dynamic Details */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-heading text-lg font-bold text-ink">{t(`type_${type}`)} — {t('stepDetails', 'Details')}</h2>

            {type === 'fever' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">{t('maxTemp')}</label>
                  <Input type="number" step="0.1" min="34" max="43" value={temperatureC} onChange={(e) => setTemperatureC(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">{t('feverDays')}</label>
                  <Input type="number" min={1} max={30} value={feverDays} onChange={(e) => setFeverDays(Number(e.target.value))} />
                </div>
                <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={feverStillPresent} onChange={(e) => setFeverStillPresent(e.target.checked)} className="h-4 w-4 accent-brand" />
                  {t('feverStillPresent', 'Fever is still present')}
                </label>
              </div>
            )}

            {type === 'pain' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">{t('bodyAreaLabel', 'Body area')}</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {['chest', 'abdomen', 'joints', 'back', 'head', 'arms_legs'].map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => setPainArea(area)}
                        className={`min-h-[42px] rounded-control border px-3 text-sm font-semibold capitalize ${
                          painArea === area ? 'border-brand bg-brand-tint text-brand' : 'border-border bg-white text-ink'
                        }`}
                      >
                        {area.replace('_', ' / ')}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">
                    {t('severity')}: <span className="text-brand">{severity}/10 ({painLabel(severity)})</span>
                  </label>
                  <input type="range" min={0} max={10} value={severity} onChange={(e) => setSeverity(Number(e.target.value))} className="w-full accent-brand" />
                  <div className="flex justify-between text-xs text-ink-secondary">
                    <span>0 No pain</span><span>5 Moderate</span><span>10 Very severe</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1">{t('durationLabel', 'Duration')}</label>
                    <Select value={painDuration} onChange={(e) => setPainDuration(e.target.value)}>
                      <option value="few hours">A few hours</option>
                      <option value="1 day">1 day</option>
                      <option value="2-3 days">2–3 days</option>
                      <option value="more than 3 days">More than 3 days</option>
                    </Select>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink sm:mt-6">
                    <input type="checkbox" checked={homeReliefWorked} onChange={(e) => setHomeReliefWorked(e.target.checked)} className="h-4 w-4 accent-brand" />
                    {t('homeReliefWorked', 'Pain relief at home helped')}
                  </label>
                </div>
              </div>
            )}

            {type === 'low_fluid' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">{t('glassesPerDay', 'Approximate glasses of water per day')}</label>
                  <Input type="number" min={0} max={20} value={glassesPerDay} onChange={(e) => setGlassesPerDay(Number(e.target.value))} />
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={vomitingOrDiarrhoea} onChange={(e) => setVomitingOrDiarrhoea(e.target.checked)} className="h-4 w-4 accent-brand" />
                  {t('vomitingOrDiarrhoea', 'Vomiting or diarrhoea present')}
                </label>
              </div>
            )}

            {type === 'infection' && (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-ink">{t('symptomsChecklist', 'Symptoms checklist')}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {['cough', 'burning_urine', 'diarrhoea', 'skin_infection', 'other'].map((sym) => (
                    <label key={sym} className="flex items-center gap-2 rounded-control border border-border p-3 text-sm text-ink">
                      <input type="checkbox" checked={infectionSymptoms.includes(sym)} onChange={() => toggleInfectionSym(sym)} className="h-4 w-4 accent-brand" />
                      <span className="capitalize">{sym.replace('_', ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {type === 'missed_dose' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">{t('medicineGroupLabel', 'Medicine group')}</label>
                  <Select value={medicineGroup} onChange={(e) => setMedicineGroup(e.target.value)}>
                    <option value="hydroxyurea">Hydroxyurea</option>
                    <option value="folic_acid">Folic acid</option>
                    <option value="penicillin">Penicillin</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">{t('daysMissedLabel', 'Number of days missed')}</label>
                  <Input type="number" min={1} max={30} value={daysMissed} onChange={(e) => setDaysMissed(Number(e.target.value))} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-ink mb-1">{t('missedDoseReason')}</label>
                  <Select value={missedDoseReason} onChange={(e) => setMissedDoseReason(e.target.value)}>
                    <option value="forgot">{t('reasonForgot')}</option>
                    <option value="stockout">{t('reasonStockout')}</option>
                    <option value="side_effects">Side effects</option>
                    <option value="could_not_afford">Could not afford</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
              </div>
            )}

            {type === 'visit' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Pulse (optional)</label>
                  <Input type="number" placeholder="e.g. 82" value={pulse} onChange={(e) => setPulse(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">SpO2 % (optional)</label>
                  <Input type="number" placeholder="e.g. 98" value={spo2} onChange={(e) => setSpo2(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Blood pressure (optional)</label>
                  <Input type="text" placeholder="e.g. 118/76" value={bloodPressure} onChange={(e) => setBloodPressure(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Weight kg (optional)</label>
                  <Input type="number" step="0.1" placeholder="e.g. 48" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                </div>
                <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={cbcDone} onChange={(e) => setCbcDone(e.target.checked)} className="h-4 w-4 accent-brand" />
                  CBC done during this visit
                </label>
              </div>
            )}

            {type === 'referral' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Destination facility</label>
                  <Input type="text" placeholder="e.g. Wardha District Hospital / PHC" value={referralFacility} onChange={(e) => setReferralFacility(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Reason for referral</label>
                  <Input type="text" placeholder="Short plain-language reason" value={referralReason} onChange={(e) => setReferralReason(e.target.value)} />
                </div>
              </div>
            )}

            {(type === 'breathlessness' || type === 'pallor') && (
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-ink mb-1">
                  {t('severity')}: <span className="text-brand">{severity}/10</span>
                </label>
                <input type="range" min={0} max={10} value={severity} onChange={(e) => setSeverity(Number(e.target.value))} className="w-full accent-brand" />
              </div>
            )}

            <div className="flex flex-wrap gap-4 border-t border-border pt-3">
              <label className="inline-flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={yellowEyes} onChange={(e) => setYellowEyes(e.target.checked)} className="h-4 w-4 accent-brand" />
                {t('yellowEyes')}
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={severePallor} onChange={(e) => setSeverePallor(e.target.checked)} className="h-4 w-4 accent-brand" />
                {t('severePallor')}
              </label>
            </div>
          </div>
        )}

        {/* STEP 3: Warning signs check */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-heading text-lg font-bold text-ink">{t('redFlagChecklist')}</h2>
              <p className="text-xs text-ink-secondary">{t('warningCheckHelp', 'Check any warning sign seen or reported. Works offline.')}</p>
            </div>

            <div className="space-y-3">
              {WARNING_GROUPS.map((grp) => (
                <fieldset key={grp.titleKey} className="rounded-control border border-border p-3.5 space-y-2">
                  <legend className="px-1 text-sm font-bold text-ink">{t(grp.titleKey, grp.defaultTitle)}</legend>
                  {grp.items.map((item) => (
                    <label key={item.id} className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={redFlagCodes.includes(item.id)}
                        onChange={() => toggleRedFlag(item.id)}
                        className="mt-1 h-4 w-4 accent-risk-redflag"
                      />
                      <span>
                        <span className="font-semibold block">{item.label}</span>
                        <span className="text-xs text-ink-secondary block">{item.help}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>

            {hasWarning && (
              <label className="flex items-start gap-2.5 rounded-control border-2 border-risk-redflag bg-risk-redflagBg p-3.5 text-sm font-semibold text-red-900">
                <input
                  type="checkbox"
                  checked={confirmedWarning}
                  onChange={(e) => setConfirmedWarning(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-risk-redflag"
                />
                <span>{t('confirmWarningCheckbox', 'I understand this triggers an immediate referral alert (Call 108 / PHC).')}</span>
              </label>
            )}
          </div>
        )}

        {/* STEP 4: Review & save + fixed voice input */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-heading text-lg font-bold text-ink">{t('stepReviewSave', 'Review & save')}</h2>

            <div className="rounded-control border border-border bg-surface p-4 space-y-1.5 text-sm">
              <div><span className="font-semibold text-ink">Patient:</span> {selectedPatient ? `${selectedPatient.name} (${selectedPatient.village})` : '—'}</div>
              <div><span className="font-semibold text-ink">Event:</span> {t(`type_${type}`)} · {eventDate}</div>
              {Object.entries(buildDetails()).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.entries(buildDetails()).map(([k, v]) => (
                    <span key={k} className="rounded-full border border-border bg-white px-2.5 py-0.5 text-xs">
                      {k}: {Array.isArray(v) ? v.join(', ') : String(v ?? '—')}
                    </span>
                  ))}
                </div>
              )}
              {hasWarning && (
                <div className="pt-1 font-semibold text-risk-redflag">
                  {t('referImmediately')}: {localRedFlags.join('; ')}
                </div>
              )}
            </div>

            {/* Fixed Voice Notes */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="notes" className="text-sm font-semibold text-ink">{t('notes')}</label>
                {speechSupported ? (
                  <button
                    type="button"
                    disabled={voiceState === 'starting'}
                    onClick={toggleVoice}
                    className={`inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${
                      voiceState === 'listening' || voiceState === 'processing'
                        ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
                        : 'border-border bg-white text-ink hover:bg-surface'
                    }`}
                  >
                    {voiceState === 'listening' || voiceState === 'processing' ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    <span>
                      {voiceState === 'starting'
                        ? t('voiceStarting', 'Starting...')
                        : voiceState === 'listening'
                        ? t('voiceListening', 'Listening')
                        : voiceState === 'processing'
                        ? t('voiceProcessing', 'Processing')
                        : t('voiceStopped', 'Voice entry (Stopped)')}
                    </span>
                  </button>
                ) : (
                  <span className="text-xs text-ink-secondary">{t('voiceUnsupported')}</span>
                )}
              </div>

              {interimText && (
                <div className="rounded-control border border-dashed border-brand/40 bg-brand-tint/40 px-3 py-1.5 text-xs text-ink-secondary">
                  {interimText}
                </div>
              )}

              <textarea
                id="notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('notesPlaceholder', 'Add short factual observations...')}
                className="w-full rounded-control border border-border px-3 py-2 text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
              <p className="text-xs text-ink-secondary">
                {navigator.onLine
                  ? t('afterSaveRecalc', 'After saving, the risk will be recalculated.')
                  : t('savedLocally')}
              </p>
            </div>
          </div>
        )}

        {/* Step Navigation Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
          >
            <ArrowLeft className="h-4 w-4" />
            {t('back')}
          </Button>

          {step < 4 ? (
            <Button
              type="button"
              onClick={() => setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
            >
              {t('nextPage', 'Next')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={submitting}
              onClick={handleSave}
            >
              <Save className="h-4 w-4" />
              {submitting ? t('saving') : t('saveEvent')}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
