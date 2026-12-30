import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Award,
  CheckCircle2,
  Download,
  MapPin,
  Package,
  ShieldOff,
  Smartphone,
} from 'lucide-react';
import { getAuthToken } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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

interface InventoryRow {
  facilityId: string;
  lowStock: boolean;
}

const VIDARBHA_NODES = [
  { name: 'Amravati (Melghat)', x: 115, y: 78, match: 'Amravati' },
  { name: 'Wardha', x: 255, y: 155, match: 'Wardha' },
  { name: 'Nagpur rural', x: 325, y: 105, match: 'Nagpur rural' },
  { name: 'Chandrapur', x: 335, y: 235, match: 'Chandrapur' },
  { name: 'Gadchiroli', x: 430, y: 205, match: 'Gadchiroli' },
];

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

export function AdminWorkspacePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: 'outbreaks' | 'governance' | 'exports' =
    rawTab === 'governance' ? 'governance' : rawTab === 'exports' ? 'exports' : 'outbreaks';

  const [clusters, setClusters] = useState<ClusterSignal[]>([]);
  const [incentives, setIncentives] = useState<IncentiveRow[]>([]);
  const [devices, setDevices] = useState<DeviceSessionRow[]>([]);
  const [lowStockFacilities, setLowStockFacilities] = useState(0);
  const [selectedCluster, setSelectedCluster] = useState<ClusterSignal | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<DeviceSessionRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [cRes, iRes, dRes, invRes] = await Promise.all([
        fetch(`${API_BASE}/outbreaks/heatmap`, { headers: authHeaders() }),
        fetch(`${API_BASE}/incentives`, { headers: authHeaders() }),
        fetch(`${API_BASE}/auth/devices`, { headers: authHeaders() }),
        fetch(`${API_BASE}/inventory`, { headers: authHeaders() }),
      ]);
      if (cRes.ok) {
        const list = (await cRes.json()) as ClusterSignal[];
        setClusters(list);
        if (list.length > 0 && !selectedCluster) setSelectedCluster(list[0]);
      }
      if (iRes.ok) setIncentives(await iRes.json());
      if (dRes.ok) setDevices(await dRes.json());
      if (invRes.ok) {
        const inv = (await invRes.json()) as InventoryRow[];
        setLowStockFacilities(new Set(inv.filter((r) => r.lowStock).map((r) => r.facilityId)).size);
      }
    } catch {
      setToast(t('adminWs.loadError', 'Unable to reach admin endpoints.'));
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const approveIncentive = async (id: string) => {
    const res = await fetch(`${API_BASE}/incentives/${id}/approve`, { method: 'PATCH', headers: authHeaders() });
    if (res.ok) {
      setToast(t('adminWs.incentiveApproved', 'Incentive approved (illustrative rate).'));
      void loadAll();
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    const res = await fetch(`${API_BASE}/auth/revoke-device`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ userId: revokeTarget.userId, deviceId: revokeTarget.deviceId }),
    });
    if (res.ok) {
      setToast(t('adminWs.deviceRevoked', 'Device {{id}} revoked. Next API call returns 401.', { id: revokeTarget.deviceId }));
      setRevokeTarget(null);
      void loadAll();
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
    setToast(t('adminWs.exportDone', 'Downloaded illustrative {{type}} CSV.', { type }));
  };

  const pendingIncentives = incentives.filter((i) => i.status === 'PENDING').length;
  const activeDevices = devices.filter((d) => !d.revoked).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl font-bold text-ink">
          {t('adminWs.title', 'District Surveillance & Governance')}
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          {t('adminWs.subtitle', 'Population-level outbreak signals, stock readiness, incentives, devices, and illustrative exports.')}
        </p>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-card border border-risk-low-border bg-risk-low-bg px-4 py-3 text-sm font-medium text-risk-low">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 4-Card Admin KPI Strip (zero patient-level data) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 border-l-4 border-l-brand">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">{t('adminWs.kpiOutbreaks', 'Active Outbreak Signals')}</span>
            <Activity className="h-4 w-4 text-brand" />
          </div>
          <p className="mt-2 font-heading text-3xl font-bold text-brand">{clusters.length}</p>
          <p className="mt-1 text-xs text-ink-secondary">{t('adminWs.kpiOutbreaksNote', '48h / 10 km rule')}</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-risk-moderate">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">{t('adminWs.kpiIncentives', 'Pending Approvals')}</span>
            <Award className="h-4 w-4 text-risk-moderate" />
          </div>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">{pendingIncentives}</p>
          <p className="mt-1 text-xs text-ink-secondary">{t('adminWs.illustrativeRates', 'Illustrative rates')}</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">{t('adminWs.kpiDevices', 'Active ASHA Devices')}</span>
            <Smartphone className="h-4 w-4 text-ink-secondary" />
          </div>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">{activeDevices}</p>
          <p className="mt-1 text-xs text-ink-secondary">{devices.length} {t('adminWs.totalRegistered', 'registered')}</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-bold uppercase tracking-wide">{t('adminWs.kpiLowStock', 'Facilities Low on Stock')}</span>
            <Package className="h-4 w-4 text-risk-redflag" />
          </div>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">{lowStockFacilities}</p>
          <p className="mt-1 text-xs text-ink-secondary">{t('adminWs.reorderNote', 'Below reorder threshold')}</p>
        </Card>
      </div>

      {/* SECTION 1: Outbreak Surveillance Visual Map (offline-safe SVG grid) */}
      {activeTab === 'outbreaks' && (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-brand" />
              <h2 className="font-heading text-lg font-bold text-ink">
                {t('adminWs.mapTitle', 'Vidarbha & Melghat Surveillance Grid')}
              </h2>
            </div>
            <Badge variant="moderate">
              {t('adminWs.surveillanceLabel', 'Surveillance signal, not a confirmed outbreak')}
            </Badge>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 rounded-card border border-border bg-surface p-3 overflow-hidden">
              <svg viewBox="0 0 540 300" className="w-full h-auto" role="img" aria-label="Vidarbha district surveillance grid">
                {/* Subtle clean coordinate grid */}
                {[60, 120, 180, 240].map((y) => (
                  <line key={`h-${y}`} x1="0" y1={y} x2="540" y2={y} stroke="var(--ss-border)" strokeDasharray="4 4" />
                ))}
                {[100, 200, 300, 400].map((x) => (
                  <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="300" stroke="var(--ss-border)" strokeDasharray="4 4" />
                ))}
                {/* Connecting network lines */}
                <polyline
                  points="115,78 255,155 325,105 335,235 430,205"
                  fill="none"
                  stroke="var(--ss-border)"
                  strokeWidth="2"
                />
                {VIDARBHA_NODES.map((node) => {
                  const hit = clusters.find((c) => c.district.toLowerCase() === node.match.toLowerCase());
                  return (
                    <g
                      key={node.name}
                      onClick={() => hit && setSelectedCluster(hit)}
                      className={hit ? 'cursor-pointer' : ''}
                    >
                      {hit && (
                        <>
                          <circle cx={node.x} cy={node.y} r="28" fill="var(--ss-brand-tint)" stroke="var(--ss-brand)" strokeOpacity="0.4" />
                          <circle cx={node.x} cy={node.y} r="14" fill="var(--ss-brand)" fillOpacity="0.2">
                            <animate attributeName="r" values="12;26;12" dur="2.2s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.7;0.1;0.7" dur="2.2s" repeatCount="indefinite" />
                          </circle>
                        </>
                      )}
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={hit ? 9 : 6}
                        fill={hit ? 'var(--ss-brand)' : 'var(--ss-text-secondary)'}
                        stroke="var(--ss-bg)"
                        strokeWidth="2"
                      />
                      <text
                        x={node.x}
                        y={node.y + (hit ? 38 : 22)}
                        textAnchor="middle"
                        fill="var(--ss-text)"
                        fontSize="11"
                        fontWeight={hit ? '700' : '500'}
                      >
                        {node.name}
                      </text>
                      {hit && (
                        <text
                          x={node.x}
                          y={node.y - 16}
                          textAnchor="middle"
                          fill="var(--ss-brand)"
                          fontSize="10"
                          fontWeight="700"
                        >
                          {hit.caseCount} {t('adminWs.casesWord', 'cases')}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              <p className="mt-2 px-1 text-[11px] text-ink-secondary">
                {t('adminWs.offlineMapNote', 'Offline-safe schematic district grid using illustrative village-centroid coordinates.')}
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              {clusters.length === 0 ? (
                <div className="flex-1 rounded-card border border-border bg-surface p-6 text-sm text-ink-secondary flex items-center justify-center text-center">
                  {t('adminWs.noClusters', 'No symptom clusters currently cross the configured threshold.')}
                </div>
              ) : (
                clusters.map((cl) => (
                  <button
                    key={cl.id}
                    type="button"
                    onClick={() => setSelectedCluster(cl)}
                    className={`ss-transition text-left rounded-card border p-4 space-y-2 ${
                      selectedCluster?.id === cl.id
                        ? 'border-brand bg-brand-tint/40'
                        : 'border-border bg-white hover:bg-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-bold text-ink">{cl.district}</span>
                      <Badge variant="redFlag">{cl.caseCount} {t('adminWs.casesWord', 'cases')}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-ink-secondary">{cl.symptomGroup}</p>
                    <p className="text-xs text-ink">
                      {t('adminWs.villages', 'Villages')}: {cl.villages.join(', ')}
                    </p>
                    <p className="font-mono text-[11px] text-ink-secondary">
                      {cl.centroidLat.toFixed(4)}, {cl.centroidLon.toFixed(4)} · {cl.windowHours}h · {cl.radiusKm} km
                    </p>
                    <p className="text-[11px] font-semibold text-risk-redflag">{cl.ruleNote}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </Card>
      )}

      {/* SECTION 2: Incentives & Devices */}
      {activeTab === 'governance' && (
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-ink flex items-center gap-2">
                <Award className="h-5 w-5 text-brand" />
                {t('adminWs.incentivesTitle', 'ASHA Incentive Approvals')}
              </h2>
              <Badge variant="outline">{t('adminWs.illustrativeRates', 'Illustrative rates')}</Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ASHA</TableHead>
                  <TableHead>{t('adminWs.colMonth', 'Month')}</TableHead>
                  <TableHead>{t('adminWs.colActivity', 'Activity')}</TableHead>
                  <TableHead>INR</TableHead>
                  <TableHead>{t('adminWs.colStatus', 'Status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incentives.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-semibold">{row.ashaId}</TableCell>
                    <TableCell>{row.monthYear}</TableCell>
                    <TableCell>{row.activityType.replace(/_/g, ' ')}</TableCell>
                    <TableCell className="font-semibold">{row.amountInr}</TableCell>
                    <TableCell>
                      <Badge variant={row.status === 'APPROVED' ? 'low' : 'moderate'}>{row.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {row.status === 'PENDING' && (
                        <Button size="sm" onClick={() => void approveIncentive(row.id)}>
                          {t('adminWs.approve', 'Approve')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center gap-2">
              <ShieldOff className="h-5 w-5 text-brand" />
              <h2 className="font-heading text-lg font-bold text-ink">
                {t('adminWs.devicesTitle', 'ASHA Device Management')}
              </h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('adminWs.colUser', 'User')}</TableHead>
                  <TableHead>{t('adminWs.colDeviceId', 'Device ID')}</TableHead>
                  <TableHead>{t('adminWs.colLastSeen', 'Last Seen')}</TableHead>
                  <TableHead>{t('adminWs.colStatus', 'Status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {devices.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-semibold">{d.username}</TableCell>
                    <TableCell className="font-mono text-xs">{d.deviceId}</TableCell>
                    <TableCell className="text-xs text-ink-secondary">
                      {d.lastSeen ? new Date(d.lastSeen).toLocaleString() : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.revoked ? 'redFlag' : 'low'}>
                        {d.revoked ? 'REVOKED' : 'ACTIVE'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {!d.revoked && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-risk-redflag text-risk-redflag hover:bg-risk-redflag-bg"
                          onClick={() => setRevokeTarget(d)}
                        >
                          {t('adminWs.revoke', 'Revoke')}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* SECTION 3: HMIS-style Illustrative CSV Exports */}
      {activeTab === 'exports' && (
        <div className="space-y-4">
          <div className="rounded-card border border-risk-moderate-border bg-risk-moderate-bg px-4 py-3 text-xs font-semibold text-risk-moderate">
            {t('adminWs.exportsDisclaimer', 'Generic HMIS-style illustrative CSV exports using synthetic data. Not official HMIS, RCH, or NSCAEM templates.')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { type: 'patients', title: t('adminWs.expPatients', 'Patients Cohort'), desc: t('adminWs.expPatientsDesc', 'De-identified demographics, MUAC, pregnancy, blood group') },
              { type: 'referrals', title: t('adminWs.expReferrals', 'Referrals Log'), desc: t('adminWs.expReferralsDesc', 'Escalation flags, statuses, village, timestamps') },
              { type: 'alerts', title: t('adminWs.expAlerts', 'Alerts & SMS'), desc: t('adminWs.expAlertsDesc', 'Severity, pathway, sync vs SMS channel, rule score') },
              { type: 'inventory', title: t('adminWs.expInventory', 'Facility Stock'), desc: t('adminWs.expInventoryDesc', 'Quantities, units, and reorder thresholds') },
            ].map((card) => (
              <Card key={card.type} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-brand-tint text-brand">
                    <Download className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-base font-bold text-ink">{card.title}</h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">{card.desc}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void downloadCsv(card.type)} className="w-full">
                  <Download className="h-4 w-4" />
                  {t('adminWs.downloadCsv', 'Download CSV')}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Revoke Device Confirm Dialog */}
      <Dialog open={Boolean(revokeTarget)} onOpenChange={(open) => !open && setRevokeTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('adminWs.revokeTitle', 'Revoke ASHA Device Access?')}</DialogTitle>
            <DialogDescription>
              {t('adminWs.revokeDesc', {
                deviceId: revokeTarget?.deviceId ?? '',
                user: revokeTarget?.username ?? '',
                defaultValue: `Revoking ${revokeTarget?.deviceId} for ${revokeTarget?.username} will immediately return 401 on the next request and wipe local cached data.`,
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeTarget(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button variant="destructive" onClick={() => void confirmRevoke()}>
              {t('adminWs.confirmRevoke', 'Confirm Revoke')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
