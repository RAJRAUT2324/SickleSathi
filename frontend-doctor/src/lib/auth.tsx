import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, getAuthToken, portalForPathname, setAuthToken, type PortalKind } from './api';
import type { LoginRequest, User, UserRole } from '@/types/contract';

const USER_STORAGE_KEYS: Record<PortalKind, string> = {
  clinical: 'sicklesathi_doctor_user',
  admin: 'sicklesathi_admin_user',
};

const PORTAL_ALLOWED_ROLES: Record<PortalKind, UserRole[]> = {
  clinical: ['PHC_NURSE', 'DOCTOR'],
  admin: ['ADMIN'],
};

export function homeRouteForRole(role: UserRole): string {
  if (role === 'PHC_NURSE') return '/phc';
  if (role === 'ADMIN') return '/admin';
  return '/';
}

export function loginRouteForPortal(portal: PortalKind): string {
  return portal === 'admin' ? '/admin/login' : '/login';
}

interface PortalSession {
  user: User | null;
  token: string | null;
}

interface AuthContextValue {
  portal: PortalKind;
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (payload: LoginRequest, targetPortal?: PortalKind) => Promise<User>;
  logout: (targetPortal?: PortalKind) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStoredUser(portal: PortalKind): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEYS[portal]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    if (!PORTAL_ALLOWED_ROLES[portal].includes(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readPortalSession(portal: PortalKind): PortalSession {
  return {
    user: loadStoredUser(portal),
    token: getAuthToken(portal),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const portal = portalForPathname(location.pathname);

  const [sessions, setSessions] = useState<Record<PortalKind, PortalSession>>(() => ({
    clinical: readPortalSession('clinical'),
    admin: readPortalSession('admin'),
  }));

  // Keep independent portal sessions synced across tabs without colliding
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === USER_STORAGE_KEYS.clinical || e.key === 'sicklesathi_doctor_token') {
        setSessions((prev) => ({ ...prev, clinical: readPortalSession('clinical') }));
      } else if (e.key === USER_STORAGE_KEYS.admin || e.key === 'sicklesathi_admin_token') {
        setSessions((prev) => ({ ...prev, admin: readPortalSession('admin') }));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    async (payload: LoginRequest, targetPortal?: PortalKind): Promise<User> => {
      const effectivePortal = targetPortal ?? portal;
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

      if (!PORTAL_ALLOWED_ROLES[effectivePortal].includes(resolvedUser.role)) {
        throw {
          error: effectivePortal === 'admin' ? 'WRONG_PORTAL_CLINICAL' : 'WRONG_PORTAL_ADMIN',
          message:
            effectivePortal === 'admin'
              ? 'This login is for District Admin only. Please use the Doctor / PHC portal for clinical staff.'
              : 'This login is for Doctor / PHC Nurse only. Please use the District Admin portal for admin accounts.',
        };
      }

      setAuthToken(res.token, effectivePortal);
      localStorage.setItem(USER_STORAGE_KEYS[effectivePortal], JSON.stringify(resolvedUser));
      setSessions((prev) => ({
        ...prev,
        [effectivePortal]: { user: resolvedUser, token: res.token },
      }));
      return resolvedUser;
    },
    [portal]
  );

  const logout = useCallback(
    (targetPortal?: PortalKind) => {
      const effectivePortal = targetPortal ?? portal;
      setAuthToken(null, effectivePortal);
      localStorage.removeItem(USER_STORAGE_KEYS[effectivePortal]);
      setSessions((prev) => ({
        ...prev,
        [effectivePortal]: { user: null, token: null },
      }));
    },
    [portal]
  );

  const activeSession = sessions[portal];

  const value = useMemo(
    () => ({
      portal,
      user: activeSession.user,
      token: activeSession.token,
      isAuthenticated: Boolean(
        activeSession.user &&
          activeSession.token &&
          PORTAL_ALLOWED_ROLES[portal].includes(activeSession.user.role)
      ),
      login,
      logout,
    }),
    [portal, activeSession, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
