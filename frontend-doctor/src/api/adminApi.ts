import { getAuthToken } from '@/lib/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const ML_HEALTH_URL = (import.meta.env.VITE_ML_HEALTH_URL || 'http://127.0.0.1:8000/health').replace(/\/$/, '');

const SIM_OFFLINE_KEY = 'sicklesathi_sim_offline';
const DEMO_PATIENTS_KEY = 'sicklesathi_admin_demo_patients_v3';
const ACTIONS_KEY = 'sicklesathi_admin_actions_v3';

export class AdminOfflineError extends Error {
  constructor(message = 'Offline mode active — showing cached or preview data where available.') {
    super(message);
    this.name = 'AdminOfflineError';
  }
}

export function isAppOffline(): boolean {
  return !navigator.onLine || localStorage.getItem(SIM_OFFLINE_KEY) === 'true';
}

/**
 * Privacy helper: masks very small aggregate counts (1..4) as "<5" in aggregate views.
 */
export function maskSmallCount(value: number): string {
  if (value > 0 && value < 5) return '<5';
  return String(value);
}

/**
 * Missing backend/ML endpoints documented cleanly for future backend wiring.
 */
export const MISSING_ADMIN_ENDPOINTS = {
  kpis: 'GET /api/admin/kpis (monthly registrations & population screening denominators)',
  regionMetrics: 'GET /api/admin/regions/metrics?district=&taluka=&phc=&village=&disease=&from=&to=',
  createPatient: 'POST /api/patients (register new patient directly from Admin portal)',
  regionalPredictions: 'POST /api/admin/predictions/regions (regional forecast + SHAP reasons)',
  actions: 'GET/POST/PATCH /api/admin/actions (public health officer action tracker CRUD)',
  supplyForecast: 'GET /api/admin/supplies/forecast (predicted demand per PHC item)',
} as const;

// ---------------------------------------------------------------------------
// Types (matching real Spring Boot 8080 & FastAPI 8000 DTOs)
// ---------------------------------------------------------------------------

export interface AdminPatientRow {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  phc?: string;
  genotype?: string | null;
  geneticConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester?: number | null;
  lastVisitDate?: string | null;
  nextDueDate?: string | null;
  overdue: boolean;
  level: 'LOW' | 'MODERATE' | 'HIGH' | 'RED_FLAG';
  score: number;
  reason?: string;
  abhaId?: string | null;
  provisionalId?: string | null;
  openTaskCount: number;
  hasActiveReferral: boolean;
  isSyntheticLocal?: boolean;
  phone?: string;
  condition?: string;
  screeningResult?: string;
}

