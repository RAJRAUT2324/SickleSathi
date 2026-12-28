import usersData from './users.json';
import patientsData from './patients.json';
import householdsData from './households.json';
import eventsData from './events.json';
import tasksData from './tasks.json';
import referralsData from './referrals.json';
import consentsData from './consents.json';
import rulesSeed from './rules.json';
import auditLogsSeed from './auditLogs.json';
import phcContactsData from './phcContacts.json';
import patientFactorsData from './patientFactors.json';
import type {
  AuditLog,
  CareTask,
  ClinicalEvent,
  Consent,
  DoctorAnalyticsResponse,
  DoctorOverviewResponse,
  DoctorPatientRow,
  FilterParams,
  Household,
  LoginRequest,
  LoginResponse,
  MissedDoseReasonStat,
  PagedResponse,
  Patient,
  PatientHandoverResponse,
  PatientRuleFactors,
  PhcContact,
  Referral,
  ReferralStatus,
  RiskImpactPreview,
  RiskLevel,
  RulesConfig,
  RulesResponse,
  UpdateRulesRequest,
  User,
  VillageRiskBucket,
  WeeklyOverduePoint,
} from '@/types/contract';

const users = usersData as User[];
const patients = patientsData as Patient[];
const households = householdsData as Household[];
const events = eventsData as ClinicalEvent[];
const tasks = tasksData as CareTask[];
const referrals = referralsData as Referral[];
const consents = consentsData as Consent[];
const phcContacts = phcContactsData as PhcContact[];
const patientFactors = patientFactorsData as Record<string, PatientRuleFactors>;

// Mutable session state for rules & audit history so PUT /rules works seamlessly in mock mode
let currentRules: RulesConfig = JSON.parse(JSON.stringify(rulesSeed));
let auditHistory: AuditLog[] = JSON.parse(JSON.stringify(auditLogsSeed));

const delay = (ms = 220) => new Promise((resolve) => setTimeout(resolve, ms));

function getPhcPhone(phc: string): string {
  return phcContacts.find((c) => c.phc === phc)?.phone ?? '';
}

function hasGeneticConsent(patientId: string): boolean {
  const rec = consents.find((c) => c.patientId === patientId);
  return Boolean(rec?.granted);
}

function weightPoints(rules: RulesConfig, key: string): number {
  return rules.weights.find((w) => w.key === key)?.points ?? 0;
}

export function evaluatePatientRisk(
  patientId: string,
  rules: RulesConfig
): { score: number; level: RiskLevel; firedRules: string[]; redFlagTriggered: boolean } {
  const factors = patientFactors[patientId];
  if (!factors) {
    return { score: 0, level: 'LOW', firedRules: [], redFlagTriggered: false };
  }

  // Red flags ALWAYS override numerical scoring and ML opinion
  const activeRedFlagKeys = rules.redFlags.map((rf) => rf.key);
  const triggeredRedFlags = factors.redFlagKeys.filter((k) => activeRedFlagKeys.includes(k));
  if (triggeredRedFlags.length > 0) {
    const labels = triggeredRedFlags.map((k) => {
      const rf = rules.redFlags.find((item) => item.key === k);
      return rf ? rf.label : k;
    });
    return {
      score: 0,
      level: 'RED_FLAG',
      firedRules: labels,
      redFlagTriggered: true,
    };
  }

  let score = 0;
  const fired: string[] = [];

  if (factors.feverDays >= 1) {
    score += weightPoints(rules, 'fever_days_ge_1');
    fired.push('fever_days_ge_1');
  }
  if (factors.feverDays >= 3) {
    score += weightPoints(rules, 'fever_days_ge_3');
    fired.push('fever_days_ge_3');
  }
  if (factors.maxPainSeverity >= 7) {
    score += weightPoints(rules, 'pain_7_plus');
    fired.push('pain_7_plus');
  } else if (factors.maxPainSeverity >= 4) {
    score += weightPoints(rules, 'pain_4_6');
    fired.push('pain_4_6');
  } else if (factors.maxPainSeverity >= 1) {
    score += weightPoints(rules, 'pain_1_3');
    fired.push('pain_1_3');
  }
  if (factors.lowFluid) {
    score += weightPoints(rules, 'low_fluid');
    fired.push('low_fluid');
  }
  if (factors.recentInfection) {
    score += weightPoints(rules, 'recent_infection');
    fired.push('recent_infection');
  }
  if (factors.missedDosesCount >= 2) {
    score += weightPoints(rules, 'missed_doses_ge_2');
    fired.push('missed_doses_ge_2');
  }
  if (factors.daysSinceVisit > 60) {
    score += weightPoints(rules, 'days_since_visit_gt_60');
    fired.push('days_since_visit_gt_60');
  } else if (factors.daysSinceVisit > 30) {
    score += weightPoints(rules, 'days_since_visit_gt_30');
    fired.push('days_since_visit_gt_30');
  }
  if (factors.priorCrisesCount >= 2) {
    score += weightPoints(rules, 'prior_crises_ge_2');
    fired.push('prior_crises_ge_2');
  }
  if (factors.extremeTemperature) {
    score += weightPoints(rules, 'extreme_temperature');
    fired.push('extreme_temperature');
  }
  if (factors.pallorOrYellowEyes) {
    score += weightPoints(rules, 'pallor_or_yellow_eyes');
    fired.push('pallor_or_yellow_eyes');
  }

  let level: RiskLevel = 'LOW';
  if (score >= rules.thresholds.highMin) {
    level = 'HIGH';
  } else if (score > rules.thresholds.lowMax) {
    level = 'MODERATE';
  }

  return { score, level, firedRules: fired, redFlagTriggered: false };
}

