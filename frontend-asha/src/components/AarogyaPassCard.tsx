import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ChevronDown, ChevronUp, Download, Lock, Printer, QrCode, Unlock } from 'lucide-react';
import { decryptAarogyaPass, encryptAarogyaPass, AarogyaPassPayload } from '../lib/aarogyaPass';
import { getStoredAuth } from '../lib/api';
import { PatientDetail } from '../types';
import { AlertBox } from './ui';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function AarogyaPassCard({ patient }: { patient: PatientDetail }) {
  const qrWrapperRef = useRef<HTMLDivElement | null>(null);
  const [pin, setPin] = useState('');
  const [encryptedToken, setEncryptedToken] = useState<string | null>(null);
  const [decrypted, setDecrypted] = useState<AarogyaPassPayload | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [scanPin, setScanPin] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Scannable value: AES-GCM token when encrypted, else compact public synthetic ref card JSON
  const qrValue =
    encryptedToken ||
    JSON.stringify({
      ref: patient.syntheticId,
      name: patient.name,
      age: patient.age,
      sex: patient.sex,
      village: patient.village,
      phc: patient.phc || '',
      genotype: patient.geneticConsentGranted ? patient.genotype : 'CONSENT_REQ',
    });

  const handleEncrypt = async () => {
    setError(null);
    if (pin.length < 4) {
      setError('Enter a family PIN of at least 4 characters.');
      return;
    }
    try {
      const auth = getStoredAuth();
      const res = await fetch(`${API_BASE}/patients/${patient.id}/pass`, {
        headers: auth?.token ? { Authorization: `Bearer ${auth.token}` } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as AarogyaPassPayload;
      const token = await encryptAarogyaPass(payload, pin);
      setEncryptedToken(token);
      setScanInput(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to encrypt Aarogya Pass');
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

  const handleDownloadPng = () => {
    const svgEl = qrWrapperRef.current?.querySelector('svg');
    if (!svgEl) return;

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // White card background + teal header stripe
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0F766E';
    ctx.fillRect(0, 0, canvas.width, 64);
    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

    // Header text
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 24px Inter, sans-serif';
    ctx.fillText('SickleSathi — Aarogya Health Pass', 28, 41);

    // Patient details
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.fillText(patient.name, 28, 112);

    ctx.fillStyle = '#475569';
    ctx.font = '16px Inter, sans-serif';
    ctx.fillText(`${patient.syntheticId}  ·  ${patient.age}y / ${patient.sex}`, 28, 144);
    if (patient.abhaId || patient.provisionalId) {
      ctx.fillText(`ABHA/Ref: ${patient.abhaId || patient.provisionalId}`, 28, 174);
    }
    ctx.fillText(`Village: ${patient.village}`, 28, 212);
    ctx.fillText(`PHC: ${patient.phc || '—'} ${patient.phcPhone ? `(${patient.phcPhone})` : ''}`, 28, 240);
    ctx.fillText(
      `Genotype: ${patient.geneticConsentGranted && patient.genotype ? patient.genotype : 'Consent Required'}`,
      28,
      276
    );
    ctx.fillText(`Hydroxyurea: ${patient.onHydroxyurea ? 'Yes' : 'No'}`, 28, 304);
    ctx.fillText(`Last Visit: ${patient.lastVisitDate || '—'}`, 28, 332);

    ctx.fillStyle = '#64748B';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText('Synthetic demo card · Decision-support only · Not a diagnosis', 28, 388);

    // Render SVG QR onto canvas
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(480, 96, 208, 208);
      ctx.drawImage(img, 488, 104, 192, 192);
      ctx.fillStyle = '#0F766E';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillText(encryptedToken ? 'AES-GCM Encrypted QR' : 'Scan for Summary', 514, 326);

      const link = document.createElement('a');
      link.download = `aarogya-pass-${patient.syntheticId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`;
  };

  return (
    <div className="clinical-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2">
          <QrCode className="h-5 w-5" style={{ color: '#0F766E' }} />
          <h2 className="font-heading text-lg font-bold" style={{ color: 'var(--asha-text)' }}>
            Aarogya QR Health Card
          </h2>
        </div>
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
          style={{
            backgroundColor: encryptedToken ? '#CCFBF1' : 'var(--asha-bg)',
            color: encryptedToken ? '#0F766E' : 'var(--asha-text-secondary)',
            border: '1px solid #99F6E4',
          }}
        >
          {encryptedToken ? 'Encrypted (AES-GCM)' : 'Ready to Print / Encrypt'}
        </span>
      </div>

      {/* Sleek Visual Printable Wallet ID Card */}
      <div
        className="qr-print-card overflow-hidden rounded-[14px]"
        style={{ border: '2px solid #0F766E', backgroundColor: '#FFFFFF' }}
      >
        <div
          className="flex items-center justify-between px-4 py-2.5 text-white"
          style={{ backgroundColor: '#0F766E' }}
        >
          <span className="font-heading text-sm font-bold tracking-tight">SickleSathi · Aarogya Pass</span>
          <span className="text-[11px] font-semibold opacity-90">{patient.syntheticId}</span>
        </div>

        <div className="p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start justify-between">
          <div className="space-y-2 text-xs min-w-0 flex-1">
            <div>
              <p className="font-heading text-lg font-bold" style={{ color: '#0F172A' }}>{patient.name}</p>
              <p style={{ color: '#475569' }}>
                {patient.age}y / {patient.sex}
                {(patient.abhaId || patient.provisionalId) && ` · ${patient.abhaId || patient.provisionalId}`}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: patient.geneticConsentGranted ? '#CCFBF1' : '#F1F5F9',
                  color: patient.geneticConsentGranted ? '#0F766E' : '#475569',
                }}
              >
                {patient.geneticConsentGranted && patient.genotype
                  ? `Genotype: ${patient.genotype}`
                  : 'Consent Required'}
              </span>
              {patient.isPregnant && (
                <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold" style={{ backgroundColor: '#FEF2F2', color: '#B91C1C' }}>
                  Pregnant · T{patient.trimester || '?'}
                </span>
              )}
              <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: '#F1F5F9', color: '#334155' }}>
                HU: {patient.onHydroxyurea ? 'Yes' : 'No'}
              </span>
            </div>

            <div className="space-y-0.5 pt-1" style={{ color: '#334155' }}>
              <p><strong>Village:</strong> {patient.village}</p>
              <p><strong>PHC:</strong> {patient.phc || '—'} {patient.phcPhone ? `(${patient.phcPhone})` : ''}</p>
              <p><strong>Last Visit:</strong> {patient.lastVisitDate || '—'}</p>
            </div>
          </div>

          <div
            ref={qrWrapperRef}
            className="shrink-0 rounded-[10px] p-2.5 flex flex-col items-center gap-1"
            style={{ backgroundColor: '#FFFFFF', border: '1.5px solid #CBD5E1' }}
          >
            <QRCodeSVG
              value={qrValue}
              size={116}
              level="M"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
            <span className="text-[10px] font-bold" style={{ color: '#0F766E' }}>
              {encryptedToken ? 'PIN-Protected' : 'Scan Summary'}
            </span>
          </div>
        </div>

        <div className="px-4 py-1.5 text-[10px] font-medium" style={{ backgroundColor: '#F0FDFA', color: '#475569', borderTop: '1px solid #CCFBF1' }}>
          Synthetic demo health pass · Decision-support only · Not a diagnosis
        </div>
      </div>

      {/* Download PNG + Print Buttons */}
      <div className="flex flex-wrap gap-2 no-print">
        <button type="button" onClick={handleDownloadPng} className="btn-primary text-xs px-4">
          <Download className="h-4 w-4" />
          Download Card (PNG)
        </button>
        <button type="button" onClick={() => window.print()} className="btn-secondary text-xs px-4">
          <Printer className="h-4 w-4" />
          Print Card
        </button>
      </div>

      {/* Optional PIN Encryption Row */}
      <div className="flex flex-col sm:flex-row gap-2 pt-2 no-print" style={{ borderTop: '1px solid var(--asha-border-soft)' }}>
        <input
          type="password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Set family PIN (4+ chars) to encrypt QR"
          style={{ border: '1.5px solid var(--asha-border)', backgroundColor: 'var(--asha-bg)', color: 'var(--asha-text)', minHeight: '42px' }}
          className="flex-1 rounded-[9px] px-3 text-xs focus:border-[#0F766E] focus:outline-none"
        />
        <button type="button" onClick={handleEncrypt} className="btn-secondary text-xs px-3.5 shrink-0">
          <Lock className="h-3.5 w-3.5" />
          Encrypt QR
        </button>
      </div>

      {/* Collapsible Offline Scanner / Decrypter */}
      <div className="no-print">
        <button
          type="button"
          onClick={() => setShowScanner((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          style={{ color: 'var(--asha-primary)' }}
        >
          <span>Offline Pass Scanner / Decrypter</span>
          {showScanner ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showScanner && (
          <div className="mt-2.5 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Paste SSP1... encrypted QR payload"
              style={{ border: '1.5px solid var(--asha-border)', backgroundColor: 'var(--asha-bg)', color: 'var(--asha-text)', minHeight: '42px' }}
              className="flex-1 rounded-[9px] px-3 text-xs"
            />
            <input
              type="password"
              value={scanPin}
              onChange={(e) => setScanPin(e.target.value)}
              placeholder="PIN"
              style={{ border: '1.5px solid var(--asha-border)', backgroundColor: 'var(--asha-bg)', color: 'var(--asha-text)', minHeight: '42px' }}
              className="sm:w-28 rounded-[9px] px-3 text-xs"
            />
            <button type="button" onClick={handleDecrypt} className="btn-secondary text-xs px-3.5">
              <Unlock className="h-3.5 w-3.5" />
              Decrypt
            </button>
          </div>
        )}
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {decrypted && (
        <div
          className="rounded-[10px] p-3 text-xs space-y-1"
          style={{ backgroundColor: '#F0FDFA', border: '1px solid #99F6E4', color: '#0F172A' }}
        >
          <p><strong>Ref:</strong> {decrypted.patientRef} (sig: {decrypted.signature})</p>
          <p><strong>Blood Group:</strong> {decrypted.bloodGroup || 'Unknown'}</p>
          <p><strong>Genotype:</strong> {decrypted.genotypeIncluded ? decrypted.genotype : 'Masked (no consent)'}</p>
        </div>
      )}
    </div>
  );
}
