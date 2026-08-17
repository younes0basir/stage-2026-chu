/**
 * App.jsx — PICU Router
 * Plateforme Intelligente de Coordination des Urgences – CHU Hassan II, Fès
 *
 * Route strategy
 * ──────────────
 * All protected routes sit under /dashboard, wrapped in DashboardLayout (sidebar).
 * Role-specific sub-pages delegate to <RoleDashboard initialTab={N} /> so every
 * role's data fetching and socket subscriptions are centralised in one place.
 *
 * Route → Component mapping
 * ──────────────────────────
 * /                            → redirect to /dashboard
 * /login                       → LoginPage (public)
 * /register                    → RegisterPage (public)
 * /suivi                       → PatientTrackingPage (public — patient self-service)
 *
 * /dashboard                   → DashboardPage  (tab 0, all roles)
 *
 * Receptionist
 *   /dashboard/patients        → PatientsList
 *   /dashboard/patients/new    → NewPatientPage
 *   /dashboard/queue           → RoleDashboard tab 2 (file d'attente accueil)
 *
 * Nurse
 *   /dashboard/nurse/queue     → RoleDashboard tab 1 (file d'attente infirmier)
 *   /dashboard/nurse/triage    → RoleDashboard tab 2 (triage)
 *
 * Doctor
 *   /dashboard/doctor/patients   → DoctorPatientsPage (RoleDashboard tab 1)
 *   /dashboard/consultations     → DoctorConsultationsPage (RoleDashboard tab 2)
 *   /dashboard/prescriptions     → redirect → /dashboard/consultations
 *
 * Chief
 *   /dashboard/stats           → RoleDashboard tab 1
 *   /dashboard/staff           → RoleDashboard tab 2
 *   /dashboard/resources       → RoleDashboard tab 3
 *
 * Admin
 *   /dashboard/admin           → AdminDashboard
 *   /dashboard/admin/users     → UsersPage
 *   /dashboard/admin/system    → SystemConfigPage
 *
 * Catch-all → /login
 */

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AppProvider } from "./contexts/AppContext";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";

// ── Pages ─────────────────────────────────────────────────────────────────
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import PatientTrackingPage from "./pages/PatientTrackingPage";

// Reception
import PatientsList from "./pages/reception/PatientsList";
import NewPatientPage from "./pages/reception/NewPatientPage";
import ReceptionistDashboard from "./pages/reception/ReceptionistDashboard";

// Nurse
import NursePage from "./pages/nurse/NursePage";

// Chief
import ChiefPage from "./pages/chief/ChiefPage";

// Doctor
import DoctorDashboard from "./pages/doctor/DoctorDashboard";
import DoctorConsultationsPage from "./pages/doctor/DoctorConsultationsPage";
import DoctorPatientsPage from "./pages/doctor/DoctorPatientsPage";

import RoleDashboard from "./components/RoleDashboard";

// Admin
import AdminDashboard from "./pages/admin/AdminDashboard";
import UsersPage from "./pages/admin/UsersPage";
import SystemConfigPage from "./pages/admin/SystemConfigPage";

// Shared queue page
import QueuePage from "./pages/QPage";

// ─────────────────────────────────────────────────────────────────────────

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <Routes>
            {/* ── Public ─────────────────────────────────────────────── */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/suivi" element={<PatientTrackingPage />} />

            {/* ── Protected — all inside DashboardLayout sidebar ──────── */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              {/* Default: role-specific overview (tab 0) */}
              <Route index element={<DashboardPage />} />

              {/* ── Receptionist ──────────────────────────────────────── */}
              <Route path="patients" element={<PatientsList />} />
              <Route path="patients/new" element={<NewPatientPage />} />
              {/* Queue tab for receptionist (tab 2) */}
              <Route path="queue" element={<QueuePage />} />

              {/* ── Nurse ─────────────────────────────────────────────── */}
              {/* Tab 1 = file d'attente, Tab 2 = triage */}
              <Route
                path="nurse/queue"
                element={<NursePage initialTab={1} />}
              />
              <Route
                path="nurse/triage"
                element={<NursePage initialTab={2} />}
              />
              {/* Legacy paths — redirect to the main dashboard */}
              <Route
                path="triage"
                element={<Navigate to="/dashboard" replace />}
              />

              {/* ── Doctor ────────────────────────────────────────────── */}
              <Route
                path="doctor/patients"
                element={<DoctorPatientsPage />}
              />
              <Route
                path="consultations"
                element={<DoctorConsultationsPage />}
              />
              {/* Legacy path — ordonnances live inside consultations */}
              <Route
                path="prescriptions"
                element={<Navigate to="/dashboard/consultations" replace />}
              />

              {/* ── Chief ─────────────────────────────────────────────── */}
              <Route path="stats" element={<ChiefPage initialTab={1} />} />
              <Route path="staff" element={<ChiefPage initialTab={2} />} />
              <Route path="resources" element={<ChiefPage initialTab={3} />} />

              {/* ── Admin ─────────────────────────────────────────────── */}
              <Route path="admin" element={<AdminDashboard />} />
              <Route path="admin/users" element={<UsersPage />} />
              <Route path="admin/system" element={<SystemConfigPage />} />

              {/* ── Unknown sub-paths → back to dashboard ─────────────── */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>

            {/* ── Root → dashboard ───────────────────────────────────── */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* ── Catch-all ──────────────────────────────────────────── */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
