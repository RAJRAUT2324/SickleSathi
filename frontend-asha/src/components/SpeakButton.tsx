import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Square, Volume2 } from 'lucide-react';
import { speechLocaleForLanguage } from '../lib/voiceTranscript';

interface SpeakButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
}

/**
 * Multilanguage browser speechSynthesis Read-Aloud control (en-IN / mr-IN / hi-IN).
 * - Play / Stop toggle
 * - Selects matching Indic/English voice when available
 * - Cancels speech cleanly on unmount
 * - Hides gracefully if browser does not support speechSynthesis
 */
export function SpeakButton({ text, label, compact = false }: SpeakButtonProps) {
  const { t, i18n } = useTranslation();
  const [speaking, setSpeaking] = useState(false);

  const supported = useMemo(() => {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }, []);

  useEffect(() => {
    return () => {
      if (supported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [supported]);

  if (!supported || !text.trim()) {
    return null;
  }

  const handleToggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }

    synth.cancel();
    const targetLocale = speechLocaleForLanguage(i18n.language || 'en');
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = targetLocale;
    utt.rate = 0.95;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const exactMatch = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    const langPrefix = targetLocale.slice(0, 2).toLowerCase();
    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (exactMatch || prefixMatch) {
      utt.voice = exactMatch || prefixMatch || null;
    }

    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);

    setSpeaking(true);
    synth.speak(utt);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={speaking}
      className={`ss-transition inline-flex items-center gap-1.5 rounded-control border font-semibold whitespace-nowrap ${
        compact ? 'min-h-[32px] px-2.5 py-1 text-xs' : 'min-h-[38px] px-3 py-1.5 text-sm'
      } ${
        speaking
          ? 'border-brand bg-brand-tint text-brand'
          : 'border-border bg-white text-ink hover:bg-surface hover:border-brand/40'
      }`}
    >
      {speaking ? (
        <Square className={compact ? 'h-3 w-3 shrink-0 fill-current' : 'h-3.5 w-3.5 shrink-0 fill-current'} />
      ) : (
        <Volume2 className={compact ? 'h-3.5 w-3.5 shrink-0 text-brand' : 'h-4 w-4 shrink-0 text-brand'} />
      )}
      <span>{speaking ? t('stopSpeaking', 'Stop') : label || t('speakAloud', 'Speak')}</span>
    </button>
  );
}
