import { useEffect, useState } from 'react';
import { Award, Download, MapPin, ShieldOff } from 'lucide-react';
import { getAuthToken } from '@/lib/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface ClusterSignal {
  id: string;
  district: string;
  villages: string[];
  symptomGroup: string;
  caseCount: number;
  windowHours: number;
  radiusKm: number;
  centroidLat: number;
  centroidLon: number;
  severity: string;
  ruleNote: string;
  disclaimer: string;
}

interface IncentiveRow {
  id: string;
  ashaId: string;
  monthYear: string;
  activityType: string;
  amountInr: number;
  status: string;
}

interface DeviceSessionRow {
  id: string;
  userId: string;
  username: string;
  deviceId: string;
  revoked: boolean;
  lastSeen: string;
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

export function AdminWorkspacePage() {
  const [clusters, setClusters] = useState<ClusterSignal[]>([]);
  const [incentives, setIncentives] = useState<IncentiveRow[]>([]);
  const [devices, setDevices] = useState<DeviceSessionRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [cRes, iRes, dRes] = await Promise.all([
        fetch(`${API_BASE}/outbreaks/heatmap`, { headers: authHeaders() }),
        fetch(`${API_BASE}/incentives`, { headers: authHeaders() }),
        fetch(`${API_BASE}/auth/devices`, { headers: authHeaders() }),
      ]);
      if (cRes.ok) setClusters(await cRes.json());
      if (iRes.ok) setIncentives(await iRes.json());
      if (dRes.ok) setDevices(await dRes.json());
    } catch {
      setMsg('Unable to reach admin endpoints.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const approveIncentive = async (id: string) => {
    const res = await fetch(`${API_BASE}/incentives/${id}/approve`, { method: 'PATCH', headers: authHeaders() });
    if (res.ok) {
      setMsg('Incentive approved (illustrative rate).');
      loadAll();
    }
  };

  const revokeDevice = async (userId: string, deviceId: string) => {
    const res = await fetch(`${API_BASE}/auth/revoke-device`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId, deviceId }),
    });
    if (res.ok) {
      setMsg(`Device ${deviceId} revoked. Next API call returns 401.`);
      loadAll();
    }
  };

  const downloadCsv = async (type: string) => {
    const res = await fetch(`${API_BASE}/exports/csv?type=${type}`, { headers: authHeaders() });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sicklesathi-${type}-illustrative.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
          District Admin Surveillance &amp; Governance
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Outbreak surveillance signals, illustrative HMIS-style CSV exports, incentive approvals, and device control.
        </p>
      </div>

      {msg && (
        <div className="rounded-card border border-border bg-white px-4 py-3 text-sm font-medium text-ink">
          {msg}
        </div>
      )}

      {/* 1. Outbreak Surveillance Signals */}
      <section className="rounded-card border border-border bg-white p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
            <MapPin className="h-5 w-5 text-brand" />
            Outbreak Surveillance Heatmap Signals
          </h2>
          <span className="rounded-full bg-risk-moderate-bg px-3 py-1 text-xs font-bold text-risk-moderate">
            Surveillance signal, not a confirmed outbreak
          </span>
        </div>

        {clusters.length === 0 ? (
          <p className="text-sm text-ink-secondary">No symptom clusters currently cross the configured threshold.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clusters.map((cl) => (
              <div key={cl.id} className="rounded-control border border-risk-redflag-border bg-risk-redflag-bg/50 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading font-bold text-ink">{cl.district} — {cl.symptomGroup}</p>
                  <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">
                    {cl.caseCount} cases
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">Villages: {cl.villages.join(', ')}</p>
                <p className="text-xs text-ink-secondary">
                  Coords: {cl.centroidLat.toFixed(3)}, {cl.centroidLon.toFixed(3)} · Window: {cl.windowHours}h · Radius: {cl.radiusKm} km
                </p>
                <p className="text-[11px] font-semibold text-risk-redflag">{cl.ruleNote}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. HMIS-style Illustrative CSV Exports */}
      <section className="rounded-card border border-border bg-white p-5 shadow-card space-y-3">
        <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
          <Download className="h-5 w-5 text-brand" />
          Generic HMIS-style CSV Exports (Illustrative)
        </h2>
        <p className="text-xs text-ink-secondary">
          Illustrative synthetic tables only — NOT official HMIS, RCH, or NSCAEM templates.
        </p>
        <div className="flex flex-wrap gap-2">
          {['patients', 'referrals', 'alerts', 'inventory'].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => downloadCsv(type)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
            >
              <Download className="h-4 w-4" />
              Export {type} CSV
            </button>
          ))}
        </div>
      </section>

      {/* 3. ASHA Incentive Overview */}
      <section className="rounded-card border border-border bg-white shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
            <Award className="h-5 w-5 text-brand" />
            ASHA Incentive Approvals
          </h2>
          <span className="text-xs text-ink-secondary">Illustrative rates</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">ASHA</th>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">INR</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {incentives.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 font-medium">{row.ashaId}</td>
                  <td className="px-4 py-2.5">{row.monthYear}</td>
                  <td className="px-4 py-2.5">{row.activityType}</td>
                  <td className="px-4 py-2.5 font-semibold">{row.amountInr}</td>
                  <td className="px-4 py-2.5">{row.status}</td>
                  <td className="px-4 py-2.5">
                    {row.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => approveIncentive(row.id)}
                        className="rounded-control bg-brand px-3 py-1 text-xs font-semibold text-white"
                      >
                        Approve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Device Management */}
      <section className="rounded-card border border-border bg-white shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <ShieldOff className="h-5 w-5 text-brand" />
          <h2 className="font-heading text-lg font-bold text-ink">ASHA Device Sessions &amp; Revocation</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Device ID</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {devices.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-medium">{d.username}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{d.deviceId}</td>
                  <td className="px-4 py-2.5">{d.revoked ? 'REVOKED' : 'ACTIVE'}</td>
                  <td className="px-4 py-2.5">
                    {!d.revoked && (
                      <button
                        type="button"
                        onClick={() => revokeDevice(d.userId, d.deviceId)}
                        className="rounded-control border border-risk-redflag px-3 py-1 text-xs font-semibold text-risk-redflag hover:bg-risk-redflag-bg"
                      >
                        Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
