/**
 * Frontend-only persistence for Doctor Visit Summaries, Meet-status, Condition,
 * Printable Prescription/Advice Notes, and Next Follow-up Meetup scheduling.
 * Stored under `sicklesathi_doctor_visits_v3` so no backend changes are required.
 */
export type VisitMeetStatus = 'WAITING' | 'SEEN' | 'ADMITTED' | 'REFERRED_DH';
export type PatientCondition = 'Stable' | 'Needs Monitoring' | 'Recovering' | 'Critical / Urgent';

export interface DoctorVisitEntry {
  id: string;
  patientId: string;
  status: VisitMeetStatus;
  condition: PatientCondition;
  observations: string;
  adviceNote: string;
  nextVisitDate: string;
  nextVisitReason: string;
  remindAsha: boolean;
  doctorName: string;
  savedAt: string;
}

export interface DoctorPatientState {
  patientId: string;
  status: VisitMeetStatus;
  lastSeenBy: string;
  lastSeenAt: string;
  latestEntry?: DoctorVisitEntry;
  history: DoctorVisitEntry[];
}

const STORAGE_KEY = 'sicklesathi_doctor_visits_v3';

export function loadAllDoctorVisits(): Record<string, DoctorPatientState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DoctorPatientState>) : {};
  } catch {
    return {};
  }
}

export function getDoctorPatientState(patientId: string): DoctorPatientState | null {
  if (!patientId) return null;
  const all = loadAllDoctorVisits();
  return all[patientId] || null;
}

export function saveDoctorVisitEntry(entry: DoctorVisitEntry): DoctorPatientState {
  const all = loadAllDoctorVisits();
  const prev = all[entry.patientId];
  const updated: DoctorPatientState = {
    patientId: entry.patientId,
    status: entry.status,
    lastSeenBy: entry.doctorName,
    lastSeenAt: entry.savedAt,
    latestEntry: entry,
    history: [entry, ...(prev?.history || [])],
  };
  all[entry.patientId] = updated;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent('sicklesathi:doctor-visits-updated'));
  return updated;
}

export function updateDoctorMeetStatus(
  patientId: string,
  status: VisitMeetStatus,
  doctorName: string
): DoctorPatientState {
  const all = loadAllDoctorVisits();
  const prev = all[patientId];
  const now = new Date().toISOString();
  const updated: DoctorPatientState = {
    patientId,
    status,
    lastSeenBy: doctorName,
    lastSeenAt: now,
    latestEntry: prev?.latestEntry ? { ...prev.latestEntry, status } : undefined,
    history: prev?.history || [],
  };
  all[patientId] = updated;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent('sicklesathi:doctor-visits-updated'));
  return updated;
}

export function statusBadgeLabel(status?: VisitMeetStatus, hasNextVisit?: boolean): string {
  if (hasNextVisit && status === 'SEEN') return 'Follow-up Scheduled';
  switch (status) {
    case 'SEEN':
      return 'Doctor Seen';
    case 'ADMITTED':
      return 'Admitted / Under Care';
    case 'REFERRED_DH':
      return 'Referred to District Hospital';
    default:
      return 'Waiting to Meet';
  }
}
