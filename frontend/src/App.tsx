import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminModuleView from './pages/admin/AdminModuleView';
import StudentsPage from './pages/admin/StudentsPage';
import AdmissionsPage from './pages/admin/AdmissionsPage';
import AttendancePage from './pages/admin/AttendancePage';
import FeesPage from './pages/admin/FeesPage';
import BatchesTimetablePage from './pages/admin/BatchesTimetablePage';
import ParentLayout from './layouts/ParentLayout';
import ParentDashboardPage from './pages/parent/ParentDashboardPage';
import ParentModuleView from './pages/parent/ParentModuleView';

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
              <Route
                path="parents"
                element={
                  <AdminModuleView
                    title="Parent Accounts"
                    description="Manage combined parent accounts, link multiple children to one family account, and control account activation."
                  />
                }
              />
              <Route
                path="tournaments"
                element={
                  <AdminModuleView
                    title="Tournaments & Competitions"
                    description="Create tournament events, register students for Kata & Kumite categories, track parent permissions, and record medal results."
                  />
                }
              />
              <Route
                path="belt-exams"
                element={
                  <AdminModuleView
                    title="Belt Examinations"
                    description="Schedule belt grading events, check student eligibility, record practical and written results, and promote belt ranks."
                  />
                }
              />
              <Route
                path="announcements"
                element={
                  <AdminModuleView
                    title="Announcements & Notifications"
                    description="Publish academy-wide or batch-specific notices directly to parent dashboards."
                  />
                }
              />
              <Route
                path="reports"
                element={
                  <AdminModuleView
                    title="Reports & Analytics"
                    description="Generate and export attendance, fee collection, pending fee, tournament, and belt exam reports to CSV or PDF."
                  />
                }
              />
            </Route>
          </Route>

          {/* Parent Protected Routes */}
          <Route element={<ProtectedRoute allowedRole="PARENT" />}>
            <Route path="/parent" element={<ParentLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<ParentDashboardPage />} />
              <Route
                path="timetable"
                element={
                  <ParentModuleView
                    title="Weekly Class Timetable & Holidays"
                    description="Full batch timings, daily karate training focus, upcoming holidays, and special class notices."
                  />
                }
              />
              <Route
                path="fees"
                element={
                  <ParentModuleView
                    title="Fee Details & Payment History"
                    description="View monthly fees, admission fee records, pending dues, and confirmed payment receipts for your linked children."
                  />
                }
              />
              <Route
                path="tournaments"
                element={
                  <ParentModuleView
                    title="Tournaments & Permissions"
                    description="View upcoming competitions, submit participation permissions, and review past Kata and Kumite medal results."
                  />
                }
              />
              <Route
                path="announcements"
                element={
                  <ParentModuleView
                    title="Academy Announcements"
                    description="Complete history of instructor notices, belt exam reminders, and holiday updates."
                  />
                }
              />
            </Route>
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}