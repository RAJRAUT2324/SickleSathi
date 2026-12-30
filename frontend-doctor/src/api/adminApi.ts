import { getAuthToken } from '@/lib/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const ML_HEALTH_URL = (import.meta.env.VITE_ML_HEALTH_URL || 'http://127.0.0.1:8000/health').replace(/\/$/, '');

const SIM_OFFLINE_KEY = 'sicklesathi_sim_offline';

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

export type AdminDiseaseKey = 'SICKLE_CELL';

export interface HouseholdOption {
  id: string;
  village: string;
  district?: string;
  headName?: string;
  members?: Array<{ name: string; relation?: string; age?: number; screeningStatus?: string }>;
}

export interface AshaUserOption {
  id: string;
  username: string;
  name: string;
  village?: string;
  district?: string;
  phc?: string;
}

export interface CreatePatientPayload {
  name: string;
  age: number;
  sex: 'F' | 'M' | 'O';
  district: string;
  village: string;
  phone?: string;
  genotype: 'SS' | 'SC' | 'Sbeta0' | 'Carrier' | 'Unknown';
  onHydroxyurea: boolean;
  isPregnant: boolean;
  priorCrises12m: number;
  lastVisitDate?: string;
  abhaId?: string;
  provisionalId?: string;
  householdId?: string;
  newHousehold?: {
    headName: string;
    village: string;
    district: string;
  };
  assignedAsha?: string;
  phc?: string;
  careConsentGranted: boolean;
  geneticConsentGranted: boolean;
}

export interface CreatePatientResponse {
  id: string;
  syntheticId: string;
  provisionalId: string;
  abhaId?: string | null;
  name: string;
  age: number;
  sex: string;
  district: string;
  village: string;
  phc?: string;
  householdId?: string | null;
  assignedAsha?: string | null;
  genotype?: string | null;
  geneticConsentGranted: boolean;
  careConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  priorCrises12m: number;
  lastVisitDate?: string | null;
  source: string;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'RED_FLAG';
  riskScore: number;
  tasksCreated: number;
}

export interface AdminPatientDetail {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  phc?: string;
  phcPhone?: string;
  genotype?: string | null;
  geneticConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  householdId?: string | null;
  lastVisitDate?: string | null;
  lastCbcDate?: string | null;
  priorCrises12m: number;
  abhaId?: string | null;
  provisionalId?: string | null;
  latestRisk?: {
    level: 'LOW' | 'MODERATE' | 'HIGH' | 'RED_FLAG';
    score: number;
    summaryReason?: string;
    redFlagReasons?: string[];
  } | null;
  tasks?: Array<{
    id: string;
    type: string;
    title: string;
    dueDate?: string;
    status: string;
    priority?: string;
  }>;
  consents?: Array<{
    id: string;
    purpose: string;
    granted: boolean;
    grantedAt?: string;
    recordedBy?: string;
  }>;
  household?: HouseholdOption | null;
  rulesDisclaimer?: string;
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

  async createPatient(payload: CreatePatientPayload): Promise<CreatePatientResponse> {
    return adminFetch<CreatePatientResponse>(`/patients`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getPatientDetail(id: string): Promise<AdminPatientDetail> {
    return adminFetch<AdminPatientDetail>(`/patients/${encodeURIComponent(id)}`);
  },

  async getHouseholds(village?: string): Promise<HouseholdOption[]> {
    const qs = village ? `?village=${encodeURIComponent(village)}` : '';
    return adminFetch<HouseholdOption[]>(`/households${qs}`);
  },

  async getAshaUsers(village?: string): Promise<AshaUserOption[]> {
    const qs = village ? `?village=${encodeURIComponent(village)}` : '';
    return adminFetch<AshaUserOption[]>(`/users/asha${qs}`);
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
