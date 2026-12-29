import React, { createContext, useContext, useMemo, useState } from 'react';
import { api, getAuthToken, setAuthToken } from './api';
import type { LoginRequest, User, UserRole } from '@/types/contract';

const USER_STORAGE_KEY = 'sicklesathi_doctor_user';
const ALLOWED_PORTAL_ROLES: UserRole[] = ['PHC_NURSE', 'DOCTOR', 'ADMIN'];

export function homeRouteForRole(role: UserRole): string {
  if (role === 'PHC_NURSE') return '/phc';
  if (role === 'ADMIN') return '/admin';
  return '/';
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    if (!ALLOWED_PORTAL_ROLES.includes(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => loadStoredUser());
  const [token, setToken] = useState<string | null>(() => getAuthToken());

  const login = async (payload: LoginRequest): Promise<User> => {
    const res = (await api.login(payload)) as unknown as {
      token: string;
      user?: User;
      userId?: string;
      username?: string;
      name?: string;
      role?: User['role'];
      village?: string;
      phc?: string;
      district?: string;
      language?: User['language'];
    };
    const resolvedUser: User = res.user ?? {
      id: res.userId ?? '',
      username: res.username ?? payload.username,
      name: res.name ?? payload.username,
      role: res.role ?? 'ASHA',
      village: res.village,
      phc: res.phc,
      district: res.district ?? '',
      language: res.language ?? 'en',
    };
    if (!ALLOWED_PORTAL_ROLES.includes(resolvedUser.role)) {
      throw { error: 'FORBIDDEN_ROLE', message: 'Clinical portal requires PHC_NURSE, DOCTOR, or ADMIN role' };
    }
    setAuthToken(res.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(resolvedUser));
    setToken(res.token);
    setUser(resolvedUser);
    return resolvedUser;
  };

  const logout = () => {
    setAuthToken(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token && ALLOWED_PORTAL_ROLES.includes(user.role)),
      login,
      logout,
    }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
