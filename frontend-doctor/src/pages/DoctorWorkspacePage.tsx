import { useEffect, useState } from 'react';
import { Calculator, MessageSquare, Stethoscope } from 'lucide-react';
import { getAuthToken } from '@/lib/api';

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
  lastAshaNote?: string;
  disclaimer: string;
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

export function DoctorWorkspacePage() {
  const [consults, setConsults] = useState<TeleConsultRow[]>([]);
  const [selected, setSelected] = useState<TeleConsultRow | null>(null);
  const [preConsult, setPreConsult] = useState<PreConsultCard | null>(null);
  const [advice, setAdvice] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  // Premarital carrier compatibility calculator state
  const [status1, setStatus1] = useState('CARRIER');
  const [status2, setStatus2] = useState('CARRIER');
  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [probs, setProbs] = useState<{ disease: number; carrier: number; normal: number } | null>(null);

  const loadConsults = async () => {
    try {
      const res = await fetch(`${API_BASE}/tele-consults`, { headers: authHeaders() });
      if (res.ok) {
        const list = (await res.json()) as TeleConsultRow[];
        setConsults(list);
        if (list.length > 0 && !selected) {
          selectConsult(list[0]);
        }
      }
    } catch {
      setMsg('Unable to load tele-triage queue.');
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
    loadConsults();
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
      setMsg(`Tele-consult marked ${status}.`);
      loadConsults();
    }
  };

  const calcCarrier = () => {
    if (!consent1 || !consent2) {
      setMsg('Both individuals must grant explicit consent before calculating probabilities.');
      return;
    }
    const pair = [status1, status2].sort().join('x');
    const table: Record<string, { disease: number; carrier: number; normal: number }> = {
      'CARRIERxCARRIER': { disease: 25, carrier: 50, normal: 25 },
      'CARRIERxDISEASE': { disease: 50, carrier: 50, normal: 0 },
      'DISEASExDISEASE': { disease: 100, carrier: 0, normal: 0 },
      'DISEASExNORMAL': { disease: 0, carrier: 100, normal: 0 },
      'CARRIERxNORMAL': { disease: 0, carrier: 50, normal: 50 },
      'NORMALxNORMAL': { disease: 0, carrier: 0, normal: 100 },
    };
    setProbs(table[pair] || { disease: 0, carrier: 0, normal: 100 });
    setMsg(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
          Doctor Pre-Consult &amp; Tele-Triage
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          5-second pre-consult card, async tele-triage review, and consent-gated carrier counseling.
        </p>
      </div>

      {msg && (
        <div className="rounded-card border border-border bg-white px-4 py-3 text-sm font-medium text-ink">
          {msg}
        </div>
      )}

      {/* Split Pane: Queue + 5-Second Pre-Consult & Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <h2 className="font-heading text-base font-bold text-ink flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-brand" />
            Tele-Triage Queue ({consults.length})
          </h2>
          {consults.length === 0 ? (
            <div className="rounded-card border border-border bg-white p-5 text-sm text-ink-secondary">
              No pending tele-consult submissions.
            </div>
          ) : (
            consults.map((tc) => (
              <button
                key={tc.id}
                type="button"
                onClick={() => selectConsult(tc)}
                className={`ss-transition w-full text-left rounded-card border p-4 space-y-1.5 ${
                  selected?.id === tc.id ? 'border-brand bg-brand-tint/40' : 'border-border bg-white hover:bg-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand">{tc.status}</span>
                  <span className="text-[11px] text-ink-secondary">{tc.submittedBy}</span>
                </div>
                <p className="text-sm font-semibold text-ink line-clamp-2">{tc.symptomsSummary}</p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {preConsult && (
            <div className="rounded-card border border-border bg-white p-5 shadow-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-brand" />
                  5-Second Pre-Consult: {preConsult.name}
                </h2>
                <span className="text-xs text-ink-secondary">
                  {preConsult.age}y · {preConsult.sex} · {preConsult.village}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold">
                  Blood: {preConsult.bloodGroup || 'Unknown'}
                </span>
                <span className="rounded-full border border-brand bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                  Genotype: {preConsult.genotypeConsent ? preConsult.genotype : 'Masked (no consent)'}
                </span>
                {preConsult.isPregnant && (
                  <span className="rounded-full bg-risk-high-bg px-2.5 py-0.5 text-xs font-bold text-risk-high">
                    Pregnant (T{preConsult.trimester || '?'})
                  </span>
                )}
                {preConsult.malnutritionStatus && preConsult.malnutritionStatus !== 'NORMAL' && (
                  <span className="rounded-full bg-risk-moderate-bg px-2.5 py-0.5 text-xs font-bold text-risk-moderate">
                    {preConsult.malnutritionStatus} ({preConsult.muacCm} cm)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="font-semibold text-ink">Allergies:</span>{' '}
                  {preConsult.allergies.length ? preConsult.allergies.join(', ') : 'None recorded'}
                </div>
                <div>
                  <span className="font-semibold text-ink">Active Meds (names only):</span>{' '}
                  {preConsult.activeMedications.length ? preConsult.activeMedications.join(', ') : 'None recorded'}
                </div>
              </div>
              {preConsult.lastAshaNote && (
                <p className="text-xs text-ink-secondary border-t border-border pt-2">
                  <strong>Last ASHA note:</strong> {preConsult.lastAshaNote}
                </p>
              )}
            </div>
          )}

          {selected && (
            <div className="rounded-card border border-border bg-white p-5 shadow-card space-y-4">
              <p className="text-sm font-semibold text-ink">Doctor advice (demo, not a legal prescription)</p>
              {selected.voiceNoteText && (
                <p className="text-xs rounded-control bg-surface border border-border p-3 text-ink-secondary">
                  <strong>Voice note:</strong> {selected.voiceNoteText}
                </p>
              )}
              <textarea
                rows={3}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                placeholder="Write clinical advice for follow-up (no auto-generated drug doses)..."
                className="w-full rounded-control border border-border px-3 py-2 text-sm bg-white text-ink"
              />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Internal doctor notes..."
                className="w-full rounded-control border border-border px-3 py-2 text-sm bg-white text-ink"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => submitReview('REVIEWED')}
                  className="inline-flex min-h-[40px] items-center rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  onClick={() => submitReview('REFERRED')}
                  className="inline-flex min-h-[40px] items-center rounded-control border border-brand px-4 text-sm font-semibold text-brand hover:bg-brand-tint"
                >
                  Refer to Higher Facility
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Premarital Carrier Compatibility Tool */}
      <section className="rounded-card border border-border bg-white p-5 shadow-card space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-brand" />
          <h2 className="font-heading text-lg font-bold text-ink">Premarital Carrier Compatibility Counseling</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink">Individual 1 Status</label>
            <select value={status1} onChange={(e) => setStatus1(e.target.value)} className="w-full min-h-[40px] rounded-control border border-border px-3 text-sm bg-white">
              <option value="NORMAL">Normal (AA)</option>
              <option value="CARRIER">Carrier / Trait (AS)</option>
              <option value="DISEASE">Disease (SS/SC/Sβ0)</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={consent1} onChange={(e) => setConsent1(e.target.checked)} className="h-4 w-4 accent-brand" />
              Explicit consent obtained (Individual 1)
            </label>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold text-ink">Individual 2 Status</label>
            <select value={status2} onChange={(e) => setStatus2(e.target.value)} className="w-full min-h-[40px] rounded-control border border-border px-3 text-sm bg-white">
              <option value="NORMAL">Normal (AA)</option>
              <option value="CARRIER">Carrier / Trait (AS)</option>
              <option value="DISEASE">Disease (SS/SC/Sβ0)</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={consent2} onChange={(e) => setConsent2(e.target.checked)} className="h-4 w-4 accent-brand" />
              Explicit consent obtained (Individual 2)
            </label>
          </div>
        </div>
        <button
          type="button"
          onClick={calcCarrier}
          className="inline-flex min-h-[40px] items-center rounded-control bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Calculate Inheritance Probabilities
        </button>
        {probs && (
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-control border border-risk-redflag-border bg-risk-redflag-bg p-3 text-center">
              <div className="font-heading text-xl font-bold text-risk-redflag">{probs.disease}%</div>
              <div className="text-xs font-semibold text-ink">Disease</div>
            </div>
            <div className="rounded-control border border-risk-moderate-border bg-risk-moderate-bg p-3 text-center">
              <div className="font-heading text-xl font-bold text-risk-moderate">{probs.carrier}%</div>
              <div className="text-xs font-semibold text-ink">Carrier</div>
            </div>
            <div className="rounded-control border border-risk-low-border bg-risk-low-bg p-3 text-center">
              <div className="font-heading text-xl font-bold text-risk-low">{probs.normal}%</div>
              <div className="text-xs font-semibold text-ink">Unaffected</div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
