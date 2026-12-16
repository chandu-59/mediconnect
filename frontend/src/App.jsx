import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import LoginPage from "./pages/Login";
import SignUp from "./pages/SignUp";
import Dashboard from "./pages/Dashboard";
import DoctorsPage from "./pages/DoctorsPage";
import Unauthorized from "./pages/Unauthorized";
import PrivateRoute from "./components/PrivateRoute";
import PatientsPage from "./pages/PatientsPage";
import DoctorLoginPage from "./pages/DoctorLogin";
import DoctorSignupPage from "./pages/DoctorSignUp";
import PatientForm from "./components/PatientForm";
import CaseSheetForm from "./pages/Case_sheets/CaseSheetForm";
import PatientTimelinePage from "./pages/PatientTimelinePage";
import Prescriptions from "./pages/Case_sheets/Prescriptions";
import FollowUpsPage from "./pages/Case_sheets/FollowUpsPage";
import ComplaintPage from "./pages/Case_sheets/ComplaintPage";
import DoctorAvailabilityPage from "./pages/DoctorAvailabilityPage";
import MediKitPage from "./pages/MediKitPage";
// ✅ Redirect doctors/patients to the right start page after login
function RoleBasedRedirect() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (user.role?.toLowerCase() === "doctor") {
    return <Navigate to="/dashboard" replace />;
  }

  if (user.role?.toLowerCase() === "patient") {
    return <Navigate to="/dashboard" replace />;
  }

  // fallback if role is unknown
  return <Navigate to="/unauthorized" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/doctor-login" element={<DoctorLoginPage />} />
          <Route path="/doctor-signup" element={<DoctorSignupPage />} />
          {/* 🔀 Redirect based on role after login */}
          <Route path="/home" element={<RoleBasedRedirect />} />

          {/* ✅ Both patients & doctors can access dashboard */}
          <Route
            path="/dashboard"
            element={
              <PrivateRoute roles={["patient", "doctor"]}>
                <Dashboard />
              </PrivateRoute>
            }
          />

          <Route
            path="/my-medi-kit"
            element={
              <PrivateRoute roles={["patient", "doctor"]}>
                <MediKitPage />
              </PrivateRoute>
            }
          />

          {/* ✅ Doctors-only page */}
          <Route
            path="/doctors"
            element={
              <PrivateRoute roles={["doctor"]}>
                <DoctorsPage />
              </PrivateRoute>
            }
          />
                  <Route
          path="/patients"
          element={
            <PrivateRoute roles={["doctor"]}>
              <PatientsPage />
            </PrivateRoute>
          }
        />
          <Route
            path="/patients/new"
            element={
              <PrivateRoute roles={["doctor"]}>
                <PatientForm />
              </PrivateRoute>
            }
          />
          
          <Route
            path="/patients/case-sheets/new"
            element={
              <PrivateRoute roles={["doctor"]}>
                <CaseSheetForm />
              </PrivateRoute>
            }
          />

          <Route
            path="/patients/timeline"
            element={
              <PrivateRoute roles={["doctor"]}>
                <PatientTimelinePage />
              </PrivateRoute>
            }
          />

          <Route
            path="/patients/case-sheets/prescriptions"
            element={
              <PrivateRoute roles={["doctor"]}>
                <Prescriptions />
              </PrivateRoute>
            }
          />

          <Route
            path="/patients/case-sheets/follow-ups"
            element={
              <PrivateRoute roles={["doctor"]}>
                <FollowUpsPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/patients/:patientId/complaint"
            element={
              <PrivateRoute roles={["doctor"]}>
                <ComplaintPage />
              </PrivateRoute>
            }
          />

          <Route
            path="/doctor/availability"
            element={
              <PrivateRoute roles={["doctor"]}>
                <DoctorAvailabilityPage />
              </PrivateRoute>
            }
          />


          <Route path="/unauthorized" element={<Unauthorized />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
