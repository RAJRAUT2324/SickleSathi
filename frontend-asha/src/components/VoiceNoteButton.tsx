import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff } from 'lucide-react';
import { useSpeechToText } from '../hooks/useSpeechToText';

interface VoiceNoteButtonProps {
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
  compact?: boolean;
}

/**
 * Dedicated, separate Voice input control powered by `useSpeechToText`.
 * - Single SpeechRecognition ref (StrictMode-safe)
 * - Live interim preview kept separate from committed text
 * - Android Chrome overlap deduplication via `voiceTranscript.ts`
 * - Hides button cleanly when unsupported
 */
export function VoiceNoteButton({ value, onChange, label, compact = false }: VoiceNoteButtonProps) {
  const { t, i18n } = useTranslation();
  const valueRef = useRef(value);
  valueRef.current = value;

  const { supported, voiceState, interimText, toggle } = useSpeechToText({
    language: i18n.language || 'en',
    getText: () => valueRef.current,
    onCommit: onChange,
  });

  if (!supported) {
    return (
      <span className="text-xs text-ink-secondary">
        {t('voiceUnsupported')}
      </span>
    );
  }

  const active = voiceState === 'listening' || voiceState === 'processing';
  const stateLabel =
    voiceState === 'starting'
      ? t('voiceStarting', 'Starting...')
      : voiceState === 'listening'
      ? t('voiceListening', 'Listening')
      : voiceState === 'processing'
      ? t('voiceProcessing', 'Processing')
      : t('voiceStoppedShort', 'Stopped');

  return (
    <div className={compact ? 'inline-flex flex-col items-end gap-1' : 'space-y-1.5'}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={voiceState === 'starting'}
          onClick={toggle}
          aria-pressed={active}
          className={`ss-transition inline-flex items-center gap-1.5 rounded-control border px-3 py-1.5 text-sm font-semibold disabled:opacity-50 min-h-[40px] ${
            active
              ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
              : 'border-border bg-white text-ink hover:bg-surface'
          }`}
        >
          {active ? <MicOff className="h-4 w-4 shrink-0" /> : <Mic className="h-4 w-4 shrink-0 text-brand" />}
          <span>{label || t('voiceEntry')}</span>
        </button>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            voiceState === 'listening'
              ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
              : voiceState === 'processing'
              ? 'border-amber-300 bg-risk-moderateBg text-risk-moderate'
              : 'border-border bg-surface text-ink-secondary'
          }`}
        >
          {stateLabel}
        </span>
      </div>
      {interimText && (
        <div
          aria-live="polite"
          className="rounded-control border border-dashed border-brand/40 bg-brand-tint/40 px-3 py-1.5 text-xs text-ink-secondary"
        >
          {interimText}
        </div>
      )}
    </div>
  );
}