export interface PagedPatientsResponse {
  items: AdminPatientRow[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  scope: string;
}

export interface VillageCountDto {
  village: string;
  district: string;
  patients: number;
  redFlags: number;
  highRisk: number;
  overdue: number;
}

export interface DistrictSummaryDto {
  district: string;
  patients: number;
  redFlags: number;
  highRisk: number;
  overdue: number;
  villages: VillageCountDto[];
}

export interface OutbreakCluster {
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

export interface AdminAlertRow {
  id: string;
  patientId?: string;
  severity: 'AMBER' | 'RED' | string;
  ruleScore?: number;
  pathway?: string;
  status: string;
  channel?: string;
  reasons?: string[];
  createdAt?: string;
}

export interface InventoryItem {
  id: string;
  facilityId: string;
  facilityName: string;
  facilityCode: string;
  district: string;
  phone?: string;
  itemName: string;
  quantity: number;
  reorderThreshold: number;
  unit: string;
  lowStock: boolean;
  updatedAt?: string;
}

export interface DuplicateMatch {
  id: string;
  syntheticId: string;
  name: string;
  village: string;
  age: number;
  similarity: number;
}

export interface IncentiveRow {
  id: string;
  ashaId: string;
  monthYear: string;
  activityType: string;
  amountInr: number;
  status: string;
}

export interface DeviceSessionRow {
  id: string;
  userId: string;
  username: string;
  deviceId: string;
  revoked: boolean;
  lastSeen: string;
}

export interface MlHealthStatus {
  status: string;
  modelLoaded: boolean;
  modelVersion?: string;
  featureColumnsCount?: number;
  message?: string;
  disclaimer?: string;
  reachable: boolean;
}

export type AdminDiseaseKey = 'SICKLE_CELL' | 'MATERNAL' | 'CHILD_NUTRITION' | 'FEVER_OUTBREAK';

export interface RegionPrediction {
  id: string;
  region: string;
  district: string;
  disease: AdminDiseaseKey;
  predictedCases: number;
  timePeriod: string;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  confidencePct: number;
  isLowConfidence: boolean;
  isOutdated: boolean;
  generatedAt: string;
  modelVersion: string;
  reasonsSource: 'outbreak_rule_engine' | 'synthetic_preview';
  topReasons: string[];
  suggestedActions: string[];
  isSyntheticPreview: true;
}

export type ActionStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

export interface AdminActionTask {
  id: string;
  title: string;
  region: string;
  disease: AdminDiseaseKey;
  owner: string;
  dueDate: string;
  status: ActionStatus;
  sourcePredictionId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewAdminPatientInput {
  name: string;
  age: number;
  sex: 'F' | 'M' | 'O';
  village: string;
  phc: string;
  district: string;
  phone: string;
  condition: string;
  screeningResult: string;
  consentGranted: boolean;
}

// ---------------------------------------------------------------------------
// Core Fetch Helper
// ---------------------------------------------------------------------------

function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (isAppOffline()) {
    throw new AdminOfflineError();
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...authHeaders(),
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (HTTP ${res.status})`;
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      if (body.message) msg = body.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

// ---------------------------------------------------------------------------
// Real Backend APIs (ADMIN-authorized)
// ---------------------------------------------------------------------------

export const adminApi = {
  async getPatients(params: {
    q?: string;
    district?: string;
    village?: string;
    risk?: string;
    page?: number;
    size?: number;
  }): Promise<PagedPatientsResponse> {
    const qs = new URLSearchParams({
      scope: 'ALL_DISTRICTS',
      sort: 'risk',
      page: String(params.page ?? 0),
      size: String(params.size ?? 15),
    });
    if (params.q?.trim()) qs.set('q', params.q.trim());
    if (params.district && params.district !== 'ALL') qs.set('district', params.district);
    if (params.village && params.village !== 'ALL') qs.set('village', params.village);
    if (params.risk && params.risk !== 'ALL') qs.set('risk', params.risk);
    return adminFetch<PagedPatientsResponse>(`/patients?${qs.toString()}`);
  },

  async getAllPatientsSnapshot(): Promise<PagedPatientsResponse> {
    return adminFetch<PagedPatientsResponse>(`/patients?scope=ALL_DISTRICTS&sort=risk&page=0&size=100`);
  },

  async getDistricts(): Promise<DistrictSummaryDto[]> {
    return adminFetch<DistrictSummaryDto[]>(`/districts?scope=ALL_DISTRICTS`);
  },

  async getOutbreaks(): Promise<OutbreakCluster[]> {
    return adminFetch<OutbreakCluster[]>(`/outbreaks/heatmap`);
  },

  async getAlerts(): Promise<AdminAlertRow[]> {
    return adminFetch<AdminAlertRow[]>(`/alerts`);
  },

  async getInventory(): Promise<InventoryItem[]> {
    return adminFetch<InventoryItem[]>(`/inventory`);
  },

  async checkDuplicate(payload: { name: string; village: string; age: number }): Promise<DuplicateMatch[]> {
    return adminFetch<DuplicateMatch[]>(`/patients/check-duplicate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getIncentives(): Promise<IncentiveRow[]> {
    return adminFetch<IncentiveRow[]>(`/incentives`);
  },

  async approveIncentive(id: string): Promise<void> {
    await adminFetch(`/incentives/${encodeURIComponent(id)}/approve`, { method: 'PATCH' });
  },

  async getDevices(): Promise<DeviceSessionRow[]> {
    return adminFetch<DeviceSessionRow[]>(`/auth/devices`);
  },

  async revokeDevice(userId: string, deviceId: string): Promise<void> {
    await adminFetch(`/auth/revoke-device`, {
      method: 'POST',
      body: JSON.stringify({ userId, deviceId }),
    });
  },

  async downloadExportCsv(type: 'patients' | 'referrals' | 'alerts' | 'inventory'): Promise<void> {
    if (isAppOffline()) throw new AdminOfflineError();
    const res = await fetch(`${API_BASE}/exports/csv?type=${type}`, { headers: authHeaders() });
    if (!res.ok) throw new Error(`Export failed (HTTP ${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sicklesathi-${type}-illustrative.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async getMlHealth(): Promise<MlHealthStatus> {
    if (isAppOffline()) {
      return { status: 'OFFLINE', modelLoaded: false, reachable: false, message: 'Offline mode active.' };
    }
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(ML_HEALTH_URL, { signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) return { status: 'UNREACHABLE', modelLoaded: false, reachable: false };
      const json = (await res.json()) as Partial<MlHealthStatus>;
      return {
        status: json.status || 'UP',
        modelLoaded: Boolean(json.modelLoaded),
        modelVersion: json.modelVersion,
        featureColumnsCount: json.featureColumnsCount,
        message: json.message,
        disclaimer: json.disclaimer,
        reachable: true,
      };
    } catch {
      return { status: 'UNREACHABLE', modelLoaded: false, reachable: false, message: 'ML health check unreachable from browser.' };
    }
  },
};

// ---------------------------------------------------------------------------
// Clearly Labeled [Synthetic Preview] Local Persistence (missing backend APIs)
// ---------------------------------------------------------------------------

export const DISTRICT_TALUKA_MAP: Record<string, string[]> = {
  Amravati: ['Chikhaldara', 'Dharni'],
  Wardha: ['Wardha', 'Hinganghat', 'Arvi'],
  'Nagpur rural': ['Ramtek', 'Parseoni', 'Kalmeshwar'],
  Chandrapur: ['Bhadrawati', 'Warora', 'Rajura'],
  Gadchiroli: ['Aheri', 'Kurkheda', 'Etapalli'],
};

export const DISTRICT_COORDS: Record<string, { lat: number; lon: number; label: string }> = {
  Amravati: { lat: 21.4044, lon: 77.3227, label: 'Amravati (Melghat)' },
  Wardha: { lat: 20.7453, lon: 78.6022, label: 'Wardha' },
  'Nagpur rural': { lat: 21.1458, lon: 79.0882, label: 'Nagpur rural' },
  Chandrapur: { lat: 19.9615, lon: 79.2961, label: 'Chandrapur' },
  Gadchiroli: { lat: 20.1809, lon: 80.0044, label: 'Gadchiroli' },
};

export function loadLocalDemoPatients(): AdminPatientRow[] {
  try {
    const raw = localStorage.getItem(DEMO_PATIENTS_KEY);
    return raw ? (JSON.parse(raw) as AdminPatientRow[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalDemoPatient(input: NewAdminPatientInput): AdminPatientRow {
  const existing = loadLocalDemoPatients();
  const nextSeq = String(existing.length + 1).padStart(3, '0');
  const row: AdminPatientRow = {
    id: `local-admin-${Date.now()}`,
    syntheticId: `PREVIEW-${nextSeq}`,
    name: input.name.trim(),
    age: input.age,
    sex: input.sex,
    village: input.village.trim(),
    phc: input.phc.trim(),
    district: input.district,
    phone: input.phone.trim(),
    condition: input.condition,
    screeningResult: input.screeningResult,
    genotype: input.consentGranted && input.screeningResult !== 'Pending' ? input.screeningResult : null,
    geneticConsentGranted: input.consentGranted,
    onHydroxyurea: false,
    isPregnant: input.condition === 'Maternal / Pregnancy',
    overdue: false,
    level: 'LOW',
    score: 0,
    reason: 'Added via Admin preview form (local browser only)',
    openTaskCount: 0,
    hasActiveReferral: false,
    isSyntheticLocal: true,
    lastVisitDate: new Date().toISOString().slice(0, 10),
  };
  const updated = [row, ...existing];
  localStorage.setItem(DEMO_PATIENTS_KEY, JSON.stringify(updated));
  return row;
}

export function buildPreviewPredictions(
  clusters: OutbreakCluster[],
  districts: DistrictSummaryDto[],
  mlHealth: MlHealthStatus
): RegionPrediction[] {
  const modelLabel = mlHealth.modelLoaded && mlHealth.modelVersion
    ? `${mlHealth.modelVersion} (health only)`
    : 'No regional ML endpoint connected';

  const nowIso = new Date().toISOString();
  const staleIso = new Date(Date.now() - 9 * 86400 * 1000).toISOString();

  const items: RegionPrediction[] = clusters.map((c, idx) => ({
    id: `pred-cluster-${c.id || idx}`,
    region: `${c.villages.join(', ')}`,
    district: c.district,
    disease: 'FEVER_OUTBREAK',
    predictedCases: Math.max(c.caseCount, Math.round(c.caseCount * 1.4)),
    timePeriod: `Next 7 days (${c.windowHours}h cluster window)`,
    riskLevel: c.caseCount >= 5 ? 'CRITICAL' : 'HIGH',
    confidencePct: 68,
    isLowConfidence: false,
    isOutdated: false,
    generatedAt: nowIso,
    modelVersion: 'Rule-based outbreak detector (v2.0.0)',
    reasonsSource: 'outbreak_rule_engine',
    topReasons: [
      `${c.caseCount} similar ${c.symptomGroup} cases within ${c.windowHours}h / ${c.radiusKm} km`,
      c.ruleNote || 'Threshold exceeded from docs/rules.json',
    ],
    suggestedActions: [
      'Schedule mobile fever screening camp in affected villages for officer review.',
      'Verify ORS, paracetamol stock-outs, and referral transport readiness at local PHC.',
      'Alert district epidemiologist to confirm or dismiss cluster signal.',
    ],
    isSyntheticPreview: true,
  }));

  const fallbackDistricts = districts.length > 0
    ? districts.slice(0, 4)
    : [
        { district: 'Amravati', patients: 10, redFlags: 2, highRisk: 3, overdue: 4, villages: [] },
        { district: 'Wardha', patients: 38, redFlags: 3, highRisk: 10, overdue: 18, villages: [] },
        { district: 'Gadchiroli', patients: 34, redFlags: 2, highRisk: 9, overdue: 21, villages: [] },
      ];

  fallbackDistricts.forEach((d, idx) => {
    const disease: AdminDiseaseKey =
      idx % 3 === 0 ? 'SICKLE_CELL' : idx % 3 === 1 ? 'MATERNAL' : 'CHILD_NUTRITION';
    const isOutdated = idx === 2;
    const isLowConf = idx === 1 || d.patients < 15;
    items.push({
      id: `pred-prev-${d.district}-${disease}`,
      region: `${d.district} District Aggregate`,
      district: d.district,
      disease,
      predictedCases: Math.max(2, Math.round(d.highRisk * 0.6 + d.redFlags)),
      timePeriod: 'Next 30 days (illustrative window)',
      riskLevel: d.redFlags >= 3 ? 'HIGH' : d.highRisk >= 8 ? 'MODERATE' : 'LOW',
      confidencePct: isLowConf ? 44 : 62,
      isLowConfidence: isLowConf,
      isOutdated,
      generatedAt: isOutdated ? staleIso : nowIso,
      modelVersion: modelLabel,
      reasonsSource: 'synthetic_preview',
      topReasons: [
        `[Synthetic Preview] Regional ML endpoint pending (${MISSING_ADMIN_ENDPOINTS.regionalPredictions.split(' ')[1]})`,
        `Based on current cohort aggregates: ${maskSmallCount(d.highRisk)} high-risk, ${maskSmallCount(d.overdue)} overdue`,
      ],
      suggestedActions:
        disease === 'SICKLE_CELL'
          ? [
              'Plan proactive hydration and follow-up camp via ASHA supervisors.',
              'Review Hydroxyurea and Blood O- buffer stock before peak heat weeks.',
            ]
          : disease === 'MATERNAL'
          ? [
              'Prioritize PHC BP screening drives for pregnant women with missed visits.',
              'Confirm ambulance standby coverage between remote padas and rural hospital.',
            ]
          : [
              'Organize MUAC follow-up camp with Anganwadi and ASHA workers.',
              'Audit referral pathway capacity for Nutrition Rehabilitation Centers (NRC).',
            ],
      isSyntheticPreview: true,
    });
  });

  return items;
}

export function loadAdminActions(): AdminActionTask[] {
  try {
    const raw = localStorage.getItem(ACTIONS_KEY);
    return raw ? (JSON.parse(raw) as AdminActionTask[]) : [];
  } catch {
    return [];
  }
}

export function saveAdminActions(tasks: AdminActionTask[]): void {
  localStorage.setItem(ACTIONS_KEY, JSON.stringify(tasks));
}

export function addAdminAction(
  input: Omit<AdminActionTask, 'id' | 'createdAt' | 'updatedAt'>
): AdminActionTask[] {
  const now = new Date().toISOString();
  const next: AdminActionTask = {
    ...input,
    id: `act-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  };
  const updated = [next, ...loadAdminActions()];
  saveAdminActions(updated);
  return updated;
}

export function updateAdminActionStatus(id: string, status: ActionStatus): AdminActionTask[] {
  const now = new Date().toISOString();
  const updated = loadAdminActions().map((t) =>
    t.id === id ? { ...t, status, updatedAt: now } : t
  );
  saveAdminActions(updated);
  return updated;
}
