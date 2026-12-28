import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff, ShieldAlert, Phone, Save, WifiOff } from 'lucide-react';
import { api } from '../lib/api';
import { enqueueOfflineEvent, offlineDb } from '../lib/db';
import { evaluateLocalRedFlags, RED_FLAG_OPTIONS } from '../lib/redFlags';
import { CreateEventPayload, PriorityListItem } from '../types';

const EVENT_TYPES = [
  'pain',
  'fever',
  'low_fluid',
  'infection',
  'missed_dose',
  'visit',
  'referral',
  'breathlessness',
  'pallor',
];

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AddEventPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [patientId, setPatientId] = useState(searchParams.get('patientId') || '');
  const [type, setType] = useState('pain');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = useState(4);
  const [feverDays, setFeverDays] = useState(1);
  const [maxTempC, setMaxTempC] = useState(37.0);
  const [missedDoseReason, setMissedDoseReason] = useState('forgot');
  const [yellowEyes, setYellowEyes] = useState(false);
  const [severePallor, setSeverePallor] = useState(false);
  const [redFlagCodes, setRedFlagCodes] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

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

  const selectedPatient = patients.find((p) => p.patientId === patientId);

  const currentPayload: CreateEventPayload = {
    patientId,
    type,
    eventDate,
    severity: ['pain', 'fever', 'infection', 'breathlessness', 'pallor'].includes(type) ? severity : null,
    missedDoseReason: type === 'missed_dose' ? missedDoseReason : null,
    feverDays: type === 'fever' ? feverDays : null,
    maxTempC: type === 'fever' ? maxTempC : null,
    yellowEyes,
    severePallor,
    redFlagCodes,
    notes: notes.trim() || undefined,
    clientEventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  };

  // Immediate on-device red-flag check (works offline)
  const localRedFlags = evaluateLocalRedFlags(currentPayload, selectedPatient?.age);

  const toggleRedFlag = (id: string) => {
    setRedFlagCodes((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const toggleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNotice(t('voiceUnsupported'));
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = i18n.language === 'mr' ? 'mr-IN' : i18n.language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setNotes((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setVoiceNotice(t('voiceConfirmNote'));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    setVoiceNotice(null);
    rec.start();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setError('Please select a patient.');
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
        localRedFlags.length > 0
          ? `${t('savedLocally')} — ${t('localRedFlagWarning')}`
          : t('savedLocally')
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

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{t('addEventTitle')}</h1>
        <p className="mt-1 text-sm text-gray-600">{t('weightsDisclaimer')}</p>
      </div>

      {/* Live Local Red Flag Banner (works offline) */}
      {localRedFlags.length > 0 && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4" role="alert">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-red-900">{t('localRedFlagWarning')}</div>
                <ul className="mt-1 text-sm text-red-800 list-disc list-inside">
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
              <a href={`tel:${selectedPatient?.phcPhone || '108'}`} className="btn-secondary text-sm px-3 py-2 border-red-700 text-red-800">
                <Phone className="h-4 w-4" />
                {t('callPhc')}
              </a>
            </div>
          </div>
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-900">
          <WifiOff className="h-4 w-4 shrink-0" />
          {savedBanner}
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="clinical-card p-5 space-y-5">
        <div>
          <label htmlFor="patient" className="block text-sm font-medium text-gray-800 mb-1">
            {t('selectPatient')}
          </label>
          <select
            id="patient"
            required
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5"
          >
            {patients.map((p) => (
              <option key={p.patientId} value={p.patientId}>
                {p.name} ({p.syntheticId} · {p.village})
              </option>
            ))}
          </select>
        </div>

      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-ink">{t('eventType')}</label>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {EVENT_TYPES.map((et) => (
          <button
            key={et}
            type="button"
            onClick={() => setType(et)}
            className={`ss-transition min-h-[44px] rounded-control border px-3 py-2 text-sm font-semibold text-left ${
              type === et
                ? 'border-brand bg-brand-tint text-brand'
                : 'border-border bg-white text-ink-secondary hover:bg-surface hover:text-ink'
            }`}
          >
            {t(`type_${et}`)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-type" className="block text-sm font-medium text-ink mb-1">
              {t('eventType')}
            </label>
            <select
              id="event-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full min-h-[44px] rounded-control border border-border bg-white px-3 py-2.5"
            >
              {EVENT_TYPES.map((et) => (
                <option key={et} value={et}>
                  {t(`type_${et}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event-date" className="block text-sm font-medium text-gray-800 mb-1">
              {t('eventDate')}
            </label>
            <input
              id="event-date"
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2.5"
            />
          </div>
        </div>

        {['pain', 'fever', 'infection', 'breathlessness', 'pallor'].includes(type) && (
          <div>
            <label htmlFor="severity" className="block text-sm font-medium text-gray-800 mb-1">
              {t('severity')}: <span className="font-semibold">{severity}</span>
            </label>
            <input
              id="severity"
              type="range"
              min={0}
              max={10}
              value={severity}
              onChange={(e) => setSeverity(Number(e.target.value))}
              className="w-full accent-brand"
            />
          </div>
        )}

        {type === 'fever' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fever-days" className="block text-sm font-medium text-gray-800 mb-1">
                {t('feverDays')}
              </label>
              <input
                id="fever-days"
                type="number"
                min={1}
                max={30}
                value={feverDays}
                onChange={(e) => setFeverDays(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-3 py-2.5"
              />
            </div>
            <div>
              <label htmlFor="max-temp" className="block text-sm font-medium text-gray-800 mb-1">
                {t('maxTemp')}
              </label>
              <input
                id="max-temp"
                type="number"
                step={0.1}
                min={34}
                max={43}
                value={maxTempC}
                onChange={(e) => setMaxTempC(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-3 py-2.5"
              />
            </div>
          </div>
        )}

        {type === 'missed_dose' && (
          <div>
            <label htmlFor="missed-reason" className="block text-sm font-medium text-gray-800 mb-1">
              {t('missedDoseReason')}
            </label>
            <select
              id="missed-reason"
              value={missedDoseReason}
              onChange={(e) => setMissedDoseReason(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5"
            >
              <option value="forgot">{t('reasonForgot')}</option>
              <option value="stockout">{t('reasonStockout')}</option>
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={yellowEyes}
              onChange={(e) => setYellowEyes(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-brand"
            />
            {t('yellowEyes')}
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={severePallor}
              onChange={(e) => setSeverePallor(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-red-700"
            />
            {t('severePallor')}
          </label>
        </div>

        {/* Red Flag Checklist */}
        <fieldset className="rounded-md border border-red-200 bg-red-50/40 p-4 space-y-2">
          <legend className="px-1 text-sm font-semibold text-red-900">{t('redFlagChecklist')}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RED_FLAG_OPTIONS.map((rf) => (
              <label key={rf.id} className="inline-flex items-start gap-2 text-sm text-gray-800">
                <input
                  type="checkbox"
                  checked={redFlagCodes.includes(rf.id)}
                  onChange={() => toggleRedFlag(rf.id)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-red-700"
                />
                <span>{t(rf.labelKey, rf.defaultLabel)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Notes + Voice Input */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="notes" className="text-sm font-medium text-gray-800">
              {t('notes')}
            </label>
            <button
              type="button"
              onClick={toggleVoice}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm font-medium ${
                listening
                  ? 'border-red-300 bg-red-50 text-red-800'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? t('stopVoice') : t('voiceEntry')}
            </button>
          </div>
          <p className="text-xs text-gray-500 mb-1.5">{t('voiceHint')}</p>
          {voiceNotice && (
            <p className="mb-1.5 rounded-control border border-brand/20 bg-brand-tint px-2.5 py-1 text-xs text-brand">
              {voiceNotice}
            </p>
          )}
          <textarea
            id="notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-control border border-border px-3 py-2 text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full">
          <Save className="h-5 w-5" />
          {submitting ? t('saving') : t('saveEvent')}
        </button>
      </form>
    </div>
  );
}
