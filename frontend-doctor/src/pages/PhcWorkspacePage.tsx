import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MapPin, Package, Phone, RefreshCw, ShieldAlert } from 'lucide-react';
import { getAuthToken } from '@/lib/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface AlertItem {
  id: string;
  patientId: string;
  severity: 'RED' | 'AMBER';
  ruleScore: number;
  pathway: string;
  reasons: string[];
  channel: string;
  smsPayload?: string;
  status: string;
  createdAt: string;
}

interface InventoryRow {
  id: string;
  facilityName: string;
  facilityCode: string;
  district: string;
  phone: string;
  itemName: string;
  quantity: number;
  reorderThreshold: number;
  unit: string;
  lowStock: boolean;
}

interface RoutedFacility {
  facilityId: string;
  code: string;
  name: string;
  district: string;
  phone: string;
  distanceKm: number;
  quantity: number;
  unit: string;
  coordsNote: string;
}

interface SyncConflict {
  id: string;
  entityId: string;
  field: string;
  serverValue: unknown;
  clientValue: unknown;
  resolution: string;
}

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

export function PhcWorkspacePage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [routeItem, setRouteItem] = useState('Anti-Snake Venom');
  const [routed, setRouted] = useState<RoutedFacility[]>([]);
  const [draftQty, setDraftQty] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [aRes, iRes, cRes] = await Promise.all([
        fetch(`${API_BASE}/alerts`, { headers: authHeaders() }),
        fetch(`${API_BASE}/inventory`, { headers: authHeaders() }),
        fetch(`${API_BASE}/sync/conflicts`, { headers: authHeaders() }),
      ]);
      if (aRes.ok) setAlerts(await aRes.json());
      if (iRes.ok) setInventory(await iRes.json());
      if (cRes.ok) setConflicts(await cRes.json());
    } catch {
      setMsg('Unable to reach live API — verify backend is running.');
    }
  };

  const runRouting = async (item: string) => {
    setRouteItem(item);
    try {
      const res = await fetch(`${API_BASE}/inventory/route?item=${encodeURIComponent(item)}&lat=20.7453&lng=78.6022`, {
        headers: authHeaders(),
      });
      if (res.ok) setRouted(await res.json());
    } catch {
      setRouted([]);
    }
  };

  useEffect(() => {
    loadAll();
    runRouting('Anti-Snake Venom');
  }, []);

  const acknowledge = async (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    const res = await fetch(`${API_BASE}/alerts/${id}/acknowledge`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setMsg(`Alert marked ${status}.`);
      loadAll();
    }
  };

  const saveStock = async (id: string, qty: number) => {
    const res = await fetch(`${API_BASE}/inventory/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ quantity: qty }),
    });
    if (res.ok) {
      setMsg('Inventory quantity updated.');
      loadAll();
    }
  };

  const resolveConflict = async (id: string, keep: 'server' | 'client') => {
    const res = await fetch(`${API_BASE}/sync/conflicts/${id}/resolve`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ keep }),
    });
    if (res.ok) {
      setMsg(`Conflict resolved (kept ${keep}).`);
      loadAll();
    }
  };

  const openConflicts = conflicts.filter((c) => c.resolution === 'PENDING_REVIEW');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
            PHC Nurse Triage &amp; Inventory
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Incoming red alerts, live facility stock, 2dsphere smart routing, and offline conflict review.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="ss-transition inline-flex min-h-[40px] items-center gap-2 rounded-control border border-border bg-white px-3 text-sm font-semibold hover:bg-surface"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {msg && (
        <div className="rounded-card border border-border bg-white px-4 py-3 text-sm font-medium text-ink">
          {msg}
        </div>
      )}

      {/* 1. Red-Alert Queue */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-brand" />
          Incoming Alert Queue ({alerts.length})
        </h2>
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="rounded-card border border-border bg-white p-6 text-sm text-ink-secondary">
              No active alerts in queue.
            </div>
          ) : (
            alerts.map((a) => (
              <div
                key={a.id}
                className={`rounded-card border p-4 bg-white shadow-card flex flex-wrap items-start justify-between gap-4 ${
                  a.severity === 'RED' ? 'border-risk-redflag-border' : 'border-border'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        a.severity === 'RED'
                          ? 'bg-risk-redflag-bg text-risk-redflag'
                          : 'bg-risk-moderate-bg text-risk-moderate'
                      }`}
                    >
                      {a.severity}
                    </span>
                    <span className="text-xs font-semibold text-ink-secondary uppercase">{a.pathway}</span>
                    <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold">
                      {a.channel}
                    </span>
                    <span className="text-xs text-ink-secondary">{a.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {a.reasons?.length ? a.reasons.join(' · ') : 'Escalated warning sign'}
                  </p>
                  {a.smsPayload && (
                    <p className="font-mono text-[11px] text-ink-secondary break-all">SMS: {a.smsPayload}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    to={`/handover?patientId=${encodeURIComponent(a.patientId)}`}
                    className="inline-flex min-h-[38px] items-center rounded-control border border-border bg-surface px-3 text-xs font-semibold text-ink"
                  >
                    Handover
                  </Link>
                  {a.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => acknowledge(a.id, 'ACKNOWLEDGED')}
                      className="inline-flex min-h-[38px] items-center rounded-control bg-brand px-3 text-xs font-semibold text-white hover:bg-brand-hover"
                    >
                      Acknowledge
                    </button>
                  )}
                  {a.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => acknowledge(a.id, 'RESOLVED')}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-control border border-brand px-3 text-xs font-semibold text-brand"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 2. Smart Routing (2dsphere distance) */}
      <section className="rounded-card border border-border bg-white p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
            <MapPin className="h-5 w-5 text-brand" />
            Smart Routing (Stock &gt; 0, Nearest Facility)
          </h2>
          <select
            value={routeItem}
            onChange={(e) => runRouting(e.target.value)}
            className="min-h-[38px] rounded-control border border-border bg-white px-3 text-sm"
          >
            {['Anti-Snake Venom', 'Blood O-', 'Blood O+', 'Oxygen cylinders', 'Hydroxyurea stock', 'IFA tablets', 'ORS packets'].map((it) => (
              <option key={it} value={it}>{it}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {routed.slice(0, 6).map((f) => (
            <div key={f.facilityId} className="rounded-control border border-border bg-surface p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-sm text-ink truncate">{f.name}</p>
                <span className="rounded-full bg-risk-low-bg px-2 py-0.5 text-xs font-bold text-risk-low shrink-0">
                  {f.distanceKm} km
                </span>
              </div>
              <p className="text-xs text-ink-secondary">{f.district} · {f.quantity} {f.unit}</p>
              <a href={`tel:${f.phone}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                <Phone className="h-3.5 w-3.5" />
                {f.phone}
              </a>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-ink-secondary">
          Illustrative village-centroid coordinates used for distance ranking.
        </p>
      </section>

      {/* 3. Live Facility Inventory */}
      <section className="rounded-card border border-border bg-white shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-2">
          <Package className="h-5 w-5 text-brand" />
          <h2 className="font-heading text-lg font-bold text-ink">Live Inventory Tracker</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Facility</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {inventory.slice(0, 20).map((row) => {
                const currentDraft = draftQty[row.id] ?? row.quantity;
                return (
                  <tr key={row.id} className={row.lowStock ? 'bg-risk-redflag-bg/40' : ''}>
                    <td className="px-4 py-2.5 font-medium">{row.facilityName}</td>
                    <td className="px-4 py-2.5">{row.itemName}</td>
                    <td className="px-4 py-2.5 font-semibold">{row.quantity} {row.unit}</td>
                    <td className="px-4 py-2.5">
                      {row.lowStock ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-risk-redflag-bg px-2 py-0.5 text-xs font-bold text-risk-redflag">
                          <AlertTriangle className="h-3 w-3" /> Low / Out
                        </span>
                      ) : (
                        <span className="rounded-full bg-risk-low-bg px-2 py-0.5 text-xs font-semibold text-risk-low">OK</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={currentDraft}
                          onChange={(e) => setDraftQty((d) => ({ ...d, [row.id]: Number(e.target.value) }))}
                          className="w-20 rounded-control border border-border px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => saveStock(row.id, currentDraft)}
                          className="rounded-control border border-brand px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand-tint"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Offline Sync Conflicts (Clinically Critical Fields) */}
      {openConflicts.length > 0 && (
        <section className="rounded-card border border-risk-moderate-border bg-white p-5 space-y-3 shadow-card">
          <h2 className="font-heading text-lg font-bold text-ink">
            Offline Sync Conflicts Pending Nurse Review ({openConflicts.length})
          </h2>
          {openConflicts.map((c) => (
            <div key={c.id} className="rounded-control border border-border bg-surface p-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-ink">Field: {c.field} (patient {c.entityId})</p>
                <p className="text-xs text-ink-secondary">
                  Server: <strong>{String(c.serverValue)}</strong> vs Client: <strong>{String(c.clientValue)}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => resolveConflict(c.id, 'server')}
                  className="rounded-control border border-border bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  Keep Server
                </button>
                <button
                  type="button"
                  onClick={() => resolveConflict(c.id, 'client')}
                  className="rounded-control bg-brand px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Accept Client
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
