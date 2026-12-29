/**
 * Builds coded, PII-free SMS fallback payload (<= 160 chars) and sms: deep link.
 * Never includes patient names or free-text notes.
 */
function sanitize(raw: string | undefined, maxLen: number, fallback: string): string {
  if (!raw) return fallback;
  const clean = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return (clean || fallback).slice(0, maxLen);
}

export function buildSmsPayload(params: {
  version?: string;
  patientRef: string;
  facilityCode?: string;
  levelCode: string;
  flagCodes: string[];
  now?: Date;
}): string {
  const ver = params.version || 'SS1';
  const ref = sanitize(params.patientRef, 16, 'REF');
  const fac = sanitize(params.facilityCode, 14, 'PHC');
  const lvl = sanitize(params.levelCode, 10, 'RED');
  const flags =
    params.flagCodes.length > 0
      ? [...new Set(params.flagCodes.map((f) => sanitize(f, 8, 'RF')))].slice(0, 6).join(',')
      : 'RF';
  const d = params.now || new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ts = `${String(d.getUTCFullYear()).slice(-2)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(
    d.getUTCHours()
  )}${pad(d.getUTCMinutes())}`;
  const body = `${ver}|${ref}|${fac}|${lvl}|${flags}|${ts}`;
  return body.slice(0, 160);
}

export function buildSmsDeepLink(phone: string, payload: string): string {
  const target = (phone || '108').replace(/[^0-9+]/g, '') || '108';
  return `sms:${target}?body=${encodeURIComponent(payload.slice(0, 160))}`;
}
