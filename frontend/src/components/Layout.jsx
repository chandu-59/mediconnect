// src/components/Layout.jsx
import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import "../styles/Dashboard.css"; // optional for styling

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="dashboard-grid">
      {/* Navbar */}
      <div className="header-bar">
        <h2 className="welcome-text">
          Welcome, {user?.name || "User"}
        </h2>

        <nav className="nav-links" >
          <Link to="/dashboard" style={{color: "black"}}>Dashboard</Link>
          
        </nav>

        {user?.role === "doctor" && <nav className="nav-links">
          <Link to="/patients" style={{color: "black"}}>Patients</Link>
        </nav>}

        <button className="logout-btn" onClick={logout}>
          Logout
        </button>
      </div>

      {/* Page content */}
      <div className="page-content">{children}</div>
    </div>
  );
}
