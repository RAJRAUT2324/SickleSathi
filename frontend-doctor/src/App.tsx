import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, homeRouteForRole, useAuth } from '@/lib/auth';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { RulesPage } from '@/pages/RulesPage';
import { ReferralsPage } from '@/pages/ReferralsPage';
import { HandoverPage } from '@/pages/HandoverPage';
import { PhcWorkspacePage } from '@/pages/PhcWorkspacePage';
import { DoctorWorkspacePage } from '@/pages/DoctorWorkspacePage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminRegionsPage } from '@/pages/admin/AdminRegionsPage';
import { AdminPatientsPage } from '@/pages/admin/AdminPatientsPage';
import { AdminPredictionsPage } from '@/pages/admin/AdminPredictionsPage';
import { AdminActionsPage } from '@/pages/admin/AdminActionsPage';
import { AdminSuppliesPage } from '@/pages/admin/AdminSuppliesPage';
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
  const { user } = useAuth();
  return <Navigate to={user ? homeRouteForRole(user.role) : '/login'} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR']}>
                    <OverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="phc"
                element={
                  <ProtectedRoute allowedRoles={['PHC_NURSE']}>
                    <PhcWorkspacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="doctor"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR']}>
                    <DoctorWorkspacePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminOverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/regions"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminRegionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/patients"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminPatientsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/predictions"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminPredictionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/actions"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminActionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/supplies"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminSuppliesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/asha"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminAshaAccessPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/*"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <Navigate to="/admin" replace />
                  </ProtectedRoute>
                }
              />
              <Route
                path="analytics"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR', 'ADMIN']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="rules"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR']}>
                    <RulesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="referrals"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                    <ReferralsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="handover"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR', 'PHC_NURSE']}>
                    <HandoverPage />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<DefaultRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