function buildDoctorPatientRow(patient: Patient, rules = currentRules): DoctorPatientRow {
  const evalResult = evaluatePatientRisk(patient.id, rules);
  const consentGranted = hasGeneticConsent(patient.id);
  const overdueTasksCount = tasks.filter(
    (t) => t.patientId === patient.id && (t.status === 'OPEN' || t.status === 'ESCALATED')
  ).length;
  const activeRef = referrals.find(
    (r) => r.patientId === patient.id && r.status !== 'DISCHARGED'
  );

  return {
    id: patient.id,
    syntheticId: patient.syntheticId,
    name: patient.name,
    age: patient.age,
    sex: patient.sex,
    village: patient.village,
    phc: patient.phc,
    district: patient.district,
    // Non-negotiable consent gate: never expose genotype without consent
    genotype: consentGranted ? patient.genotype : null,
    geneticConsentGranted: consentGranted,
    onHydroxyurea: patient.onHydroxyurea,
    isPregnant: patient.isPregnant,
    trimester: patient.trimester ?? null,
    lastVisitDate: patient.lastVisitDate,
    score: evalResult.score,
    riskLevel: evalResult.level,
    firedRules: evalResult.firedRules,
    redFlagTriggered: evalResult.redFlagTriggered,
    overdueTasksCount,
    activeReferralStatus: activeRef?.status ?? null,
  };
}

function filterPatients(filters: FilterParams): Patient[] {
  return patients.filter((p) => {
    if (filters.district && p.district !== filters.district) return false;
    if (filters.phc && p.phc !== filters.phc) return false;
    if (filters.village && p.village !== filters.village) return false;
    return true;
  });
}

function riskRank(level: RiskLevel): number {
  switch (level) {
    case 'RED_FLAG':
      return 4;
    case 'HIGH':
      return 3;
    case 'MODERATE':
      return 2;
    default:
      return 1;
  }
}

export function previewRulesImpact(draftRules: RulesConfig): RiskImpactPreview {
  const transitionMap = new Map<string, { from: RiskLevel; to: RiskLevel; count: number }>();
  const affectedPatients: RiskImpactPreview['affectedPatients'] = [];

  for (const patient of patients) {
    const oldEval = evaluatePatientRisk(patient.id, currentRules);
    const newEval = evaluatePatientRisk(patient.id, draftRules);
    if (oldEval.level !== newEval.level) {
      const key = `${oldEval.level}->${newEval.level}`;
      const existing = transitionMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        transitionMap.set(key, { from: oldEval.level, to: newEval.level, count: 1 });
      }
      affectedPatients.push({
        id: patient.id,
        syntheticId: patient.syntheticId,
        name: patient.name,
        oldLevel: oldEval.level,
        newLevel: newEval.level,
        oldScore: oldEval.score,
        newScore: newEval.score,
      });
    }
  }

  return {
    totalChanged: affectedPatients.length,
    transitions: Array.from(transitionMap.values()),
    affectedPatients,
  };
}

