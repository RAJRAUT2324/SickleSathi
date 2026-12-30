import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { getStoredAuth } from './lib/api';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { PriorityListPage } from './pages/PriorityListPage';
import { PatientsPage } from './pages/PatientsPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { AddEventPage } from './pages/AddEventPage';
import { TasksPage } from './pages/TasksPage';
import { ReferralsPage } from './pages/ReferralsPage';
import { HouseholdsPage } from './pages/HouseholdsPage';
import { CounselingPage } from './pages/CounselingPage';
import { MorePage } from './pages/MorePage';
import { CommunityPage } from './pages/CommunityPage';
import { IncentivesPage } from './pages/IncentivesPage';
import { QueueInspectorPage } from './pages/QueueInspectorPage';
import { LimitsPage } from './pages/LimitsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';

function RequireAuth({ children }: { children: JSX.Element }) {
  const auth = getStoredAuth();
  if (!auth?.token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<PriorityListPage />} />
          <Route path="patients" element={<PatientsPage />} />
          <Route path="patients/:id" element={<PatientDetailPage />} />
          <Route path="events/new" element={<AddEventPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="referrals" element={<ReferralsPage />} />
          <Route path="households" element={<HouseholdsPage />} />
          <Route path="counseling" element={<CounselingPage />} />
          <Route path="community" element={<CommunityPage />} />
          <Route path="incentives" element={<IncentivesPage />} />
          <Route path="queue" element={<QueueInspectorPage />} />
          <Route path="limits" element={<LimitsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="more" element={<MorePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
