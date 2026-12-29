import { useState } from 'react';
import { Lock, Printer, QrCode, Unlock } from 'lucide-react';
import { decryptAarogyaPass, encryptAarogyaPass, AarogyaPassPayload } from '../lib/aarogyaPass';
import { getStoredAuth } from '../lib/api';
import { AlertBox, Button, Card, Input } from './ui';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function AarogyaPassCard({ patientId }: { patientId: string }) {
  const [pin, setPin] = useState('');
  const [encryptedToken, setEncryptedToken] = useState<string | null>(null);
  const [decrypted, setDecrypted] = useState<AarogyaPassPayload | null>(null);
  const [scanPin, setScanPin] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setError(null);
    if (pin.length < 4) {
      setError('Enter a family PIN of at least 4 digits/characters.');
      return;
    }
    try {
      const auth = getStoredAuth();
      const res = await fetch(`${API_BASE}/patients/${patientId}/pass`, {
        headers: auth?.token ? { Authorization: `Bearer ${auth.token}` } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as AarogyaPassPayload;
      const token = await encryptAarogyaPass(payload, pin);
      setEncryptedToken(token);
      setScanInput(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to generate Aarogya Pass');
    }
  };

  const handleDecrypt = async () => {
    setError(null);
    setDecrypted(null);
    try {
      setDecrypted(await decryptAarogyaPass(scanInput, scanPin));
    } catch {
      setError('Wrong PIN or invalid Aarogya Pass payload.');
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-brand shrink-0" />
          <h2 className="font-heading text-lg font-bold text-ink">Offline Aarogya Pass (AES-GCM)</h2>
        </div>
        {encryptedToken && (
          <Button variant="secondary" onClick={() => window.print()} className="min-h-[36px] text-xs">
            <Printer className="h-3.5 w-3.5" />
            Print Card
          </Button>
        )}
      </div>

      <p className="text-xs text-ink-secondary">
        Encrypted locally with a family-held PIN (PBKDF2 + AES-GCM). Genotype is included ONLY with active GENETIC_RESULTS consent.
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          type="password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Set family PIN (4+ chars)"
          className="flex-1"
        />
        <Button onClick={handleGenerate}>
          <Lock className="h-4 w-4" />
          Encrypt Pass
        </Button>
      </div>

      {encryptedToken && (
        <div className="rounded-control border border-border bg-surface p-3 space-y-2">
          <p className="text-xs font-semibold text-ink">Encrypted Pass Payload (safe to print or store offline):</p>
          <p className="font-mono text-[11px] break-all text-ink-secondary">{encryptedToken}</p>
        </div>
      )}

      <div className="border-t border-border pt-3 space-y-2">
        <p className="text-xs font-semibold text-ink">Offline Pass Scanner / Decrypter</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="text"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            placeholder="Paste SSP1... token"
            className="flex-1"
          />
          <Input
            type="password"
            value={scanPin}
            onChange={(e) => setScanPin(e.target.value)}
            placeholder="Family PIN"
            className="sm:w-36"
          />
          <Button variant="secondary" onClick={handleDecrypt}>
            <Unlock className="h-4 w-4" />
            Decrypt
          </Button>
        </div>
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {decrypted && (
        <div className="rounded-control border border-risk-low bg-risk-lowBg p-3 text-sm space-y-1">
          <p><strong>Ref:</strong> {decrypted.patientRef} (sig: {decrypted.signature})</p>
          <p><strong>Blood Group:</strong> {decrypted.bloodGroup || 'Unknown'}</p>
          <p><strong>Allergies:</strong> {decrypted.allergies?.length ? decrypted.allergies.join(', ') : 'None recorded'}</p>
          {decrypted.isPregnant && <p><strong>Pregnancy:</strong> Trimester {decrypted.trimester || '?'}</p>}
          <p>
            <strong>Genotype:</strong>{' '}
            {decrypted.genotypeIncluded ? decrypted.genotype : 'Masked (no GENETIC_RESULTS consent)'}
          </p>
        </div>
      )}
    </Card>
  );
}
