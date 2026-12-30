import { getStoredAuth } from '../api';

export type SttProviderMode = 'browser' | 'whisper_local' | 'openai_compatible';

export interface SttResult {
  transcript: string;
  language: string;
  confidence: number | null;
  provider: string;
}

export function getSttProviderMode(): SttProviderMode {
  const raw = String(import.meta.env.VITE_STT_PROVIDER || 'browser').trim().toLowerCase();
  if (raw === 'whisper_local' || raw === 'openai_compatible') return raw;
  return 'browser';
}

export function getSttServerUrl(): string {
  const base = String(import.meta.env.VITE_ML_API_URL || '/ml').replace(/\/$/, '');
  return `${base}/stt/transcribe`;
}

export function getVoiceNormalizeUrl(): string {
  const base = String(import.meta.env.VITE_ML_API_URL || '/ml').replace(/\/$/, '');
  return `${base}/voice/normalize`;
}

export function supportsMediaRecorder(): boolean {
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface RecordingSession {
  stop: () => Promise<{ blob: Blob; durationSeconds: number }>;
  cancel: () => void;
}

export async function startAudioRecording(maxSeconds = 60): Promise<RecordingSession> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
    ? 'audio/ogg;codecs=opus'
    : 'audio/webm';
  const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
  const chunks: BlobPart[] = [];
  const startedAt = Date.now();
  let stopped = false;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const cleanup = () => {
    stream.getTracks().forEach((t) => t.stop());
  };

  const stopPromise = new Promise<{ blob: Blob; durationSeconds: number }>((resolve) => {
    recorder.onstop = () => {
      cleanup();
      const durationSeconds = Math.max(0.5, (Date.now() - startedAt) / 1000);
      resolve({ blob: new Blob(chunks, { type: preferredMime }), durationSeconds });
    };
  });

  const autoStopTimer = setTimeout(() => {
    if (!stopped && recorder.state !== 'inactive') {
      stopped = true;
      recorder.stop();
    }
  }, Math.min(60, maxSeconds) * 1000);

  recorder.start();

  return {
    stop: async () => {
      clearTimeout(autoStopTimer);
      if (!stopped && recorder.state !== 'inactive') {
        stopped = true;
        recorder.stop();
      }
      return stopPromise;
    },
    cancel: () => {
      clearTimeout(autoStopTimer);
      stopped = true;
      if (recorder.state !== 'inactive') recorder.stop();
      cleanup();
    },
  };
}

export async function transcribeWithServer(
  blob: Blob,
  language: string,
  durationSeconds: number,
  providerOverride?: SttProviderMode
): Promise<SttResult> {
  if (blob.size > 5 * 1024 * 1024) {
    throw new Error('Recording exceeds 5 MB limit.');
  }
  const auth = getStoredAuth();
  const headers: Record<string, string> = {};
  if (auth?.token) headers.Authorization = `Bearer ${auth.token}`;

  const form = new FormData();
  const ext = blob.type.includes('ogg') ? 'ogg' : 'webm';
  form.append('file', blob, `note.${ext}`);
  form.append('language', (language || 'en').slice(0, 2));
  form.append('duration_seconds', String(Math.min(60, Math.round(durationSeconds * 10) / 10)));
  if (providerOverride && providerOverride !== 'browser') {
    form.append('provider', providerOverride);
  }

  const res = await fetch(getSttServerUrl(), {
    method: 'POST',
    headers,
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Server STT failed (${res.status})`);
  }
  return (await res.json()) as SttResult;
}

export interface NormalizedVoiceNoteResult {
  deidentified_transcript: string;
  cleaned_note: string;
  english_copy: string;
  extracted: {
    symptoms: string[];
    feverDays: number | null;
    painScore: number | null;
    lowFluid: boolean;
    breathlessness: boolean;
    pallorOrYellowEyes: boolean;
    missedDose: boolean;
    durationsDays: number[];
    numbers: string[];
  };
  llm_used: boolean;
  rejected_reason: string | null;
  confirmed_required: boolean;
}

export async function normalizeVoiceNoteApi(
  transcript: string,
  language: string,
  patientNameTokens: string[]
): Promise<NormalizedVoiceNoteResult> {
  const res = await fetch(getVoiceNormalizeUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      language: (language || 'en').slice(0, 2),
      patient_name_tokens: patientNameTokens,
    }),
  });
  if (!res.ok) {
    throw new Error(`Normalize request failed (${res.status})`);
  }
  return (await res.json()) as NormalizedVoiceNoteResult;
}
