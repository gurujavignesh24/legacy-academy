import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import StudentsPage from './pages/admin/StudentsPage';
import AdmissionsPage from './pages/admin/AdmissionsPage';
import AttendancePage from './pages/admin/AttendancePage';
import FeesPage from './pages/admin/FeesPage';
import BatchesTimetablePage from './pages/admin/BatchesTimetablePage';
import ParentsPage from './pages/admin/ParentsPage';
import AnnouncementsPage from './pages/admin/AnnouncementsPage';
import BeltExamsPage from './pages/admin/BeltExamsPage';
import TournamentsPage from './pages/admin/TournamentsPage';
import ReportsPage from './pages/admin/ReportsPage';
import ParentLayout from './layouts/ParentLayout';
import ParentDashboardPage from './pages/parent/ParentDashboardPage';
import ParentTimetablePage from './pages/parent/ParentTimetablePage';
import ParentFeesPage from './pages/parent/ParentFeesPage';
import ParentAnnouncementsPage from './pages/parent/ParentAnnouncementsPage';
import ParentTournamentsPage from './pages/parent/ParentTournamentsPage';

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.role === 'ADMIN' ? '/admin/dashboard' : '/parent/dashboard'}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Admin Protected Routes */}
          <Route element={<ProtectedRoute allowedRole="ADMIN" />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="students" element={<StudentsPage />} />
              <Route path="admissions" element={<AdmissionsPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="fees" element={<FeesPage />} />
              <Route path="batches" element={<BatchesTimetablePage />} />
              <Route path="parents" element={<ParentsPage />} />
              <Route path="tournaments" element={<TournamentsPage />} />
              <Route path="belt-exams" element={<BeltExamsPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="reports" element={<ReportsPage />} />
            </Route>
          </Route>

          {/* Parent Protected Routes */}
          <Route element={<ProtectedRoute allowedRole="PARENT" />}>
            <Route path="/parent" element={<ParentLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ParentDashboardPage />} />
              <Route path="timetable" element={<ParentTimetablePage />} />
              <Route path="fees" element={<ParentFeesPage />} />
              <Route path="tournaments" element={<ParentTournamentsPage />} />
              <Route path="announcements" element={<ParentAnnouncementsPage />} />
            </Route>
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}