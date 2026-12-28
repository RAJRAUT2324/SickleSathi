import { CreateEventPayload } from '../types';

export interface RedFlagOption {
  id: string;
  labelKey: string;
  defaultLabel: string;
}

export const RED_FLAG_OPTIONS: RedFlagOption[] = [
  { id: 'chest_pain_or_breathlessness', labelKey: 'rf_chest', defaultLabel: 'Chest pain or breathlessness' },
  { id: 'severe_abdominal_pain_distension', labelKey: 'rf_abdomen', defaultLabel: 'Severe abdominal pain with distension' },
  { id: 'pain_with_severe_pallor', labelKey: 'rf_pallor', defaultLabel: 'Pain with severe pallor' },
  { id: 'joint_swelling_or_redness', labelKey: 'rf_joint', defaultLabel: 'Joint swelling or redness' },
  { id: 'severe_headache_or_limb_weakness', labelKey: 'rf_headache', defaultLabel: 'Severe headache or limb weakness' },
  { id: 'stroke_signs', labelKey: 'rf_stroke', defaultLabel: 'Stroke signs (face droop, arm weakness, slurred speech)' },
  { id: 'any_fever_or_infection', labelKey: 'rf_fever', defaultLabel: 'Any fever or infection' },
  { id: 'severe_illness_child_under_2', labelKey: 'rf_under2', defaultLabel: 'Severe illness in a child under 2 years' },
];

/**
 * Local on-device red-flag check. Runs immediately even when offline.
 * Red flags ALWAYS override scores and ML predictions with "Refer Immediately".
 */
export function evaluateLocalRedFlags(payload: CreateEventPayload, patientAge?: number): string[] {
  const triggered = new Set<string>(payload.redFlagCodes ?? []);

  if (payload.type === 'breathlessness') {
    triggered.add('chest_pain_or_breathlessness');
  }
  if (payload.type === 'fever' || payload.type === 'infection' || (payload.feverDays ?? 0) >= 1) {
    triggered.add('any_fever_or_infection');
  }
  if (payload.type === 'pain' && payload.severePallor) {
    triggered.add('pain_with_severe_pallor');
  }
  if (
    patientAge !== undefined &&
    patientAge < 2 &&
    ((payload.severity ?? 0) >= 6 || payload.type === 'fever' || payload.type === 'breathlessness' || payload.severePallor)
  ) {
    triggered.add('severe_illness_child_under_2');
  }

  return Array.from(triggered).map((code) => {
    const found = RED_FLAG_OPTIONS.find((o) => o.id === code);
    return found ? found.defaultLabel : code;
  });
}
