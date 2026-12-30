import { speechLocaleForLanguage } from '../voiceTranscript';

export type TtsProviderMode = 'browser' | 'server';
export type TtsRate = 0.8 | 1 | 1.2;
export type VoiceLangChoice = 'app' | 'en';

export interface TtsStatusSnapshot {
  state: 'idle' | 'playing' | 'paused';
  rate: TtsRate;
  muted: boolean;
  voiceNotice: string | null;
  activeUtteranceId: string | null;
  voiceLangChoice: VoiceLangChoice;
}

export interface TtsProvider {
  speakSentence(sentence: string, locale: string, rate: TtsRate): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
}

const RATE_STORAGE_KEY = 'sicklesathi_tts_rate';
const LANG_CHOICE_KEY = 'sicklesathi_tts_lang_choice';
const MUTE_KEY = 'sicklesathi_tts_muted';

const listeners = new Set<(snap: TtsStatusSnapshot) => void>();

let currentVoices: SpeechSynthesisVoice[] = [];
let voicesLoaded = false;
let sentenceQueue: string[] = [];
let queueIndex = 0;
let pauseTimer: ReturnType<typeof setTimeout> | null = null;
let serverAudio: HTMLAudioElement | null = null;
let generation = 0;

let state: TtsStatusSnapshot = {
  state: 'idle',
  rate: loadRate(),
  muted: typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === 'true',
  voiceNotice: null,
  activeUtteranceId: null,
  voiceLangChoice: loadVoiceLangChoice(),
};

function loadRate(): TtsRate {
  if (typeof localStorage === 'undefined') return 1;
  const v = Number(localStorage.getItem(RATE_STORAGE_KEY));
  return v === 0.8 || v === 1.2 ? v : 1;
}

function loadVoiceLangChoice(): VoiceLangChoice {
  if (typeof localStorage === 'undefined') return 'app';
  return localStorage.getItem(LANG_CHOICE_KEY) === 'en' ? 'en' : 'app';
}

function emit(patch: Partial<TtsStatusSnapshot>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function subscribeTts(listener: (snap: TtsStatusSnapshot) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export function getTtsSnapshot(): TtsStatusSnapshot {
  return state;
}

export function getTtsProviderMode(): TtsProviderMode {
  const mode = String(import.meta.env.VITE_TTS_PROVIDER || 'browser').toLowerCase();
  return mode === 'server' ? 'server' : 'browser';
}

export function setTtsRate(rate: TtsRate) {
  try {
    localStorage.setItem(RATE_STORAGE_KEY, String(rate));
  } catch {
    // ignore storage failures
  }
  emit({ rate });
}

export function setVoiceLangChoice(choice: VoiceLangChoice) {
  try {
    localStorage.setItem(LANG_CHOICE_KEY, choice);
  } catch {
    // ignore
  }
  emit({ voiceLangChoice: choice });
}

export function setTtsMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore
  }
  if (muted) cancelSpeech();
  emit({ muted });
}

export function splitIntoSentences(text: string): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [clean];
}

export function resolveEffectiveLang(appLang: string, choice: VoiceLangChoice): string {
  return choice === 'en' ? 'en' : (appLang || 'en').slice(0, 2).toLowerCase();
}

function ensureVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const synth = window.speechSynthesis;
  const now = synth.getVoices ? synth.getVoices() : [];
  if (now.length > 0) {
    currentVoices = now;
    voicesLoaded = true;
    return Promise.resolve(now);
  }
  if (voicesLoaded) return Promise.resolve(currentVoices);

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      currentVoices = synth.getVoices ? synth.getVoices() : [];
      voicesLoaded = true;
      resolve(currentVoices);
    };
    const prev = synth.onvoiceschanged;
    synth.onvoiceschanged = (ev) => {
      if (typeof prev === 'function') prev.call(synth, ev);
      finish();
    };
    setTimeout(finish, 600);
  });
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  targetLocale: string
): { voice: SpeechSynthesisVoice | null; notice: string | null; effectiveLocale: string } {
  const lower = targetLocale.toLowerCase();
  const prefix = lower.slice(0, 2);
  const exact = voices.find((v) => v.lang.toLowerCase() === lower);
  if (exact) return { voice: exact, notice: null, effectiveLocale: targetLocale };

  const pref = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (pref) return { voice: pref, notice: null, effectiveLocale: pref.lang };

  if (prefix === 'mr') {
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiVoice) {
      return {
        voice: hiVoice,
        notice: 'No Marathi voice on this device — using Hindi voice fallback.',
        effectiveLocale: hiVoice.lang,
      };
    }
    return {
      voice: null,
      notice: 'No Marathi voice on this device — using default voice (configure server TTS for Marathi).',
      effectiveLocale: 'hi-IN',
    };
  }
  return { voice: null, notice: null, effectiveLocale: targetLocale };
}

