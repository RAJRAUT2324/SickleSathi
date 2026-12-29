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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RolePlaceholder({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="rounded-card border border-border bg-white p-6 space-y-2 shadow-card">
      <h1 className="font-heading text-2xl font-bold text-ink">{title}</h1>
      <p className="text-sm text-ink-secondary">{subtitle}</p>
    </div>
  );
}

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
                  <ProtectedRoute allowedRoles={['PHC_NURSE', 'DOCTOR', 'ADMIN']}>
                    <RolePlaceholder
                      title="PHC Nurse Workspace"
                      subtitle="Incoming red-alert triage, live inventory, smart routing, and referral handover builder."
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="doctor"
                element={
                  <ProtectedRoute allowedRoles={['DOCTOR']}>
                    <RolePlaceholder
                      title="Doctor Pre-Consult & Tele-Triage"
                      subtitle="5-second pre-consult card, async tele-triage queue, and carrier compatibility counseling."
                    />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <RolePlaceholder
                      title="District Admin Workspace"
                      subtitle="Outbreak surveillance heatmap, district analytics, HMIS-style CSV exports, incentives, and device control."
                    />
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
