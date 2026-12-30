/**
 * Client-side deterministic multilingual (EN / MR / HI) voice field extractor for SCD signs.
 * Mirrors backend VoiceExtractService so chips work 100% offline.
 */
export interface VoiceChips {
  symptoms: string[];
  feverDays: number | null;
  painScore: number | null;
  lowFluid: boolean;
  breathlessness: boolean;
  pallorOrYellowEyes: boolean;
  missedDose: boolean;
}

const hasAny = (hay: string, words: string[]) => words.some((w) => hay.includes(w.toLowerCase()));

export function extractVoiceChips(transcript: string): VoiceChips {
  const raw = (transcript || '').trim();
  const lower = raw.toLowerCase();
  const symptoms: string[] = [];

  const fever = hasAny(lower, ['fever', 'temp', 'ताप', 'बुखार']);
  const severePain = hasAny(lower, ['severe pain', 'तीव्र वेदना', 'बहुत दर्द', 'खूप दुखत']);
  const pain = severePain || hasAny(lower, ['pain', 'ache', 'दुखत', 'वेदना', 'दर्द']);
  const lowFluid = hasAny(lower, ['low fluid', 'dehydrat', 'less water', 'कमी पाणी', 'पाणी कमी', 'कम पानी']);
  const breathlessness = hasAny(lower, ['breath', 'chest pain', 'श्वास', 'छातीत', 'सांस', 'सीने में']);
  const pallorOrYellowEyes = hasAny(lower, ['pale', 'pallor', 'yellow eyes', 'फिकट', 'पिवळे डोळे', 'पीला', 'पीलापन']);
  const missedDose = hasAny(lower, ['missed dose', 'skipped', 'forgot medicine', 'गोळी चुकली', 'औषध विसरल', 'दवा भूल', 'खुराक छूटी']);

  if (fever) symptoms.push('fever');
  if (pain) symptoms.push('pain');
  if (lowFluid) symptoms.push('low_fluid');
  if (breathlessness) symptoms.push('breathlessness');
  if (pallorOrYellowEyes) symptoms.push('pallor');
  if (missedDose) symptoms.push('missed_dose');

  let feverDays: number | null = null;
  if (fever) {
    const m = raw.match(/(\d{1,2})\s*(?:days?|दिवस|दिन)/i);
    feverDays = m ? Math.min(30, Math.max(1, parseInt(m[1], 10))) : 1;
  }

  return {
    symptoms,
    feverDays,
    painScore: severePain ? 8 : pain ? 5 : null,
    lowFluid,
    breathlessness,
    pallorOrYellowEyes,
    missedDose,
  };
}