function clearTimer() {
  if (pauseTimer !== null) {
    clearTimeout(pauseTimer);
    pauseTimer = null;
  }
}

export function cancelSpeech() {
  generation += 1;
  clearTimer();
  sentenceQueue = [];
  queueIndex = 0;
  if (serverAudio) {
    try {
      serverAudio.pause();
      serverAudio.src = '';
    } catch {
      // ignore
    }
    serverAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emit({ state: 'idle', activeUtteranceId: null });
}

export function pauseSpeech() {
  if (state.state !== 'playing') return;
  if (serverAudio) {
    serverAudio.pause();
    emit({ state: 'paused' });
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.pause();
    } catch {
      // ignore
    }
    emit({ state: 'paused' });
  }
}

export function resumeSpeech() {
  if (state.state !== 'paused') return;
  if (serverAudio) {
    void serverAudio.play();
    emit({ state: 'playing' });
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
    emit({ state: 'playing' });
  }
}

async function speakViaServer(text: string, lang: string, rate: TtsRate, myGen: number): Promise<boolean> {
  const endpoint = String(import.meta.env.VITE_TTS_ENDPOINT || '').trim();
  if (!endpoint) return false;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language: lang, rate }),
    });
    if (!res.ok || myGen !== generation) return false;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = rate;
    serverAudio = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      void audio.play().catch(() => resolve());
    });
    serverAudio = null;
    return true;
  } catch {
    return false;
  }
}

export async function speakText(
  text: string,
  appLang: string,
  utteranceId?: string
): Promise<void> {
  if (state.muted || !text.trim()) return;
  cancelSpeech();
  const myGen = generation;
  const effLang = resolveEffectiveLang(appLang, state.voiceLangChoice);
  const targetLocale = speechLocaleForLanguage(effLang);
  const sentences = splitIntoSentences(text);
  if (sentences.length === 0) return;

  sentenceQueue = sentences;
  queueIndex = 0;
  emit({ state: 'playing', activeUtteranceId: utteranceId || 'default', voiceNotice: null });

  const provider = getTtsProviderMode();
  if (provider === 'server' || (effLang === 'mr' && String(import.meta.env.VITE_TTS_ENDPOINT || '').trim())) {
    const ok = await speakViaServer(text, effLang, state.rate, myGen);
    if (ok) {
      if (myGen === generation) emit({ state: 'idle', activeUtteranceId: null });
      return;
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    emit({ state: 'idle', activeUtteranceId: null, voiceNotice: 'Speech playback is not supported on this browser.' });
    return;
  }

  const voices = await ensureVoicesLoaded();
  if (myGen !== generation) return;
  const picked = pickVoice(voices, targetLocale);
  emit({ voiceNotice: picked.notice });

  const synth = window.speechSynthesis;
  const speakNext = () => {
    if (myGen !== generation) return;
    if (queueIndex >= sentenceQueue.length) {
      emit({ state: 'idle', activeUtteranceId: null });
      return;
    }
    const sentence = sentenceQueue[queueIndex++];
    const utt = new SpeechSynthesisUtterance(sentence);
    utt.lang = picked.effectiveLocale;
    utt.rate = state.rate;
    if (picked.voice) utt.voice = picked.voice;

    utt.onend = () => {
      if (myGen !== generation) return;
      pauseTimer = setTimeout(speakNext, 180);
    };
    utt.onerror = () => {
      if (myGen !== generation) return;
      pauseTimer = setTimeout(speakNext, 120);
    };
    synth.speak(utt);
  };

  speakNext();
}

// Cancel immediately on browser navigation
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', cancelSpeech);
  window.addEventListener('hashchange', cancelSpeech);
}
