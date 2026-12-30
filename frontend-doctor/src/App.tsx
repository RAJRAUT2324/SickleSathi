import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, homeRouteForRole, loginRouteForPortal, useAuth } from '@/lib/auth';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { RulesPage } from '@/pages/RulesPage';
import { ReferralsPage } from '@/pages/ReferralsPage';
import { HandoverPage } from '@/pages/HandoverPage';
import { AlertLogPage } from '@/pages/AlertLogPage';
import { PhcWorkspacePage } from '@/pages/PhcWorkspacePage';
import { DoctorWorkspacePage } from '@/pages/DoctorWorkspacePage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminRegionsPage } from '@/pages/admin/AdminRegionsPage';
import { AdminPatientsPage } from '@/pages/admin/AdminPatientsPage';
import { AdminPatientDetailPage } from '@/pages/admin/AdminPatientDetailPage';
import { AdminAshaAccessPage } from '@/pages/admin/AdminAshaAccessPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function DefaultRedirect() {
  const { portal, user } = useAuth();
  return <Navigate to={user ? homeRouteForRole(user.role) : loginRouteForPortal(portal)} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Strictly separated login pages for Clinical (Doctor/PHC) vs District Admin */}
            <Route path="/login" element={<LoginPage mode="clinical" />} />
            <Route path="/admin/login" element={<LoginPage mode="admin" />} />

            {/* Dedicated District Admin portal (isolated session & routes under /admin/*) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute portal="admin" allowedRoles={['ADMIN']}>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="regions" element={<AdminRegionsPage />} />
              <Route path="patients" element={<AdminPatientsPage />} />
              <Route path="patients/:id" element={<AdminPatientDetailPage />} />
              <Route path="asha" element={<AdminAshaAccessPage />} />
              <Route path="alert-log" element={<AlertLogPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>

            {/* Dedicated Doctor & PHC Nurse portal */}
            <Route
              path="/"
              element={
                <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR']}>
                    <OverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="phc"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['PHC_NURSE']}>
                    <PhcWorkspacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="doctor"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR']}>
                    <DoctorWorkspacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="analytics"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="rules"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR']}>
                    <RulesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="referrals"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                    <ReferralsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="handover"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                    <HandoverPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="alert-log"
                element={
                  <ProtectedRoute portal="clinical" allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                    <AlertLogPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<DefaultRedirect />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
