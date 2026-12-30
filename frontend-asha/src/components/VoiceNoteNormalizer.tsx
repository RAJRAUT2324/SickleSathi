import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { extractVoiceChips } from '../lib/voiceExtract';
import { normalizeVoiceNoteApi } from '../lib/speech';
import { AlertBox } from './ui';

interface VoiceNoteNormalizerProps {
  rawTranscript: string;
  patientName?: string;
  onConfirm: (cleanedNote: string, selectedSymptoms: string[], feverDays?: number | null) => void;
}

/**
 * Editable side-by-side Voice Note Normalization & Validation panel:
 * Raw transcript | Cleaned note (de-identified) | Extracted SCD chips
 * Never saves without explicit ASHA confirmation.
 */
export function VoiceNoteNormalizer({
  rawTranscript,
  patientName,
  onConfirm,
}: VoiceNoteNormalizerProps) {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'en').slice(0, 2) as 'en' | 'mr' | 'hi';

  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [rawEditable, setRawEditable] = useState('');
  const [cleanedEditable, setCleanedEditable] = useState('');
  const [englishCopy, setEnglishCopy] = useState('');
  const [chips, setChips] = useState<string[]>([]);
  const [feverDays, setFeverDays] = useState<number | null>(null);
  const [newChip, setNewChip] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const labels =
    lang === 'mr'
      ? {
          btn: 'नोट स्वच्छ करा व तपासा',
          title: 'आवाज नोट तपासणी (पुष्टी आवश्यक)',
          raw: 'मूळ मजकूर',
          cleaned: 'स्वच्छ केलेली नोट (ओळख लपवलेली)',
          enCopy: 'इंग्रजी प्रत',
          chips: 'ओळखलेली लक्षणे (संपादन करण्यायोग्य)',
          addChip: 'लक्षण जोडा',
          confirm: 'पुष्टी करा व नोटमध्ये वापरा',
          cancel: 'रद्द करा',
          fallback: 'ऑफलाइन तपासणी वापरली (LLM उपलब्ध नाही किंवा नवीन माहिती नाकारली).',
        }
      : lang === 'hi'
      ? {
          btn: 'नोट साफ़ करें व जाँचें',
          title: 'आवाज़ नोट जाँच (पुष्टि आवश्यक)',
          raw: 'मूल ट्रांसक्रिप्ट',
          cleaned: 'साफ़ किया गया नोट (पहचान-रहित)',
          enCopy: 'अंग्रेज़ी प्रति',
          chips: 'पहचाने गए संकेत (संपादनीय)',
          addChip: 'संकेत जोड़ें',
          confirm: 'पुष्टि करें व नोट में जोड़ें',
          cancel: 'रद्द करें',
          fallback: 'ऑफ़लाइन जाँच उपयोग की गई (LLM अनुपलब्ध या नई जानकारी अस्वीकृत)।',
        }
      : {
          btn: 'Clean & Review Voice Note',
          title: 'Review Voice Note (Confirmation Required)',
          raw: 'Raw transcript',
          cleaned: 'Cleaned note (de-identified)',
          enCopy: 'English copy',
          chips: 'Extracted SCD chips (editable)',
          addChip: 'Add chip',
          confirm: 'Confirm & Apply to Note',
          cancel: 'Cancel',
          fallback: 'Used deterministic offline extraction (LLM unavailable or rejected added facts).',
        };

  const handleNormalize = async () => {
    const source = rawTranscript.trim();
    if (!source) return;
    setLoading(true);
    setStatusNote(null);
    setRawEditable(source);

    const local = extractVoiceChips(source);
    const nameTokens = (patientName || '')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    try {
      const res = await normalizeVoiceNoteApi(source, lang, nameTokens);
      setRawEditable(res.deidentified_transcript || source);
      setCleanedEditable(res.cleaned_note || source);
      setEnglishCopy(res.english_copy || '');
      setChips(res.extracted?.symptoms || local.symptoms);
      setFeverDays(res.extracted?.feverDays ?? local.feverDays);
      if (!res.llm_used && res.rejected_reason) {
        setStatusNote(`${labels.fallback} (${res.rejected_reason})`);
      } else if (!res.llm_used) {
        setStatusNote(labels.fallback);
      }
    } catch {
      setCleanedEditable(source);
      setEnglishCopy('');
      setChips(local.symptoms);
      setFeverDays(local.feverDays);
      setStatusNote(labels.fallback);
    } finally {
      setLoading(false);
      setOpen(true);
    }
  };

  if (!rawTranscript.trim()) return null;

  return (
    <div className="space-y-3">
      {!open ? (
        <button
          type="button"
          onClick={() => void handleNormalize()}
          disabled={loading}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-brand/40 bg-brand-tint px-3 py-1.5 text-xs font-semibold text-brand hover:opacity-90 disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {loading ? '...' : labels.btn}
        </button>
      ) : (
        <div className="rounded-card border border-brand/30 bg-bg p-4 space-y-3 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-heading text-sm font-bold text-ink">{labels.title}</h4>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-ink-secondary hover:text-ink"
              aria-label={labels.cancel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {statusNote && <AlertBox variant="info">{statusNote}</AlertBox>}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Column 1: Raw transcript */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                {labels.raw}
              </label>
              <textarea
                rows={4}
                value={rawEditable}
                onChange={(e) => setRawEditable(e.target.value)}
                className="w-full rounded-control border border-border bg-surface p-2 text-xs text-ink"
              />
            </div>

            {/* Column 2: Cleaned note */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                {labels.cleaned}
              </label>
              <textarea
                rows={4}
                value={cleanedEditable}
                onChange={(e) => setCleanedEditable(e.target.value)}
                className="w-full rounded-control border border-border bg-bg p-2 text-xs text-ink focus:border-brand focus:outline-none"
              />
              {englishCopy && lang !== 'en' && (
                <p className="text-[11px] text-ink-secondary italic">
                  {labels.enCopy}: {englishCopy}
                </p>
              )}
            </div>

            {/* Column 3: Extracted SCD Chips */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                {labels.chips}
              </label>
              <div className="flex flex-wrap gap-1.5 min-h-[40px]">
                {chips.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 rounded-full border border-brand/40 bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand"
                  >
                    {c}
                    <button
                      type="button"
                      onClick={() => setChips((prev) => prev.filter((x) => x !== c))}
                      aria-label={`Remove ${c}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newChip}
                  onChange={(e) => setNewChip(e.target.value)}
                  placeholder={labels.addChip}
                  className="flex-1 min-h-[32px] rounded-control border border-border px-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newChip.trim().toLowerCase();
                    if (v && !chips.includes(v)) setChips((prev) => [...prev, v]);
                    setNewChip('');
                  }}
                  className="rounded-control border border-border px-2.5 text-xs font-semibold hover:bg-surface"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn-secondary min-h-[38px] text-xs"
            >
              {labels.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(cleanedEditable.trim() || rawEditable.trim(), chips, feverDays);
                setOpen(false);
              }}
              className="btn-primary min-h-[38px] text-xs inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              {labels.confirm}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
