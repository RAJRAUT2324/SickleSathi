export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'RED_FLAG';
export type ReferralStatus = 'REFERRED' | 'REACHED' | 'ADMITTED' | 'DISCHARGED';
export type TaskStatus = 'OPEN' | 'DONE' | 'ESCALATED';

export interface AuthUser {
  token: string;
  userId: string;
  username: string;
  name: string;
  role: 'ASHA' | 'DOCTOR' | 'ADMIN';
  village: string;
  phc: string;
  district: string;
  language: 'en' | 'mr' | 'hi';
}

export interface FiredRule {
  ruleId: string;
  label: string;
  points: number;
  detail: string;
}

export interface MlFeatureContribution {
  feature: string;
  importance: number;
  direction: string;
}

export interface MlSecondOpinion {
  probability: number;
  label: string;
  topFeatures: MlFeatureContribution[];
  disclaimer: string;
  inputMode?: string;
  imputedDefaults?: string[];
}

export interface PriorityListItem {
  patientId: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester: number | null;
  lastVisitDate: string | null;
  phcPhone: string | null;
  level: RiskLevel;
  score: number;
  reason: string;
  redFlagMessage: string | null;
  redFlagReasons: string[];
  firedRules: FiredRule[];
  mlSecondOpinion: MlSecondOpinion | null;
  hasActiveReferral: boolean;
  activeReferralId: string | null;
  activeReferralStatus: ReferralStatus | null;
  activeReferralEscalated: boolean;
  openTaskCount: number;
  hasUnscreenedSiblings: boolean;
}

export interface Citation {
  chunkId: string;
  source: string;
  page: number | null;
  excerpt: string;
}

export interface RagExplanation {
  headline: string;
  combinedReasoning?: string;
  mlStatusPill?: string;
  whyItMatters: string;
  citations: Citation[];
  plainSteps: string[];
  comparison: string;
  arithmeticSteps: string[];
  grounded: boolean;
  noGuidelineMatch: boolean;
  sourceMode: string;
  language: string;
  generatedAt?: string;
}

export interface RiskSnapshot {
  id: string;
  patientId: string;
  score: number;
  level: RiskLevel;
  firedRules: FiredRule[];
  redFlagReasons: string[];
  redFlagMessage: string | null;
  summaryReason: string;
  rulesVersion: string;
  mlSecondOpinion: MlSecondOpinion | null;
  explanation?: RagExplanation | null;
  computedAt: string;
}

export interface PatientEvent {
  id: string;
  patientId: string;
  type: string;
  eventDate: string;
  enteredAt: string;
  severity: number | null;
  missedDoseReason: string | null;
  recordedBy: string;
  recordedByRole?: string;
  source?: string;
  syncedFromOffline: boolean;
  clientEventId?: string;
  feverDays?: number | null;
  maxTempC?: number | null;
  yellowEyes?: boolean;
  severePallor?: boolean;
  redFlagCodes?: string[];
  notes?: string;
  details?: Record<string, unknown>;
}

export interface TaskItem {
  id: string;
  patientId: string;
  type: 'overdue_visit' | 'missed_dose' | 'cbc_due' | 'referral_followup';
  dueDate: string;
  status: TaskStatus;
  assignedTo: string;
  priority: string;
  title: string;
  notes?: string;
  referralId?: string;
}

export interface Referral {
  id: string;
  patientId: string;
  village: string;
  reason: string;
  status: ReferralStatus;
  referredAt: string;
  reachedAt?: string | null;
  escalated: boolean;
  escalatedAt?: string | null;
  createdBy: string;
  notes?: string;
}

export interface Consent {
  id: string;
  patientId: string;
  purpose: string;
  granted: boolean;
  grantedAt: string;
  recordedBy: string;
}

export interface HouseholdMember {
  memberId: string;
  name: string;
  relation: string;
  age: number;
  sex: string;
  screeningStatus: 'SCREENED' | 'UNSCREENED' | 'PENDING';
  patientId?: string | null;
  isSibling: boolean;
}

export interface Household {
  id: string;
  village: string;
  district: string;
  headName: string;
  members: HouseholdMember[];
  unscreenedMembers: HouseholdMember[];
}

export interface VaccinationRecord {
  name: string;
  date: string | null;
  nextDueDate: string | null;
  status: 'COMPLETED' | 'DUE' | 'OVERDUE' | string;
}

