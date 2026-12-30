import type {
  ApiError,
  DoctorAnalyticsResponse,
  DoctorOverviewResponse,
  DoctorPatientRow,
  FilterParams,
  LoginRequest,
  LoginResponse,
  PagedResponse,
  PatientHandoverResponse,
  Referral,
  ReferralStatus,
  RiskLevel,
  RulesResponse,
  UpdateRulesRequest,
} from '@/types/contract';
import {
  getMockAnalytics,
  getMockHandover,
  getMockOverview,
  getMockPatients,
  getMockReferrals,
  getMockRules,
  mockLogin,
  updateMockRules,
} from '@/mocks/mockEngine';

export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? 'false').toLowerCase() === 'true';
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api').replace(/\/$/, '');

export type PortalKind = 'clinical' | 'admin';

const TOKEN_STORAGE_KEYS: Record<PortalKind, string> = {
  clinical: 'sicklesathi_doctor_token',
  admin: 'sicklesathi_admin_token',
};

export function portalForPathname(pathname: string = typeof window !== 'undefined' ? window.location.pathname : '/'): PortalKind {
  return pathname.startsWith('/admin') ? 'admin' : 'clinical';
}

export function getAuthToken(portal?: PortalKind): string | null {
  const target = portal ?? portalForPathname();
  return localStorage.getItem(TOKEN_STORAGE_KEYS[target]);
}

export function setAuthToken(token: string | null, portal?: PortalKind) {
  const target = portal ?? portalForPathname();
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEYS[target], token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEYS[target]);
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== null) {
      qs.set(key, String(value));
    }
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : '';
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errPayload: ApiError = {
      error: `HTTP_${response.status}`,
      message: response.statusText || 'Request failed',
    };
    try {
      const parsed = (await response.json()) as Partial<ApiError>;
      if (parsed.error && parsed.message) {
        errPayload = { error: parsed.error, message: parsed.message };
      }
    } catch {
      // keep default error shape
    }
    throw errPayload;
  }

  return (await response.json()) as T;
}

export const api = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    if (USE_MOCK) return mockLogin(payload);
    return request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getOverview(filters: FilterParams): Promise<DoctorOverviewResponse> {
    if (USE_MOCK) return getMockOverview(filters);
    return request<DoctorOverviewResponse>(
      `/doctor/overview${buildQuery({ ...filters })}`
    );
  },

  async getAnalytics(filters: FilterParams): Promise<DoctorAnalyticsResponse> {
    if (USE_MOCK) return getMockAnalytics(filters);
    return request<DoctorAnalyticsResponse>(
      `/doctor/analytics${buildQuery({ ...filters })}`
    );
  },

  async getReferrals(params: {
    status?: ReferralStatus | '';
    escalated?: boolean;
    district?: string;
    phc?: string;
    village?: string;
  }): Promise<Referral[]> {
    if (USE_MOCK) return getMockReferrals(params);
    return request<Referral[]>(`/doctor/referrals${buildQuery(params)}`);
  },

  async getPatients(params: {
    search?: string;
    district?: string;
    phc?: string;
    village?: string;
    riskLevel?: RiskLevel | '';
    page?: number;
    size?: number;
  }): Promise<PagedResponse<DoctorPatientRow>> {
    if (USE_MOCK) return getMockPatients(params);
    return request<PagedResponse<DoctorPatientRow>>(`/doctor/patients${buildQuery(params)}`);
  },

  async getPatientHandover(patientId: string): Promise<PatientHandoverResponse> {
    if (USE_MOCK) return getMockHandover(patientId);
    return request<PatientHandoverResponse>(`/patients/${encodeURIComponent(patientId)}/handover`);
  },

  async getRules(): Promise<RulesResponse> {
    if (USE_MOCK) return getMockRules();
    return request<RulesResponse>('/rules');
  },

  async updateRules(payload: UpdateRulesRequest, actorName: string): Promise<RulesResponse> {
    if (USE_MOCK) return updateMockRules(payload, actorName);
    return request<RulesResponse>('/rules', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
