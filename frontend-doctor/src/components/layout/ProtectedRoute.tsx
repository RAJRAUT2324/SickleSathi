import { Navigate, useLocation } from 'react-router-dom';
import { homeRouteForRole, loginRouteForPortal, useAuth } from '@/lib/auth';
import { portalForPathname, type PortalKind } from '@/lib/api';
import type { UserRole } from '@/types/contract';

export function ProtectedRoute({
  children,
  allowedRoles,
  portal,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  portal?: PortalKind;
}) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const targetPortal = portal ?? portalForPathname(location.pathname);

  if (!isAuthenticated || !user) {
    return <Navigate to={loginRouteForPortal(targetPortal)} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Never bounce an Admin user to Doctor portal or vice versa
    if (targetPortal === 'admin' && user.role !== 'ADMIN') {
      return <Navigate to="/admin/login" state={{ from: location }} replace />;
    }
    if (targetPortal === 'clinical' && user.role === 'ADMIN') {
      return <Navigate to="/login" state={{ from: location }} replace />;
    }
    return <Navigate to={homeRouteForRole(user.role)} replace />;
  }

  return <>{children}</>;
}
