import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, CheckCircle2, Mail, Play, ShieldAlert } from 'lucide-react';
import { getAuthToken } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

interface AlertLogRow {
  id: string;
  patientId?: string;
  patientRef?: string;
  triggerType?: string;
  riskLevel?: string;
  subject?: string;
  bodyPreview?: string;
  recipients?: string[];
  status?: string;
  attempts?: number;
  escalated?: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt?: string;
}

export function AlertLogPage() {
  const { user } = useAuth();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const authHeaders = () => {
    const token = getAuthToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const query = useQuery({
    queryKey: ['alert-logs'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/alert-logs`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to load alert log (HTTP ${res.status})`);
      return (await res.json()) as AlertLogRow[];
    },
  });

  const handleRunScan = async () => {
    setScanning(true);
    setScanNote(null);
    try {
      const res = await fetch(`${API_BASE}/alert-logs/run-once`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const s = await res.json();
      setScanNote(
        `Scan complete: evaluated ${s.evaluatedPatients}, triggered ${s.alertsTriggered}, escalated ${s.escalationsTriggered}, skipped (cooldown/dedupe) ${s.skippedCooldownOrDedupe}.`
      );
      void query.refetch();
    } catch {
      setScanNote('Unable to trigger monitoring scan right now.');
    } finally {
      setScanning(false);
    }
  };

  const handleAck = async (id: string) => {
    const res = await fetch(`${API_BASE}/alert-logs/${id}/acknowledge`, {
      method: 'PATCH',
      headers: authHeaders(),
    });
    if (res.ok) {
      void query.refetch();
    }
  };

  const canScan = user?.role === 'DOCTOR' || user?.role === 'ADMIN';
  const rows = query.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
            Monitoring Agent &amp; Email Outbox
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-ink">
            Alert Log
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            De-identified email alerts (synthetic patient ref &amp; village code only — no names, phone numbers, or genetic status). Defaults to DRY_RUN outbox mode.
          </p>
        </div>

        {canScan && (
          <Button type="button" onClick={() => void handleRunScan()} disabled={scanning}>
            <Play className="h-4 w-4" />
            <span>{scanning ? 'Scanning...' : 'Run Monitor Scan Now'}</span>
          </Button>
        )}
      </div>

      {scanNote && (
        <div className="rounded-card border border-border bg-surface px-4 py-3 text-sm text-ink">
          {scanNote}
        </div>
      )}

      {query.isLoading ? (
        <div className="rounded-card border border-border bg-bg p-6 text-sm text-ink-secondary">
          Loading alert log...
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-red-200 bg-risk-redflagBg p-4 text-sm text-risk-redflag">
          {(query.error as Error)?.message}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-card border border-border bg-bg p-10 text-center space-y-2">
          <Bell className="h-8 w-8 mx-auto text-ink-secondary" />
          <p className="text-sm font-semibold text-ink">No email alerts logged yet.</p>
          <p className="text-xs text-ink-secondary">
            The scheduled monitor checks snapshots periodically, or click &ldquo;Run Monitor Scan Now&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const isRed = r.triggerType === 'RED_FLAG';
            const isEsc = r.triggerType === 'ESCALATION';
            const isOpen = expandedId === r.id;
            return (
              <div
                key={r.id}
                className="rounded-card border border-border bg-bg p-4 shadow-card space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={isRed || isEsc ? 'redFlag' : 'moderate'}>
                        {isRed || isEsc ? (
                          <ShieldAlert className="h-3 w-3 mr-1" />
                        ) : (
                          <Mail className="h-3 w-3 mr-1" />
                        )}
                        {r.triggerType || 'ALERT'}
                      </Badge>
                      <span className="font-mono text-sm font-bold text-ink">
                        {r.patientRef || 'SYN-REF'}
                      </span>
                      <Badge variant="outline">{r.status || 'LOGGED'}</Badge>
                      {r.riskLevel && (
                        <span className="text-xs text-ink-secondary">Rule: {r.riskLevel}</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-ink">{r.subject}</p>
                    <p className="text-xs text-ink-secondary">
                      {r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'} · To:{' '}
                      {(r.recipients || []).join(', ') || '—'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : r.id)}
                      className="rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand"
                    >
                      {isOpen ? 'Hide Email' : 'View Email'}
                    </button>

                    {r.acknowledgedBy ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-risk-lowBg px-2.5 py-1 text-xs font-semibold text-risk-low">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ack: {r.acknowledgedBy}
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleAck(r.id)}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </div>
                </div>

                {isOpen && r.bodyPreview && (
                  <pre className="whitespace-pre-wrap rounded-control border border-border bg-surface p-3 text-xs text-ink font-mono">
                    {r.bodyPreview}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
