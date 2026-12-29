import { useState } from 'react';
import { Activity, MessageSquareWarning, ShieldAlert, Sparkles } from 'lucide-react';
import { extractVoiceChips } from '../lib/voiceExtract';
import { buildSmsDeepLink, buildSmsPayload } from '../lib/smsFallback';
import { Card } from './ui';

/**
 * Phase 4 field decision-support helper embedded in AddEventPage:
 * - MUAC slider (8–18 cm) classifying NORMAL / MAM / SAM per WHO thresholds in rules.json
 * - Live explainable risk preview gauge (0–100 scaled display of deterministic rule score)
 * - Multilingual (en/mr/hi) voice-chip preview from note transcript
 * - Ready SMS deep link on red flags (<= 160 chars, NO patient names)
 */
export function FieldRiskPreview({
  patientRef,
  phcPhone,
  type,
  severity,
  feverDays,
  notes,
  redFlags,
  onApplySymptom,
}: {
  patientRef: string;
  phcPhone?: string;
  type: string;
  severity: number;
  feverDays: number;
  notes: string;
  redFlags: string[];
  onApplySymptom?: (type: string) => void;
}) {
  const [muac, setMuac] = useState(13.2);
  const [muacEnabled, setMuacEnabled] = useState(false);

  const muacStatus = muac < 11.5 ? 'SAM' : muac < 12.5 ? 'MAM' : 'NORMAL';
  const chips = extractVoiceChips(notes);

  // Exact deterministic rule contribution breakdown (scaled 0–100 for gauge display)
  const contributions: Array<{ label: string; points: number }> = [];
  if (type === 'fever' && feverDays >= 1) contributions.push({ label: 'Fever >= 1 day', points: 3 });
  if (type === 'fever' && feverDays >= 3) contributions.push({ label: 'Fever >= 3 days', points: 1 });
  if (type === 'pain' && severity >= 1 && severity <= 3) contributions.push({ label: 'Pain 1–3', points: 1 });
  if (type === 'pain' && severity >= 4 && severity <= 6) contributions.push({ label: 'Pain 4–6', points: 2 });
  if (type === 'pain' && severity >= 7) contributions.push({ label: 'Pain >= 7', points: 3 });
  if (type === 'low_fluid') contributions.push({ label: 'Low fluid intake', points: 2 });
  if (type === 'infection') contributions.push({ label: 'Recent infection', points: 2 });
  if (type === 'missed_dose') contributions.push({ label: 'Missed dose', points: 1 });
  if (type === 'pallor') contributions.push({ label: 'Pallor / yellow eyes', points: 2 });
  if (muacEnabled && muacStatus === 'MAM') contributions.push({ label: 'MUAC MAM (11.5 to < 12.5 cm)', points: 3 });
  if (muacEnabled && muacStatus === 'SAM') contributions.push({ label: 'MUAC SAM (< 11.5 cm)', points: 5 });

  const totalPoints = contributions.reduce((s, c) => s + c.points, 0);
  const isRed = redFlags.length > 0 || (muacEnabled && muacStatus === 'SAM' && type === 'fever');
  const scaledGauge = isRed ? 100 : Math.min(100, Math.round((totalPoints / 12) * 100));

  const smsBody = buildSmsPayload({
    patientRef: patientRef || 'REF',
    facilityCode: 'PHC',
    levelCode: 'RED',
    flagCodes: redFlags.length > 0 ? redFlags.map((f) => f.slice(0, 6)) : ['SAM'],
  });
  const smsHref = buildSmsDeepLink(phcPhone || '108', smsBody);

  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-brand shrink-0" />
          <h3 className="font-heading text-base font-bold text-ink">Live Explainable Risk Preview</h3>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isRed
              ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
              : totalPoints >= 7
              ? 'border-risk-high bg-risk-highBg text-risk-high'
              : totalPoints >= 4
              ? 'border-amber-300 bg-risk-moderateBg text-risk-moderate'
              : 'border-risk-low bg-risk-lowBg text-risk-low'
          }`}
        >
          {isRed ? 'RED FLAG — Refer Immediately' : `Rule score: ${totalPoints} (${scaledGauge}/100)`}
        </span>
      </div>

      {/* 0–100 Scaled Gauge Bar */}
      <div className="space-y-1">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface border border-border">
          <div
            className="h-full ss-transition"
            style={{
              width: `${scaledGauge}%`,
              backgroundColor: isRed
                ? 'var(--ss-risk-redflag)'
                : totalPoints >= 7
                ? 'var(--ss-risk-high)'
                : totalPoints >= 4
                ? 'var(--ss-risk-moderate)'
                : 'var(--ss-risk-low)',
            }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-ink-secondary">
          <span>0 (Low)</span>
          <span>50 (Moderate/High)</span>
          <span>100 (Red Flag)</span>
        </div>
      </div>

      {/* Exact Rule Contributions */}
      {contributions.length > 0 && (
        <div className="space-y-1.5">
          {contributions.map((c) => (
            <div key={c.label} className="flex items-center justify-between text-xs">
              <span className="text-ink-secondary">{c.label}</span>
              <span className="font-semibold text-ink">+{c.points}</span>
            </div>
          ))}
        </div>
      )}

      {/* MUAC Slider (8–18 cm, WHO 6–59m bands pending clinical review) */}
      <div className="border-t border-border pt-3 space-y-2">
        <label className="flex items-center justify-between gap-2 text-xs font-semibold text-ink">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={muacEnabled}
              onChange={(e) => setMuacEnabled(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Child MUAC check (6–59m, 8–18 cm)
          </span>
          {muacEnabled && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                muacStatus === 'SAM'
                  ? 'bg-risk-redflagBg text-risk-redflag'
                  : muacStatus === 'MAM'
                  ? 'bg-risk-moderateBg text-risk-moderate'
                  : 'bg-risk-lowBg text-risk-low'
              }`}
            >
              {muac.toFixed(1)} cm · {muacStatus}
            </span>
          )}
        </label>
        {muacEnabled && (
          <>
            <input
              type="range"
              min={8}
              max={18}
              step={0.1}
              value={muac}
              onChange={(e) => setMuac(parseFloat(e.target.value))}
              className="w-full accent-brand"
              aria-label="MUAC centimeters"
            />
            <p className="text-[11px] text-ink-secondary">
              WHO bands (pending clinical review): SAM &lt; 11.5 cm · MAM 11.5 to &lt; 12.5 cm · Normal ≥ 12.5 cm
            </p>
          </>
        )}
      </div>

      {/* Offline Voice Keyword Chips */}
      {chips.symptoms.length > 0 && (
        <div className="border-t border-border pt-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Sparkles className="h-3.5 w-3.5 text-brand" />
            Suggested fields from note (confirm before saving):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {chips.symptoms.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => onApplySymptom?.(sym.toLowerCase())}
                className="rounded-full border border-brand/40 bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand"
              >
                {sym}
              </button>
            ))}
            {chips.bpSystolic && chips.bpDiastolic && (
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink">
                BP {chips.bpSystolic}/{chips.bpDiastolic}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Offline Red-Flag SMS Fallback Button */}
      {isRed && (
        <div className="rounded-control border border-red-200 bg-risk-redflagBg p-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-risk-redflag">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Red flag overrides score. Offline? Send coded SMS ({smsBody.length}/160 chars, no patient name):
          </p>
          <p className="font-mono text-[11px] text-ink break-all">{smsBody}</p>
          <a
            href={smsHref}
            className="btn-danger inline-flex min-h-[40px] items-center gap-2 rounded-control px-3 text-xs font-semibold"
          >
            <MessageSquareWarning className="h-4 w-4" />
            Send alert SMS
          </a>
        </div>
      )}
    </Card>
  );
}