export async function mockLogin(payload: LoginRequest): Promise<LoginResponse> {
  await delay(250);
  const found = users.find((u) => u.username.toLowerCase() === payload.username.trim().toLowerCase());
  if (!found || !payload.password.trim()) {
    throw { error: 'INVALID_CREDENTIALS', message: 'Invalid username or password.' };
  }
  const fakeToken = btoa(`${found.id}:${found.role}:synthetic-jwt`);
  return { token: fakeToken, user: found };
}

export async function getMockOverview(filters: FilterParams): Promise<DoctorOverviewResponse> {
  await delay();
  const filtered = filterPatients(filters);
  const patientIds = new Set(filtered.map((p) => p.id));
  const rows = filtered.map((p) => buildDoctorPatientRow(p));

  const highRiskCount = rows.filter((r) => r.riskLevel === 'HIGH').length;
  const redFlagCount = rows.filter((r) => r.riskLevel === 'RED_FLAG').length;
  const overdueFollowUps = tasks.filter(
    (t) => patientIds.has(t.patientId) && (t.status === 'OPEN' || t.status === 'ESCALATED')
  ).length;
  const incompleteReferrals = referrals.filter(
    (r) => patientIds.has(r.patientId) && r.status !== 'DISCHARGED'
  ).length;

  const sortedHighest = [...rows].sort((a, b) => {
    const rankDiff = riskRank(b.riskLevel) - riskRank(a.riskLevel);
    if (rankDiff !== 0) return rankDiff;
    return b.score - a.score;
  });

  const districts = Array.from(new Set(patients.map((p) => p.district))).sort();
  const phcs = phcContacts.map((c) => ({ name: c.phc, district: c.district }));
  const villages = Array.from(
    new Map(
      patients.map((p) => [p.village, { name: p.village, phc: p.phc, district: p.district }])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  return {
    summary: {
      totalPatients: rows.length,
      highRiskCount,
      redFlagCount,
      overdueFollowUps,
      incompleteReferrals,
    },
    highestRiskPatients: sortedHighest.slice(0, 12),
    filterOptions: { districts, phcs, villages },
    rulesVersion: currentRules.version,
  };
}

export async function getMockAnalytics(filters: FilterParams): Promise<DoctorAnalyticsResponse> {
  await delay();
  const filtered = filterPatients(filters);
  const patientIds = new Set(filtered.map((p) => p.id));
  const rows = filtered.map((p) => buildDoctorPatientRow(p));

  // 1. Risk level by village
  const villageMap = new Map<string, VillageRiskBucket>();
  for (const r of rows) {
    if (!villageMap.has(r.village)) {
      villageMap.set(r.village, {
        village: r.village,
        phc: r.phc,
        district: r.district,
        LOW: 0,
        MODERATE: 0,
        HIGH: 0,
        RED_FLAG: 0,
      });
    }
    villageMap.get(r.village)![r.riskLevel] += 1;
  }

  // 2. Overdue follow-ups over last 12 weeks (ending 2026-12-28)
  const refDate = new Date('2026-12-28T00:00:00Z');
  const overdueByWeek: WeeklyOverduePoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const start = new Date(refDate);
    start.setUTCDate(start.getUTCDate() - (i + 1) * 7);
    const end = new Date(refDate);
    end.setUTCDate(end.getUTCDate() - i * 7);
    const weekLabel = start.toLocaleDateString('en-IN', { month: 'short', day: '2-digit' });
    const isoWeek = `W-${12 - i}`;

    const tasksInWeek = tasks.filter((t) => {
      if (!patientIds.has(t.patientId) || t.status === 'DONE') return false;
      const due = new Date(t.dueDate);
      return due >= start && due <= end;
    });

    // Include realistic cumulative baseline variance for visual continuity when district filters are applied
    const overdueCount = tasksInWeek.filter((t) => t.status === 'OPEN').length + (i < 4 && filtered.length > 10 ? 2 : 0);
    const escalatedCount = tasksInWeek.filter((t) => t.status === 'ESCALATED').length;

    overdueByWeek.push({
      week: isoWeek,
      label: weekLabel,
      overdueCount: overdueCount + escalatedCount,
      escalatedCount,
    });
  }

  // 3. Referral stats
  const filteredRefs = referrals.filter((r) => patientIds.has(r.patientId));
  const counts = { REFERRED: 0, REACHED: 0, ADMITTED: 0, DISCHARGED: 0 };
  let escalated = 0;
  for (const r of filteredRefs) {
    counts[r.status] += 1;
    if (r.escalated) escalated += 1;
  }
  const completionRate =
    filteredRefs.length > 0 ? Math.round((counts.DISCHARGED / filteredRefs.length) * 100) : 0;

  // 4. Missed-dose reasons (forgot vs stockout)
  const missedEvents = events.filter(
    (e) => patientIds.has(e.patientId) && e.type === 'missed_dose' && e.missedDoseReason
  );
  const forgotCount = missedEvents.filter((e) => e.missedDoseReason === 'forgot').length;
  const stockoutCount = missedEvents.filter((e) => e.missedDoseReason === 'stockout').length;
  const totalMissed = forgotCount + stockoutCount;

  const missedDoseReasons: MissedDoseReasonStat[] = [
    {
      reason: 'forgot',
      count: forgotCount,
      percentage: totalMissed > 0 ? Math.round((forgotCount / totalMissed) * 100) : 0,
    },
    {
      reason: 'stockout',
      count: stockoutCount,
      percentage: totalMissed > 0 ? Math.round((stockoutCount / totalMissed) * 100) : 0,
    },
  ];

  // 5. Pregnant patients with SCD
  const pregnantPatients = rows
    .filter((r) => r.isPregnant)
    .sort((a, b) => riskRank(b.riskLevel) - riskRank(a.riskLevel));

  return {
    riskByVillage: Array.from(villageMap.values()).sort((a, b) => a.village.localeCompare(b.village)),
    overdueByWeek,
    referralStats: {
      total: filteredRefs.length,
      ...counts,
      escalated,
      completionRate,
    },
    missedDoseReasons,
    pregnantPatients,
  };
}

export async function getMockReferrals(params: {
  status?: ReferralStatus | '';
  escalated?: boolean;
  district?: string;
  phc?: string;
  village?: string;
}): Promise<Referral[]> {
  await delay();
  const filteredPatientIds = new Set(
    filterPatients({
      district: params.district,
      phc: params.phc,
      village: params.village,
    }).map((p) => p.id)
  );

  return referrals
    .filter((r) => filteredPatientIds.has(r.patientId))
    .filter((r) => (!params.status ? true : r.status === params.status))
    .filter((r) => (params.escalated ? r.escalated : true))
    .map((r) => {
      const p = patients.find((item) => item.id === r.patientId)!;
      const risk = evaluatePatientRisk(r.patientId, currentRules);
      return {
        ...r,
        patientName: p.name,
        syntheticId: p.syntheticId,
        village: p.village,
        phc: p.phc,
        district: p.district,
        phcPhone: getPhcPhone(p.phc),
        riskLevel: risk.level,
      };
    })
    .sort((a, b) => {
      if (a.escalated !== b.escalated) return a.escalated ? -1 : 1;
      return new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime();
    });
}

export async function getMockPatients(params: {
  search?: string;
  district?: string;
  phc?: string;
  village?: string;
  riskLevel?: RiskLevel | '';
  page?: number;
  size?: number;
}): Promise<PagedResponse<DoctorPatientRow>> {
  await delay(160);
  const q = (params.search ?? '').trim().toLowerCase();
  const rows = filterPatients({
    district: params.district,
    phc: params.phc,
    village: params.village,
  })
    .map((p) => buildDoctorPatientRow(p))
    .filter((r) => (!params.riskLevel ? true : r.riskLevel === params.riskLevel))
    .filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.syntheticId.toLowerCase().includes(q) ||
        r.village.toLowerCase().includes(q) ||
        r.phc.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const diff = riskRank(b.riskLevel) - riskRank(a.riskLevel);
      if (diff !== 0) return diff;
      return b.score - a.score;
    });

  const page = Math.max(1, params.page ?? 1);
  const size = Math.max(1, params.size ?? 10);
  const start = (page - 1) * size;
  return {
    items: rows.slice(start, start + size),
    page,
    size,
    totalElements: rows.length,
    totalPages: Math.max(1, Math.ceil(rows.length / size)),
  };
}

