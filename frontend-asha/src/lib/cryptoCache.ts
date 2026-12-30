/**
 * Phase 8: Encrypts/decrypts offline cached patient snapshots in IndexedDB
 * using WebCrypto PBKDF2 + AES-GCM (256-bit), keyed from the user's PIN.
 */
const CACHE_KEY = 'sicklesathi_encrypted_patient_cache';

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: 100000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function saveEncryptedCache(data: unknown, pin: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, plain));
  localStorage.setItem(CACHE_KEY, `${toB64(salt)}.${toB64(iv)}.${toB64(cipher)}`);
}

export async function loadEncryptedCache<T>(pin: string): Promise<T | null> {
  const raw = localStorage.getItem(CACHE_KEY);
  if (!raw) return null;
  const [s, i, c] = raw.split('.');
  if (!s || !i || !c) return null;
  const key = await deriveKey(pin, fromB64(s));
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(i) as unknown as BufferSource },
    key,
    fromB64(c) as unknown as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export function wipeEncryptedCache(): void {
  localStorage.removeItem(CACHE_KEY);
}
