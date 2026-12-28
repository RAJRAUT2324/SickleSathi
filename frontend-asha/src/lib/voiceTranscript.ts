export type VoiceState = 'stopped' | 'starting' | 'listening' | 'processing';

export interface RecognitionAlternativeLike {
  transcript: string;
}

export interface RecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternativeLike;
}

export interface RecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: RecognitionResultLike;
  };
}

/**
 * Normalizes whitespace for overlap comparison while preserving readable spacing.
 */
function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Appends a final spoken fragment onto committed text while preventing Android Chrome's
 * duplicated tail/prefix repetition bug (e.g. "patient has" + "has fever" -> "patient has fever",
 * or "fever two days" + "fever two days" -> "fever two days").
 */
export function appendWithoutOverlap(committed: string, incomingFinal: string): string {
  const base = cleanSpaces(committed);
  const next = cleanSpaces(incomingFinal);
  if (!next) return base;
  if (!base) return next;

  const baseWords = base.split(' ');
  const nextWords = next.split(' ');
  const lowerBase = baseWords.map((w) => w.toLowerCase());
  const lowerNext = nextWords.map((w) => w.toLowerCase());

  // Check if entire incoming text is already the suffix of committed text
  if (lowerNext.length <= lowerBase.length) {
    const start = lowerBase.length - lowerNext.length;
    const exactSuffix = lowerNext.every((w, i) => lowerBase[start + i] === w);
    if (exactSuffix) {
      return base;
    }
  }

  // Check if committed text already contains the full incoming phrase as a prefix of a repeated final emission
  const maxOverlap = Math.min(lowerBase.length, lowerNext.length);
  let bestOverlap = 0;
  for (let len = maxOverlap; len >= 1; len--) {
    let match = true;
    for (let i = 0; i < len; i++) {
      if (lowerBase[lowerBase.length - len + i] !== lowerNext[i]) {
        match = false;
        break;
      }
    }
    if (match) {
      bestOverlap = len;
      break;
    }
  }

  const remaining = nextWords.slice(bestOverlap);
  if (remaining.length === 0) return base;
  return `${base} ${remaining.join(' ')}`;
}

export interface ProcessResultOutput {
  committedText: string;
  interimText: string;
  addedFinalCount: number;
}

/**
 * Pure reducer for Web Speech API `onresult` events.
 * - Ignores events when `stopped === true`.
 * - Iterates strictly from `event.resultIndex` to avoid re-committing earlier results.
 * - Commits ONLY entries where `isFinal === true`, with Android Chrome overlap deduplication.
 * - Keeps interim (non-final) text in a separate string strictly for display.
 */
export function processRecognitionEvent(
  currentCommitted: string,
  event: RecognitionEventLike,
  stopped: boolean,
  seenFinalIndices?: Set<number>
): ProcessResultOutput {
  if (stopped) {
    return {
      committedText: currentCommitted,
      interimText: '',
      addedFinalCount: 0,
    };
  }

  let committed = currentCommitted;
  let interim = '';
  let addedFinalCount = 0;
  const startIdx = Math.max(0, event.resultIndex || 0);

  for (let i = startIdx; i < event.results.length; i++) {
    const res = event.results[i];
    if (!res || !res[0]) continue;
    const transcript = cleanSpaces(res[0].transcript || '');
    if (!transcript) continue;

    if (res.isFinal) {
      if (seenFinalIndices && seenFinalIndices.has(i)) {
        continue;
      }
      const updated = appendWithoutOverlap(committed, transcript);
      if (updated !== cleanSpaces(committed)) {
        addedFinalCount++;
      }
      committed = updated;
      if (seenFinalIndices) {
        seenFinalIndices.add(i);
      }
    } else {
      interim = interim ? `${interim} ${transcript}` : transcript;
    }
  }

  return {
    committedText: committed,
    interimText: interim,
    addedFinalCount,
  };
}

export function speechLocaleForLanguage(lang: string): string {
  const l = (lang || 'en').toLowerCase();
  if (l.startsWith('mr')) return 'mr-IN';
  if (l.startsWith('hi')) return 'hi-IN';
  return 'en-IN';
}
