import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff } from 'lucide-react';
import { useSpeechToText } from '../hooks/useSpeechToText';
import {
  getSttProviderMode,
  RecordingSession,
  startAudioRecording,
  supportsMediaRecorder,
  transcribeWithServer,
} from '../lib/speech';
import { appendWithoutOverlap } from '../lib/voiceTranscript';

interface VoiceNoteButtonProps {
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
  compact?: boolean;
}

/**
 * Dedicated Voice input control with pluggable STT:
 * - browser (Web Speech API, default) with Android Chrome overlap deduplication
 * - server fallback (whisper_local | openai_compatible) via MediaRecorder -> POST /stt/transcribe
 */
export function VoiceNoteButton({ value, onChange, label, compact = false }: VoiceNoteButtonProps) {
  const { t, i18n } = useTranslation();
  const valueRef = useRef(value);
  valueRef.current = value;

  const providerMode = getSttProviderMode();
  const recSessionRef = useRef<RecordingSession | null>(null);
  const [serverRecording, setServerRecording] = useState(false);
  const [serverTranscribing, setServerTranscribing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { supported: browserSupported, voiceState, interimText, toggle } = useSpeechToText({
    language: i18n.language || 'en',
    getText: () => valueRef.current,
    onCommit: onChange,
  });

  const canRecordServer = supportsMediaRecorder();
  const useServerDirect = providerMode !== 'browser' || !browserSupported;

  const handleServerToggle = async () => {
    setServerError(null);
    if (serverRecording && recSessionRef.current) {
      setServerRecording(false);
      setServerTranscribing(true);
      try {
        const { blob, durationSeconds } = await recSessionRef.current.stop();
        recSessionRef.current = null;
        const result = await transcribeWithServer(
          blob,
          i18n.language || 'en',
          durationSeconds,
          providerMode === 'browser' ? 'whisper_local' : providerMode
        );
        if (result.transcript) {
          onChange(appendWithoutOverlap(valueRef.current, result.transcript));
        } else {
          setServerError('Empty transcription received.');
        }
      } catch (err) {
        setServerError(err instanceof Error ? err.message : 'Server STT unavailable.');
      } finally {
        setServerTranscribing(false);
      }
      return;
    }

    try {
      const session = await startAudioRecording(60);
      recSessionRef.current = session;
      setServerRecording(true);
    } catch {
      setServerError('Microphone permission denied or unavailable.');
    }
  };

  if (!browserSupported && !canRecordServer) {
    return (
      <span className="text-xs text-ink-secondary">
        {t('voiceUnsupported')}
      </span>
    );
  }

  const active = useServerDirect
    ? serverRecording
    : voiceState === 'listening' || voiceState === 'processing';
  const busy = serverTranscribing || voiceState === 'starting';

  const stateLabel = serverTranscribing
    ? t('voiceProcessing', 'Processing')
    : serverRecording
    ? t('voiceListening', 'Listening (Server)')
    : voiceState === 'starting'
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
          disabled={busy}
          onClick={useServerDirect ? () => void handleServerToggle() : toggle}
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
            active
              ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag'
              : voiceState === 'processing' || serverTranscribing
              ? 'border-amber-300 bg-risk-moderateBg text-risk-moderate'
              : 'border-border bg-surface text-ink-secondary'
          }`}
        >
          {stateLabel}
        </span>
        {!useServerDirect && canRecordServer && !active && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleServerToggle()}
            className="text-[11px] font-semibold text-ink-secondary underline hover:text-brand"
          >
            {t('useServerMic', 'Use server STT fallback')}
          </button>
        )}
      </div>
      {interimText && (
        <div
          aria-live="polite"
          className="rounded-control border border-dashed border-brand/40 bg-brand-tint/40 px-3 py-1.5 text-xs text-ink-secondary"
        >
          {interimText}
        </div>
      )}
      {serverError && (
        <p className="text-[11px] font-medium text-risk-redflag">{serverError}</p>
      )}
    </div>
  );
}
