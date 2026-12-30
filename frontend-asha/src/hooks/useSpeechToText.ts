import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  processRecognitionEvent,
  RecognitionEventLike,
  speechLocaleForLanguage,
  VoiceState,
} from '../lib/voiceTranscript';

interface SpeechRecognitionHandle {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: RecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface UseSpeechToTextOptions {
  language: string;
  getText: () => string;
  onCommit: (nextText: string) => void;
}

export function useSpeechToText({ language, getText, onCommit }: UseSpeechToTextOptions) {
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const stoppedRef = useRef(true);
  const seenFinalRef = useRef<Set<number>>(new Set());
  const getTextRef = useRef(getText);
  const onCommitRef = useRef(onCommit);

  getTextRef.current = getText;
  onCommitRef.current = onCommit;

  const [voiceState, setVoiceState] = useState<VoiceState>('stopped');
  const [interimText, setInterimText] = useState('');

  const supported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Create exactly one SpeechRecognition instance; clean up safely under React StrictMode
  useEffect(() => {
    if (!supported) return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionHandle;
      webkitSpeechRecognition?: new () => SpeechRecognitionHandle;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      if (!stoppedRef.current) {
        setVoiceState('listening');
      }
    };

    rec.onresult = (event) => {
      if (stoppedRef.current) return;
      const current = getTextRef.current();
      const res = processRecognitionEvent(current, event, stoppedRef.current, seenFinalRef.current);
      setInterimText(res.interimText);
      if (res.interimText) {
        setVoiceState('processing');
      } else if (!stoppedRef.current) {
        setVoiceState('listening');
      }
      if (res.addedFinalCount > 0 && res.committedText !== current) {
        onCommitRef.current(res.committedText);
      }
    };

    rec.onerror = () => {
      stoppedRef.current = true;
      setInterimText('');
      setVoiceState('stopped');
    };

    rec.onend = () => {
      stoppedRef.current = true;
      setInterimText('');
      setVoiceState('stopped');
    };

    recognitionRef.current = rec;

    return () => {
      stoppedRef.current = true;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
      recognitionRef.current = null;
    };
  }, [supported]);

  const stop = useCallback(() => {
    stoppedRef.current = true;
    setInterimText('');
    setVoiceState('stopped');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
  }, []);

  const toggle = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;

    if (voiceState === 'listening' || voiceState === 'processing') {
      stop();
      return;
    }
    if (voiceState === 'starting') return;

    stoppedRef.current = false;
    seenFinalRef.current = new Set();
    setInterimText('');
    rec.lang = speechLocaleForLanguage(language);
    setVoiceState('starting');
    try {
      rec.start();
    } catch {
      stoppedRef.current = true;
      setVoiceState('stopped');
    }
  }, [language, stop, voiceState]);

  return {
    supported,
    voiceState,
    interimText,
    toggle,
    stop,
  };
}
