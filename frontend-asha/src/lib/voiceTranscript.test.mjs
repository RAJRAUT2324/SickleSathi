import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendWithoutOverlap,
  processRecognitionEvent,
  speechLocaleForLanguage,
} from './voiceTranscript.ts';

function makeEvent(resultIndex, items) {
  const results = items.map((item) => {
    const entry = [{ transcript: item.transcript }];
    entry.isFinal = item.isFinal;
    return entry;
  });
  return { resultIndex, results };
}

test('commits only final results and keeps interim text separate', () => {
  const seen = new Set();
  const r1 = processRecognitionEvent(
    '',
    makeEvent(0, [{ transcript: 'fever for', isFinal: false }]),
    false,
    seen
  );
  assert.equal(r1.committedText, '');
  assert.equal(r1.interimText, 'fever for');

  const r2 = processRecognitionEvent(
    r1.committedText,
    makeEvent(0, [{ transcript: 'fever for two days', isFinal: true }]),
    false,
    seen
  );
  assert.equal(r2.committedText, 'fever for two days');
  assert.equal(r2.interimText, '');
});

test('handles repeated Android Chrome final results without duplicating text', () => {
  const seen = new Set();
  const e1 = makeEvent(0, [
    { transcript: 'child has fever', isFinal: true },
  ]);
  const r1 = processRecognitionEvent('', e1, false, seen);
  assert.equal(r1.committedText, 'child has fever');

  // Re-emitted same index (should be skipped via seenFinalIndices)
  const r2 = processRecognitionEvent(r1.committedText, e1, false, seen);
  assert.equal(r2.committedText, 'child has fever');

  // New index containing full repeated phrase + tail overlap
  const e3 = makeEvent(1, [
    { transcript: 'child has fever', isFinal: true },
    { transcript: 'has fever and low water intake', isFinal: true },
  ]);
  const r3 = processRecognitionEvent(r2.committedText, e3, false, seen);
  assert.equal(r3.committedText, 'child has fever and low water intake');

  // Exact suffix repeated at a brand new index
  const e4 = makeEvent(2, [
    { transcript: 'child has fever', isFinal: true },
    { transcript: 'has fever and low water intake', isFinal: true },
    { transcript: 'low water intake', isFinal: true },
  ]);
  const r4 = processRecognitionEvent(r3.committedText, e4, false, seen);
  assert.equal(r4.committedText, 'child has fever and low water intake');
});

test('ignores onresult callbacks after stop()', () => {
  const seen = new Set();
  const res = processRecognitionEvent(
    'existing note',
    makeEvent(0, [{ transcript: 'should be ignored', isFinal: true }]),
    true,
    seen
  );
  assert.equal(res.committedText, 'existing note');
  assert.equal(res.interimText, '');
  assert.equal(res.addedFinalCount, 0);
});

test('appendWithoutOverlap merges boundary overlaps cleanly', () => {
  assert.equal(appendWithoutOverlap('drinking little water', 'little water today'), 'drinking little water today');
  assert.equal(appendWithoutOverlap('Fever', 'fever'), 'Fever');
  assert.equal(appendWithoutOverlap('', 'Severe pain in back'), 'Severe pain in back');
});

test('maps app language to Web Speech locale', () => {
  assert.equal(speechLocaleForLanguage('mr'), 'mr-IN');
  assert.equal(speechLocaleForLanguage('hi'), 'hi-IN');
  assert.equal(speechLocaleForLanguage('en'), 'en-IN');
});
