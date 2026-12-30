import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { getAuthToken } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

export function PhcWorkspacePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: 'alerts' | 'inventory' | 'conflicts' =
    rawTab === 'inventory' ? 'inventory' : rawTab === 'conflicts' ? 'conflicts' : 'alerts';

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [routeItem, setRouteItem] = useState('Hydroxyurea');
  const [routed, setRouted] = useState<RoutedFacility[]>([]);
  const [draftQty, setDraftQty] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);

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
      setToast(t('phcWs.loadError', 'Unable to reach live API.'));
    }
  };

  const runRouting = async (item: string) => {
    setRouteItem(item);
    try {
      const res = await fetch(
        `${API_BASE}/inventory/route?item=${encodeURIComponent(item)}&lat=20.7453&lng=78.6022`,
        { headers: authHeaders() }
      );
      if (res.ok) setRouted(await res.json());
    } catch {
      setRouted([]);
    }
  };

  useEffect(() => {
    void loadAll();
    void runRouting('Hydroxyurea');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acknowledge = async (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    const res = await fetch(`${API_BASE}/alerts/${id}/acknowledge`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setToast(t('phcWs.alertUpdated', 'Alert marked {{status}}.', { status }));
      void loadAll();
    }
  };

  const saveStock = async (id: string, qty: number) => {
    const res = await fetch(`${API_BASE}/inventory/${id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ quantity: qty }),
    });
    if (res.ok) {
      setToast(t('phcWs.stockSaved', 'Inventory quantity updated.'));
      void loadAll();
    }
  };

  const resolveConflict = async (id: string, keep: 'server' | 'client') => {
    const res = await fetch(`${API_BASE}/sync/conflicts/${id}/resolve`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ keep }),
    });
    if (res.ok) {
      setToast(t('phcWs.conflictResolved', 'Conflict resolved (kept {{keep}}).', { keep }));
      void loadAll();
    }
  };

  const openConflicts = conflicts.filter((c) => c.resolution === 'PENDING_REVIEW');
  const redCount = alerts.filter((a) => a.severity === 'RED' && a.status !== 'RESOLVED').length;
  const lowCount = inventory.filter((r) => r.lowStock).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="ss-heading-accent font-heading text-2xl font-bold text-ink">
            {activeTab === 'inventory'
              ? t('phcWs.inventoryTitle', 'Inventory & Smart Routing')
              : activeTab === 'conflicts'
              ? t('phcWs.conflictsTitle', 'Offline Sync Conflicts')
              : t('phcWs.alertsTitle', 'PHC Red-Alert Queue')}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {activeTab === 'inventory'
              ? t('phcWs.inventorySub', 'Manage PHC stock levels and route urgent cases to nearest stocked facility.')
              : activeTab === 'conflicts'
              ? t('phcWs.conflictsSub', 'Clinically critical offline edits (genotype, pregnancy, consent) require nurse review.')
              : t('phcWs.alertsSub', 'Incoming red and amber alerts sorted by severity and rule score.')}
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => void loadAll()}>
          <RefreshCw className="h-4 w-4" />
          {t('phcWs.refresh', 'Refresh')}
        </Button>
      </div>

      {/* Compact PHC KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4 border-l-4 border-l-brand">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">{t('phcWs.kpiRed', 'Open Red Alerts')}</p>
          <p className="mt-1 font-heading text-3xl font-bold text-risk-redflag">{redCount}</p>
        </Card>
        <Card className="p-4 border-l-4 border-l-risk-moderate">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">{t('phcWs.kpiLow', 'Low / Out-of-Stock Items')}</p>
          <p className="mt-1 font-heading text-3xl font-bold text-ink">{lowCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">{t('phcWs.kpiConflicts', 'Conflicts Pending Review')}</p>
          <p className="mt-1 font-heading text-3xl font-bold text-ink">{openConflicts.length}</p>
        </Card>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-card border border-risk-low-border bg-risk-low-bg px-4 py-3 text-sm font-medium text-risk-low">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TAB 1: Alert Queue */}
      {activeTab === 'alerts' && (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-secondary">
              {t('phcWs.noAlerts', 'No active alerts in queue.')}
            </Card>
          ) : (
            alerts.map((a) => (
              <Card
                key={a.id}
                className={`p-4 flex flex-wrap items-start justify-between gap-4 ${
                  a.severity === 'RED' ? 'border-l-4 border-l-risk-redflag' : 'border-l-4 border-l-risk-moderate'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={a.severity === 'RED' ? 'redFlag' : 'moderate'}>
                      <ShieldAlert className="h-3 w-3" />
                      {a.severity}
                    </Badge>
                    <Badge variant="outline">{a.pathway.replace(/_/g, ' ')}</Badge>
                    <Badge variant="default">{a.channel}</Badge>
                    <span className="text-xs font-semibold text-ink-secondary">{a.status}</span>
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {a.reasons?.length ? a.reasons.join(' · ') : t('phcWs.defaultReason', 'Escalated warning sign')}
                  </p>
                  {a.smsPayload && (
                    <p className="font-mono text-[11px] text-ink-secondary break-all">SMS: {a.smsPayload}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/handover?patientId=${encodeURIComponent(a.patientId)}`}>
                      {t('overview.handoverLink', 'Handover')}
                    </Link>
                  </Button>
                  {a.status === 'OPEN' && (
                    <Button size="sm" onClick={() => void acknowledge(a.id, 'ACKNOWLEDGED')}>
                      {t('phcWs.ack', 'Acknowledge')}
                    </Button>
                  )}
                  {a.status !== 'RESOLVED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-brand/50 text-brand"
                      onClick={() => void acknowledge(a.id, 'RESOLVED')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('phcWs.resolve', 'Resolve')}
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 2: Inventory & 2dsphere Routing */}
      {activeTab === 'inventory' && (
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
                <MapPin className="h-5 w-5 text-brand" />
                {t('phcWs.routingTitle', 'Smart Routing (Stock > 0, Nearest First)')}
              </h2>
              <select
                value={routeItem}
                onChange={(e) => void runRouting(e.target.value)}
                className="h-9 rounded-control border border-border bg-surface px-3 text-sm text-ink"
              >
                {[
                  'Hydroxyurea',
                  'Folic acid',
                  'Penicillin prophylaxis',
                  'ORS packets',
                  'Oxygen cylinders',
                  'Blood O-',
                  'Blood O+',
                  'Blood A+',
                  'Blood B+',
                ].map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {routed.slice(0, 6).map((f) => (
                <div key={f.facilityId} className="rounded-control border border-border bg-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-ink truncate">{f.name}</p>
                    <Badge variant="low">{f.distanceKm} km</Badge>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {f.district} · {f.quantity} {f.unit}
                  </p>
                  <a href={`tel:${f.phone}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                    <Phone className="h-3.5 w-3.5" />
                    {f.phone}
                  </a>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-ink-secondary">
              {t('phcWs.coordsNote', 'Illustrative village-centroid coordinates used for distance ranking.')}
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <Package className="h-5 w-5 text-brand" />
              <h2 className="font-heading text-lg font-bold text-ink">
                {t('phcWs.stockTableTitle', 'Live Facility Stock')}
              </h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('phcWs.colFacility', 'Facility')}</TableHead>
                  <TableHead>{t('phcWs.colItem', 'Item')}</TableHead>
                  <TableHead>{t('phcWs.colQty', 'Quantity')}</TableHead>
                  <TableHead>{t('adminWs.colStatus', 'Status')}</TableHead>
                  <TableHead className="text-right">{t('phcWs.colUpdate', 'Update')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inventory.slice(0, 24).map((row) => {
                  const val = draftQty[row.id] ?? row.quantity;
                  return (
                    <TableRow key={row.id} className={row.lowStock ? 'bg-risk-redflag-bg/40' : ''}>
                      <TableCell className="font-semibold">{row.facilityName}</TableCell>
                      <TableCell>{row.itemName}</TableCell>
                      <TableCell className="font-semibold">
                        {row.quantity} {row.unit}
                      </TableCell>
                      <TableCell>
                        {row.lowStock ? (
                          <Badge variant="redFlag">
                            <AlertTriangle className="h-3 w-3" />
                            {t('phcWs.lowStock', 'Low / Out')}
                          </Badge>
                        ) : (
                          <Badge variant="low">OK</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={val}
                            onChange={(e) => setDraftQty((d) => ({ ...d, [row.id]: Number(e.target.value) }))}
                            className="w-20 rounded-control border border-border bg-white px-2 py-1 text-xs text-ink"
                          />
                          <Button variant="outline" size="sm" onClick={() => void saveStock(row.id, val)}>
                            {t('phcWs.save', 'Save')}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* TAB 3: Sync Conflicts */}
      {activeTab === 'conflicts' && (
        <div className="space-y-3">
          {openConflicts.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-secondary">
              {t('phcWs.noConflicts', 'No offline sync conflicts awaiting review.')}
            </Card>
          ) : (
            openConflicts.map((c) => (
              <Card key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-risk-moderate">
                <div>
                  <p className="font-heading font-bold text-ink">
                    {c.field} · <span className="text-xs font-mono text-ink-secondary">{c.entityId}</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Server: <strong className="text-ink">{String(c.serverValue)}</strong> vs Client:{' '}
                    <strong className="text-ink">{String(c.clientValue)}</strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => void resolveConflict(c.id, 'server')}>
                    {t('phcWs.keepServer', 'Keep Server')}
                  </Button>
                  <Button size="sm" onClick={() => void resolveConflict(c.id, 'client')}>
                    {t('phcWs.acceptClient', 'Accept Client')}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
