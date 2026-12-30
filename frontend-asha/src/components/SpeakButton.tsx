import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pause, Play, Square, Volume2, VolumeX } from 'lucide-react';
import {
  cancelSpeech,
  getTtsSnapshot,
  pauseSpeech,
  resumeSpeech,
  setTtsMuted,
  setTtsRate,
  setVoiceLangChoice,
  speakText,
  subscribeTts,
  TtsRate,
  TtsStatusSnapshot,
} from '../lib/speech';

interface SpeakButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
}

/**
 * Read-Aloud control backed by the shared sentence-queued speech service.
 * Controls: Play, Pause, Resume, Stop, Speed (0.8x, 1x, 1.2x), Voice language (app | English), Mute.
 */
export function SpeakButton({ text, label, compact = false }: SpeakButtonProps) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [snap, setSnap] = useState<TtsStatusSnapshot>(() => getTtsSnapshot());

  useEffect(() => subscribeTts(setSnap), []);

  useEffect(() => {
    return () => {
      if (getTtsSnapshot().activeUtteranceId === id) {
        cancelSpeech();
      }
    };
  }, [id]);

  if (!text.trim()) return null;

  const isMine = snap.activeUtteranceId === id;
  const isPlaying = isMine && snap.state === 'playing';
  const isPaused = isMine && snap.state === 'paused';
  const appLangCode = (i18n.language || 'en').slice(0, 2).toUpperCase();

  return (
    <div className={compact ? 'inline-flex flex-col items-end gap-1' : 'space-y-1.5'}>
      <div className="flex flex-wrap items-center gap-1.5">
        {!isPlaying && !isPaused ? (
          <button
            type="button"
            disabled={snap.muted}
            onClick={() => void speakText(text, i18n.language || 'en', id)}
            className={`ss-transition inline-flex items-center gap-1.5 rounded-control border border-border bg-white font-semibold text-ink hover:bg-surface hover:border-brand/40 disabled:opacity-50 whitespace-nowrap ${
              compact ? 'min-h-[32px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-sm'
            }`}
          >
            <Volume2 className={compact ? 'h-3.5 w-3.5 shrink-0 text-brand' : 'h-4 w-4 shrink-0 text-brand'} />
            <span>{label || t('speakAloud', 'Speak')}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => (isPaused ? resumeSpeech() : pauseSpeech())}
              className={`inline-flex items-center gap-1 rounded-control border border-brand bg-brand-tint font-semibold text-brand whitespace-nowrap ${
                compact ? 'min-h-[32px] px-2 py-1 text-xs' : 'min-h-[38px] px-2.5 py-1.5 text-sm'
              }`}
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{isPaused ? t('resume', 'Resume') : t('pause', 'Pause')}</span>
            </button>
            <button
              type="button"
              onClick={cancelSpeech}
              aria-label={t('stopSpeaking', 'Stop')}
              className={`inline-flex items-center gap-1 rounded-control border border-border bg-white font-semibold text-ink hover:bg-surface whitespace-nowrap ${
                compact ? 'min-h-[32px] px-2 py-1 text-xs' : 'min-h-[38px] px-2.5 py-1.5 text-sm'
              }`}
            >
              <Square className="h-3 w-3 fill-current" />
              <span>{t('stopSpeaking', 'Stop')}</span>
            </button>
          </>
        )}

        {!compact && (
          <>
            <select
              aria-label="Speech speed"
              value={snap.rate}
              onChange={(e) => setTtsRate(Number(e.target.value) as TtsRate)}
              className="min-h-[36px] rounded-control border border-border bg-white px-2 text-xs font-semibold text-ink"
            >
              <option value={0.8}>0.8x</option>
              <option value={1}>1x</option>
              <option value={1.2}>1.2x</option>
            </select>

            <select
              aria-label="Voice language"
              value={snap.voiceLangChoice}
              onChange={(e) => setVoiceLangChoice(e.target.value === 'en' ? 'en' : 'app')}
              className="min-h-[36px] rounded-control border border-border bg-white px-2 text-xs font-semibold text-ink"
            >
              <option value="app">{appLangCode}</option>
              <option value="en">EN</option>
            </select>

            <button
              type="button"
              aria-label={snap.muted ? 'Unmute voice' : 'Mute voice'}
              onClick={() => setTtsMuted(!snap.muted)}
              className={`inline-flex min-h-[36px] items-center justify-center rounded-control border px-2 text-xs font-semibold ${
                snap.muted ? 'border-risk-redflag bg-risk-redflagBg text-risk-redflag' : 'border-border bg-white text-ink-secondary'
              }`}
            >
              {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </>
        )}
      </div>

      {isMine && snap.voiceNotice && (
        <p className="text-[11px] font-medium text-risk-moderate">{snap.voiceNotice}</p>
      )}
    </div>
  );
}