export interface PatientDetail {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  phc?: string | null;
  genotype: string | null;
  geneticConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester: number | null;
  householdId: string | null;
  lastVisitDate: string | null;
  lastCbcDate: string | null;
  priorCrises12m: number;
  abhaId: string | null;
  provisionalId: string;
  phcPhone: string | null;
  latestRisk: RiskSnapshot | null;
  tasks: TaskItem[];
  referrals: Referral[];
  consents: Consent[];
  household: Household | null;
  rulesDisclaimer: string;
  vaccinations?: VaccinationRecord[];
}

export type ScopeMode = 'MY_VILLAGE' | 'MY_DISTRICT' | 'ALL_DISTRICTS';

export interface PatientListItem {
  id: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  phc?: string | null;
  genotype: string | null;
  geneticConsentGranted: boolean;
  onHydroxyurea: boolean;
  isPregnant: boolean;
  trimester: number | null;
  lastVisitDate: string | null;
  nextDueDate: string | null;
  overdue: boolean;
  level: RiskLevel;
  score: number;
  reason: string;
  abhaId: string | null;
  provisionalId: string;
  openTaskCount: number;
  hasActiveReferral: boolean;
}

export interface PagedPatientsResponse {
  items: PatientListItem[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
  scope: ScopeMode;
  broaderScopeAllowed: boolean;
  demoBanner: boolean;
}

export interface VillageCount {
  village: string;
  district: string;
  patients: number;
  redFlags: number;
  highRisk: number;
  overdue: number;
}

export interface DistrictSummary {
  district: string;
  patients: number;
  redFlags: number;
  highRisk: number;
  overdue: number;
  villages: VillageCount[];
}

export interface TodaySummary {
  referNow: number;
  highRisk: number;
  dueToday: number;
  visitsDoneThisMonth: number;
  village: string;
  date: string;
}

export interface MonthlyVisitCount {
  month: string;
  label: string;
  count: number;
}

export interface UpcomingScheduleItem {
  key: string;
  title: string;
  dueDate: string;
  status: 'OVERDUE' | 'DUE_SOON' | 'SCHEDULED' | string;
  daysDelta: number;
  intervalDays: number;
}

export interface VisitsScheduleResponse {
  patientId: string;
  visitsThisMonth: number;
  averagePerMonth: number;
  longestGapDays: number;
  monthlyCounts: MonthlyVisitCount[];
  upcomingSchedule: UpcomingScheduleItem[];
  pastVisits: PatientEvent[];
}

export interface WeatherContext {
  district: string;
  village: string;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  observedAt: string | null;
  flags: string[];
  modifierPoints: number;
  available: boolean;
  cached: boolean;
  source: string; // open_meteo | cache_fallback | unavailable
  disclaimer: string;
  fetchedAt: string | null;
}

export interface RiskAssessmentResponse {
  patientId: string;
  level: RiskLevel;
  score: number;
  redFlagMessage: string | null;
  redFlagReasons: string[];
  firedRules: FiredRule[];
  rulesVersion: string;
  disclaimer: string;
  thresholds: { lowMax: number; moderateMax: number; highMin: number };
  mlSecondOpinion: MlSecondOpinion | null;
  explanation: RagExplanation;
  mlComparisonStatus?: 'AGREE' | 'DISAGREE' | 'RED_FLAG_OVERRIDE' | 'ML_UNAVAILABLE';
  lastMlComputedAt?: string | null;
  weatherContext?: WeatherContext | null;
}

export interface AgentMessageDto {
  id: string;
  patientId: string;
  askedBy: string;
  question: string;
  answer: string;
  citations: Citation[];
  language: string;
  sourceMode: string;
  disclaimer: string;
  noGuidelineMatch: boolean;
  createdAt: string;
}

export interface CreateEventPayload {
  patientId: string;
  type: string;
  eventDate: string;
  severity?: number | null;
  missedDoseReason?: string | null;
  syncedFromOffline?: boolean;
  clientEventId: string;
  feverDays?: number | null;
  maxTempC?: number | null;
  yellowEyes?: boolean;
  severePallor?: boolean;
  redFlagCodes?: string[];
  notes?: string;
  details?: Record<string, unknown>;
}

export interface CounselingResponse {
  sessionId: string;
  status1: string;
  status2: string;
  outcomeProbabilities: {
    disease: number;
    carrier: number;
    normal: number;
  };
  plainLanguageExplanation: string;
  referredToCounselor: boolean;
  createdAt: string;
}
