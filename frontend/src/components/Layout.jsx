import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import NotificationCenter from "./NotificationCenter";
import "../styles/Layout.css";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [patientMenuOpen, setPatientMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Collapse the mobile menu whenever the route changes
  useEffect(() => {
    setMenuOpen(false);
    setPatientMenuOpen(false);
  }, [pathname]);

  return (
    <div className="dashboard-grid">
      <div className="header-bar" role="banner">
        <Link to="/dashboard" className="brand">
          <span className="brand-logo" aria-hidden="true" />
          <span className="welcome-text">Welcome, {user?.name || "User"}</span>
        </Link>

        <div className="header-actions">
          <NotificationCenter />

          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="menu-toggle-bar" />
            <span className="menu-toggle-bar" />
            <span className="menu-toggle-bar" />
          </button>
        </div>

        <div id="primary-menu" className={`header-menu ${menuOpen ? "open" : ""}`}>
          <nav className="nav-links" aria-label="Main">
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/my-medi-kit">Medi-Kit</NavLink>

            {user?.role === "doctor" && (
              <>
                <NavLink to="/doctor/availability">Availability</NavLink>

                <div className={`nav-dropdown ${patientMenuOpen ? "open" : ""}`}>
                  <button
                    type="button"
                    className="nav-dropdown-trigger"
                    aria-expanded={patientMenuOpen}
                    onClick={() => setPatientMenuOpen((open) => !open)}
                  >
                    Patients <span className="nav-caret" aria-hidden="true" />
                  </button>

                  <div className="nav-dropdown-menu" onClick={() => setPatientMenuOpen(false)}>
                    <Link to="/patients">Patient List</Link>
                    <Link to="/patients/new">New Patient</Link>
                    <div className="nav-dropdown-divider"></div>
                    <div className="nav-dropdown-title">Patient Workspace</div>
                    <Link to="/patients/case-sheets/new">New Case Sheet</Link>
                    <Link to="/patients/case-sheets/follow-ups">Follow-ups</Link>
                    <Link to="/patients/case-sheets/prescriptions">Prescription History</Link>
                    <Link to="/patients/timeline">Timeline View</Link>
                  </div>
                </div>
              </>
            )}
          </nav>

          <button type="button" className="logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <main className="page-content">{children}</main>
    </div>
  );
}
