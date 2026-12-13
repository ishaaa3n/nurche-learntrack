import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { UserRole } from "./api/types";
import { useAuth } from "./auth/AuthProvider";
import { AppShell } from "./components/AppShell";
import { PageLoading } from "./components/ui";
import { AdminDashboardPage, TeacherDashboardPage } from "./pages/DashboardPages";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { AdminAssignmentsPage, AdminModulesPage, AdminProgressPage, AdminTeachersPage } from "./pages/AdminPages";
import { TeacherCoursePlayerPage, TeacherTrainingListPage } from "./pages/TeacherTrainingPages";

function ProtectedLayout({ role }: { role: UserRole }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.role !== role) return <Navigate to={`/${user.role.toLowerCase()}/dashboard`} replace />;
  return <AppShell role={role} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/landing" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<ProtectedLayout role="ADMIN" />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="teachers" element={<AdminTeachersPage />} />
        <Route path="modules" element={<AdminModulesPage />} />
        <Route path="assignments" element={<AdminAssignmentsPage />} />
        <Route path="progress" element={<AdminProgressPage />} />
      </Route>
      <Route path="/teacher" element={<ProtectedLayout role="TEACHER" />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboardPage />} />
        <Route path="training" element={<TeacherTrainingListPage />} />
        <Route path="training/:assignmentId/player" element={<TeacherCoursePlayerPage />} />
        <Route path="training/:assignmentId" element={<TeacherCoursePlayerPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
