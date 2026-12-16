import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import NotificationCenter from "./NotificationCenter";
import "../styles/Layout.css";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const [patientMenuOpen, setPatientMenuOpen] = useState(false);

  return (
    <div className="dashboard-grid">
      <div className="header-bar">
        <h2 className="welcome-text">Welcome, {user?.name || "User"}</h2>

        <nav className="nav-links">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/my-medi-kit">Medi-Kit</Link>

          {user?.role === "doctor" && (
            <>
              <Link to="/doctor/availability">Availability</Link>

              <div className={`dropdown ${patientMenuOpen ? "open" : ""}`}>
                <button
                  type="button"
                  className="dropdown-trigger"
                  aria-expanded={patientMenuOpen}
                  onClick={() => setPatientMenuOpen((open) => !open)}
                >
                  Patients <span className="caret">v</span>
                </button>

                <div className="dropdown-menu" onClick={() => setPatientMenuOpen(false)}>
                  <Link to="/patients">Patient List</Link>
                  <Link to="/patients/new">New Patient</Link>
                  <div className="dropdown-divider"></div>
                  <div className="dropdown-section-title">Patient Workspace</div>
                  <Link to="/patients/case-sheets/new">New Case Sheet</Link>
                  <Link to="/patients/case-sheets/follow-ups">Follow-ups</Link>
                  <Link to="/patients/case-sheets/prescriptions">Prescription History</Link>
                  <Link to="/patients/timeline">Timeline View</Link>
                </div>
              </div>
            </>
          )}
        </nav>

        <NotificationCenter />

        <button className="logout-btn" onClick={logout}>
          Logout
        </button>
      </div>

      <div className="page-content">{children}</div>
    </div>
  );
}