export async function getMockHandover(patientId: string): Promise<PatientHandoverResponse> {
  await delay();
  const patient = patients.find((p) => p.id === patientId || p.syntheticId === patientId);
  if (!patient) {
    throw { error: 'NOT_FOUND', message: 'Patient record not found.' };
  }

  const evalResult = evaluatePatientRisk(patient.id, currentRules);
  const consentGranted = hasGeneticConsent(patient.id);
  const cutoff = new Date('2026-12-28T00:00:00Z');
  cutoff.setUTCDate(cutoff.getUTCDate() - 90);

  const timeline90Days = events
    .filter((e) => e.patientId === patient.id && new Date(e.eventDate) >= cutoff)
    .sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());

  const missedEvents = timeline90Days.filter((e) => e.type === 'missed_dose');
  const forgot = missedEvents.filter((e) => e.missedDoseReason === 'forgot').length;
  const stockout = missedEvents.filter((e) => e.missedDoseReason === 'stockout').length;

  const pendingTasks = tasks
    .filter((t) => t.patientId === patient.id && t.status !== 'DONE')
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  const referralHistory = referrals
    .filter((r) => r.patientId === patient.id)
    .map((r) => ({ ...r, phcPhone: getPhcPhone(patient.phc) }))
    .sort((a, b) => new Date(b.referredAt).getTime() - new Date(a.referredAt).getTime());

  const hh = households.find((h) => h.id === patient.householdId) ?? {
    id: patient.householdId,
    village: patient.village,
    phc: patient.phc,
    district: patient.district,
    members: [patient.name],
    unscreenedMembers: [],
  };

  return {
    patient: {
      id: patient.id,
      syntheticId: patient.syntheticId,
      name: patient.name,
      age: patient.age,
      sex: patient.sex,
      village: patient.village,
      phc: patient.phc,
      district: patient.district,
      genotype: consentGranted ? patient.genotype : null,
      geneticConsentGranted: consentGranted,
      onHydroxyurea: patient.onHydroxyurea,
      isPregnant: patient.isPregnant,
      trimester: patient.trimester ?? null,
      lastVisitDate: patient.lastVisitDate,
      abhaId: patient.abhaId ?? null,
      provisionalId: patient.provisionalId ?? null,
    },
    risk: {
      id: `rs-${patient.id}-v${currentRules.version}`,
      patientId: patient.id,
      score: evalResult.score,
      level: evalResult.level,
      firedRules: evalResult.firedRules,
      rulesVersion: currentRules.version,
      mlSecondOpinion: null,
      computedAt: new Date().toISOString(),
    },
    redFlagMessage: evalResult.redFlagTriggered ? 'Refer Immediately' : null,
    timeline90Days,
    missedDoses: {
      total: missedEvents.length,
      forgot,
      stockout,
      events: missedEvents,
    },
    pendingTasks,
    referralHistory,
    household: {
      id: hh.id,
      totalMembers: hh.members.length + hh.unscreenedMembers.length,
      screenedCount: hh.members.length,
      unscreenedCount: hh.unscreenedMembers.length,
      members: hh.members,
      unscreenedMembers: hh.unscreenedMembers,
    },
    generatedAt: new Date().toISOString(),
    rulesVersion: currentRules.version,
  };
}

