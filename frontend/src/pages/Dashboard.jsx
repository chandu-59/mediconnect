import React, { useEffect, useState } from "react";
import { Api } from "../api/api";
import AppointmentForm from "../components/AppointmentForm";
import { useAuth } from "../contexts/AuthContext";
import Layout from "../components/layout";
import "../styles/Dashboard.css";

export default function Dashboard() {
  const { user } = useAuth();
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = async () => {
  try {
    setLoading(true);
    const raw_data = await Api.listAppts();
    let data = [];
    if (user.role === "patient") {
      // Filter appointments for the logged-in patient
      data = raw_data.filter(a => a.patient === user.id);
    } else if (user.role === "doctor") {
      data = raw_data.filter(a => a.doctor === user.id);
    }
    console.log("Fetched appointments:", user.name);
    const sorted = data.sort(
      (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)
    );
    setAppts(sorted);
  } catch (err) {
    console.error(err);
    setError("⚠️ Failed to load appointments. Please try again.");
  } finally {
    setLoading(false);
  }
};

  useEffect(() => {
    refresh();
  }, []);

  const statusClass = (status) => {
    switch (status.toLowerCase()) {
      case "scheduled":
        return "badge scheduled";
      case "completed":
        return "badge completed";
      case "cancelled":
        return "badge cancelled";
      default:
        return "badge";
    }
  };

  return (
    <Layout>
      <div className="appointments-page">
        {/* Left: Form (patients only) */}
        {user?.role === "patient" && (
          <div className="form-container">
            <AppointmentForm onCreated={refresh} />
          </div>
        )}

        {/* Right: Appointments */}
        <div className="appointments-container">
          <div className="card">
            <h3>📅 Upcoming Appointments</h3>

            {loading && <p className="loading-text">Loading appointments...</p>}
            {error && <p className="error-text">{error}</p>}

            {!loading && !error && (
              <div className="appointments-table-wrapper">
                <table className="appointments-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>When</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appts.length > 0 ? (
                      appts.map((a) => (
                        <tr key={a.id}>
                          <td>{a.doctor_name}</td>
                          <td>{new Date(a.scheduled_at).toLocaleString()}</td>
                          <td>
                            <span className={statusClass(a.status)}>
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="3" style={{ textAlign: "center" }}>
                          <span className="empty-state">
                            No appointments found. Book one now! ✨
                          </span>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
