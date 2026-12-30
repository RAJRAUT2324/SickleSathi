export interface DemoUserRecord {
  fullName: string;
  username: string;
  password: string;
  role: 'ASHA' | 'PHC_NURSE' | 'DOCTOR' | 'ADMIN';
  village?: string;
  facility?: string;
  district?: string;
  createdAt: string;
}

const DEMO_USERS_KEY = 'sicklesathi_demo_users_v3';

export function listDemoUsers(): DemoUserRecord[] {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as DemoUserRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveDemoUser(user: DemoUserRecord): void {
  const existing = listDemoUsers().filter((u) => u.username.toLowerCase() !== user.username.toLowerCase());
  localStorage.setItem(DEMO_USERS_KEY, JSON.stringify([user, ...existing]));
}

export function findDemoUser(username: string): DemoUserRecord | undefined {
  const clean = username.trim().toLowerCase();
  return listDemoUsers().find((u) => u.username.toLowerCase() === clean);
}
