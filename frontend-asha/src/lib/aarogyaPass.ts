/**
 * Offline Aarogya Pass encryption & decryption using WebCrypto PBKDF2 + AES-GCM (256-bit).
 * Family holds the PIN; genotype is included ONLY when GENETIC_RESULTS consent is granted.
 */
export interface AarogyaPassPayload {
  patientRef: string;
  signature: string;
  bloodGroup?: string | null;
  allergies?: string[];
  isPregnant?: boolean;
  trimester?: number | null;
  genotype?: string | null;
  genotypeIncluded: boolean;
  generatedAt: string;
}

function toB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptAarogyaPass(payload: AarogyaPassPayload, pin: string): Promise<string> {
  if (!pin || pin.length < 4) throw new Error('PIN must be at least 4 characters');
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const plain = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, plain)
  );
  return `SSP1.${toB64(salt)}.${toB64(iv)}.${toB64(cipher)}`;
}

export async function decryptAarogyaPass(token: string, pin: string): Promise<AarogyaPassPayload> {
  const parts = token.trim().split('.');
  if (parts.length !== 4 || parts[0] !== 'SSP1') {
    throw new Error('Invalid Aarogya Pass format');
  }
  const salt = fromB64(parts[1]);
  const iv = fromB64(parts[2]);
  const cipher = fromB64(parts[3]);
  const key = await deriveKey(pin, salt);
  const plain = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    cipher as unknown as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plain)) as AarogyaPassPayload;
}