export async function getMockRules(): Promise<RulesResponse> {
  await delay(180);
  return {
    rules: JSON.parse(JSON.stringify(currentRules)),
    history: JSON.parse(JSON.stringify(auditHistory)),
  };
}

export async function updateMockRules(
  payload: UpdateRulesRequest,
  actorName: string
): Promise<RulesResponse> {
  await delay(280);
  const nextVersion = currentRules.version + 1;
  const now = new Date().toISOString();

  currentRules = {
    ...currentRules,
    id: `rules-v${nextVersion}`,
    version: nextVersion,
    weights: payload.weights.map((w) => ({ ...w })),
    redFlags: payload.redFlags.map((rf) => ({ ...rf, message: 'Refer Immediately' })),
    thresholds: payload.thresholds ? { ...payload.thresholds } : currentRules.thresholds,
    updatedBy: actorName,
    updatedAt: now,
  };

  auditHistory = [
    {
      id: `aud-${Date.now()}`,
      userId: actorName,
      action: 'UPDATE_RULES',
      entity: `rules:v${nextVersion}`,
      summary: payload.changeNote?.trim() || `Updated scoring weights to version ${nextVersion}.`,
      at: now,
    },
    ...auditHistory,
  ];

  return {
    rules: JSON.parse(JSON.stringify(currentRules)),
    history: JSON.parse(JSON.stringify(auditHistory)),
  };
}

export function getMockFilterOptions() {
  const districts = Array.from(new Set(patients.map((p) => p.district))).sort();
  const phcs = phcContacts.map((c) => ({ name: c.phc, district: c.district }));
  const villages = Array.from(
    new Map(
      patients.map((p) => [p.village, { name: p.village, phc: p.phc, district: p.district }])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name));
  return { districts, phcs, villages };
}
