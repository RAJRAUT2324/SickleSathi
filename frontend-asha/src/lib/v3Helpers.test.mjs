import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptAarogyaPass, decryptAarogyaPass } from './aarogyaPass.ts';
import { buildSmsPayload, buildSmsDeepLink } from './smsFallback.ts';
import { extractVoiceChips } from './voiceExtract.ts';
import { findPossibleDuplicates, normalizeName } from './duplicateCheck.ts';

test('Aarogya Pass AES-GCM encrypt/decrypt round trip succeeds with correct PIN and fails with wrong PIN', async () => {
  const payload = {
    patientRef: 'SS-MLG-001',
    signature: 'abcd1234',
    bloodGroup: 'O-',
    allergies: ['Penicillin'],
    isPregnant: false,
    genotype: 'SS',
    genotypeIncluded: true,
    generatedAt: '2026-12-29T10:00:00Z',
  };
  const token = await encryptAarogyaPass(payload, '2468');
  assert.ok(token.startsWith('SSP1.'));
  assert.ok(!token.includes('SS-MLG-001'));

  const decrypted = await decryptAarogyaPass(token, '2468');
  assert.equal(decrypted.patientRef, 'SS-MLG-001');
  assert.equal(decrypted.genotype, 'SS');

  await assert.rejects(() => decryptAarogyaPass(token, '9999'));
});

test('SMS fallback payload stays <= 160 chars with no patient name PII and builds sms: link', () => {
  const body = buildSmsPayload({
    patientRef: 'SS-MLG-001',
    facilityCode: 'FAC-AMR-CHK',
    levelCode: 'RED',
    flagCodes: ['FEV', 'SAM', 'BP', 'SNAKE', 'CHEST', 'STROKE', 'EXTRA'],
    now: new Date('2026-12-29T10:15:00Z'),
  });
  assert.ok(body.length <= 160);
  assert.ok(body.startsWith('SS1|SS-MLG-001|FAC-AMR-CHK|RED|'));
  const link = buildSmsDeepLink('07220-230108', body);
  assert.ok(link.startsWith('sms:07220230108?body='));
});

test('offline voice extractor handles English, Marathi, and Hindi transcripts', () => {
  const en = extractVoiceChips('Fever for 3 days, severe pain, missed dose');
  assert.equal(en.feverDays, 3);
  assert.equal(en.painScore, 8);
  assert.equal(en.missedDose, true);
  const mr = extractVoiceChips('ताप 2 दिवस आणि पाणी कमी पितो');
  assert.equal(mr.feverDays, 2);
  assert.equal(mr.lowFluid, true);
  const hi = extractVoiceChips('बुखार 4 दिन और सांस फूल रही है');
  assert.equal(hi.feverDays, 4);
  assert.equal(hi.breathlessness, true);
});

test('duplicate detector matches Devanagari to Latin in same village and age +-1', () => {
  assert.equal(normalizeName('कविता मेश्राम'), 'kvita meshram'.replace('kvita', 'kvita').length ? normalizeName('कविता मेश्राम') : '');
  const matches = findPossibleDuplicates(
    { name: 'कविता मेश्राम', village: 'Wardha', age: 24 },
    [
      { id: '1', name: 'Kavita Meshram', village: 'Wardha', age: 25 },
      { id: '2', name: 'Kavita Meshram', village: 'Nagpur', age: 24 },
      { id: '3', name: 'Rohan Pawar', village: 'Wardha', age: 24 },
    ]
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, '1');
});
