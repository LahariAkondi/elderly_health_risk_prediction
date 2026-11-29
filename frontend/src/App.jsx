import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell.jsx";
import { ToastProvider } from "./components/ui/Toast.jsx";
import { AuthProvider, RequireAuth } from "./auth/AuthContext.jsx";

// Each page is its own chunk, so the first load only fetches what it needs.
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const PatientList = lazy(() => import("./pages/PatientList.jsx"));
const PatientCreate = lazy(() => import("./pages/PatientCreate.jsx"));
const PatientEdit = lazy(() => import("./pages/PatientEdit.jsx"));
const PatientProfile = lazy(() => import("./pages/PatientProfile.jsx"));
const AssessmentNew = lazy(() => import("./pages/AssessmentNew.jsx"));
const AssessmentResult = lazy(() => import("./pages/AssessmentResult.jsx"));
const AssessmentHistory = lazy(() => import("./pages/AssessmentHistory.jsx"));
const Reports = lazy(() => import("./pages/Reports.jsx"));
const SettingsPage = lazy(() => import("./pages/Settings.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));


export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <ToastProvider>
      <AuthProvider>
        <Suspense fallback={null}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="patients" element={<PatientList />} />
            <Route path="patients/new" element={<PatientCreate />} />
            <Route path="patients/:id" element={<PatientProfile />} />
            <Route path="patients/:id/edit" element={<PatientEdit />} />
            <Route path="assessments/new" element={<AssessmentNew />} />
            <Route path="assessments/:id" element={<AssessmentResult />} />
            <Route path="assessments" element={<AssessmentHistory />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </Suspense>
      </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
