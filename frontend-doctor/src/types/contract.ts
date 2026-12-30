export type UserRole = 'ASHA' | 'PHC_NURSE' | 'DOCTOR' | 'ADMIN';
export type Genotype = 'SS' | 'SC' | 'Sbeta0';
export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'RED_FLAG';
export type TaskType = 'overdue_visit' | 'missed_dose' | 'cbc_due' | 'referral_followup';
export type TaskStatus = 'OPEN' | 'DONE' | 'ESCALATED';
export type ReferralStatus = 'REFERRED' | 'REACHED' | 'ADMITTED' | 'DISCHARGED';
export type EventType =
  | 'fever'
  | 'pain'
  | 'low_fluid'
  | 'infection'
  | 'missed_dose'
  | 'visit'
  | 'referral'
  | 'breathlessness'
  | 'pallor';
export type MissedDoseReason = 'forgot' | 'stockout';
export type Language = 'en' | 'mr' | 'hi';

export interface ApiError {
  error: string;
  message: string;
}

export interface User {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  village?: string;
  phc?: string;
  district: string;
  language: Language;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Patient {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: 'M' | 'F' | 'O';
  village: string;
  phc: string;
  district: string;
  genotype: Genotype;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester?: 1 | 2 | 3 | null;
  householdId: string;
  lastVisitDate: string;
  abhaId?: string | null;
  provisionalId?: string | null;
}

export interface Household {
  id: string;
  village: string;
  phc: string;
  district: string;
  members: string[];
  unscreenedMembers: string[];
}

export interface ClinicalEvent {
  id: string;
  patientId: string;
  type: EventType;
  eventDate: string;
  enteredAt: string;
  severity?: number;
  missedDoseReason?: MissedDoseReason;
  feverDays?: number;
  notes?: string;
  recordedBy: string;
  syncedFromOffline: boolean;
}

export interface RiskSnapshot {
  id: string;
  patientId: string;
  score: number;
  level: RiskLevel;
  firedRules: string[];
  rulesVersion: number;
  mlSecondOpinion?: string | null;
  computedAt: string;
}

export interface CareTask {
  id: string;
  patientId: string;
  type: TaskType;
  dueDate: string;
  status: TaskStatus;
  assignedTo: string;
}

export interface Referral {
  id: string;
  patientId: string;
  patientName?: string;
  syntheticId?: string;
  village?: string;
  phc?: string;
  district?: string;
  reason: string;
  status: ReferralStatus;
  referredAt: string;
  reachedAt?: string | null;
  admittedAt?: string | null;
  dischargedAt?: string | null;
  escalated: boolean;
  phcPhone?: string;
  riskLevel?: RiskLevel;
}

export interface Consent {
  id: string;
  patientId: string;
  purpose: string;
  granted: boolean;
  grantedAt: string;
}

export interface RuleWeight {
  key: string;
  label: string;
  category: string;
  condition: string;
  points: number;
}

export interface RedFlagRule {
  key: string;
  label: string;
  message: string;
}

export interface RulesConfig {
  id: string;
  version: number;
  thresholds: {
    lowMax: number;
    moderateMax: number;
    highMin: number;
  };
  weights: RuleWeight[];
  redFlags: RedFlagRule[];
  updatedBy: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entity: string;
  summary?: string;
  at: string;
}

export interface PhcContact {
  phc: string;
  district: string;
  phone: string;
  medicalOfficer: string;
  villages: string[];
}

export interface FilterParams {
  district?: string;
  phc?: string;
  village?: string;
}

export interface OverviewSummary {
  totalPatients: number;
  highRiskCount: number;
  redFlagCount: number;
  overdueFollowUps: number;
  incompleteReferrals: number;
}

export interface DoctorPatientRow {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: 'M' | 'F' | 'O';
  village: string;
  phc: string;
  district: string;
  genotype: Genotype | null;
  geneticConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester?: 1 | 2 | 3 | null;
  lastVisitDate: string;
  score: number;
  riskLevel: RiskLevel;
  firedRules: string[];
  redFlagTriggered: boolean;
  overdueTasksCount: number;
  activeReferralStatus?: ReferralStatus | null;
}

export interface DoctorOverviewResponse {
  summary: OverviewSummary;
  highestRiskPatients: DoctorPatientRow[];
  filterOptions: {
    districts: string[];
    phcs: { name: string; district: string }[];
    villages: { name: string; phc: string; district: string }[];
  };
  rulesVersion: number;
}

export interface VillageRiskBucket {
  village: string;
  phc: string;
  district: string;
  LOW: number;
  MODERATE: number;
  HIGH: number;
  RED_FLAG: number;
}

export interface WeeklyOverduePoint {
  week: string;
  label: string;
  overdueCount: number;
  escalatedCount: number;
}

export interface ReferralStats {
  total: number;
  REFERRED: number;
  REACHED: number;
  ADMITTED: number;
  DISCHARGED: number;
  escalated: number;
  completionRate: number;
}

export interface MissedDoseReasonStat {
  reason: MissedDoseReason;
  count: number;
  percentage: number;
}

export interface DoctorAnalyticsResponse {
  riskByVillage: VillageRiskBucket[];
  overdueByWeek: WeeklyOverduePoint[];
  referralStats: ReferralStats;
  missedDoseReasons: MissedDoseReasonStat[];
  pregnantPatients: DoctorPatientRow[];
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface RulesResponse {
  rules: RulesConfig;
  history: AuditLog[];
}

export interface PatientHandoverResponse {
  patient: {
    id: string;
    syntheticId: string;
    name: string;
    age: number;
    sex: 'M' | 'F' | 'O';
    village: string;
    phc: string;
    district: string;
    genotype: Genotype | null;
    geneticConsentGranted: boolean;
    onHydroxyurea: boolean;
    isPregnant: boolean;
    trimester?: 1 | 2 | 3 | null;
    lastVisitDate: string;
    abhaId?: string | null;
    provisionalId?: string | null;
  };
  risk: RiskSnapshot;
  redFlagMessage?: string | null;
  timeline90Days: ClinicalEvent[];
  missedDoses: {
    total: number;
    forgot: number;
    stockout: number;
    events: ClinicalEvent[];
  };
  pendingTasks: CareTask[];
  referralHistory: Referral[];
  household: {
    id: string;
    totalMembers: number;
    screenedCount: number;
    unscreenedCount: number;
    members: string[];
    unscreenedMembers: string[];
  };
  generatedAt: string;
  rulesVersion: number;
}

export interface UpdateRulesRequest {
  weights: RuleWeight[];
  redFlags: RedFlagRule[];
  thresholds?: {
    lowMax: number;
    moderateMax: number;
    highMin: number;
  };
  changeNote?: string;
}

export interface PatientRuleFactors {
  feverDays: number;
  maxPainSeverity: number;
  lowFluid: boolean;
  recentInfection: boolean;
  missedDosesCount: number;
  daysSinceVisit: number;
  priorCrisesCount: number;
  extremeTemperature: boolean;
  pallorOrYellowEyes: boolean;
  redFlagKeys: string[];
}

export interface RiskImpactPreview {
  totalChanged: number;
  transitions: { from: RiskLevel; to: RiskLevel; count: number }[];
  affectedPatients: {
    id: string;
    syntheticId: string;
    name: string;
    oldLevel: RiskLevel;
    newLevel: RiskLevel;
    oldScore: number;
    newScore: number;
  }[];
}
