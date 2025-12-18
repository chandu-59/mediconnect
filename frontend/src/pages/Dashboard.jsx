import React, { useEffect, useState } from "react";
import { Api } from "../api/api";
import AppointmentForm from "../components/AppointmentForm";
import { useAuth } from "../contexts/AuthContext";
import Layout from "../components/Layout"; // normalized to capitalized component file
import "../styles/Dashboard.css";

export default function Dashboard() {
  const { user } = useAuth();
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState({});
  const [rowError, setRowError] = useState({});
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    scheduled: 0,
    completed: 0,
    cancelled: 0,
  });

  // Search and Pagination state
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // ========== WhatsApp Icon Component ==========
  const WhatsappIcon = ({ size = 24, title = "WhatsApp", variant = "filled" }) => {
    const commonProps = {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      role: "img",
      "aria-label": title,
      xmlns: "http://www.w3.org/2000/svg",
    };

    if (variant === "outline") {
      return (
        <svg {...commonProps} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <title>{title}</title>
          <path d="M21 11.5A8.5 8.5 0 1 1 8.5 3 8.51 8.51 0 0 1 21 11.5z" />
          <path d="M6.2 19.8l-1.2 3 3-1.1" />
          <path d="M16.1 14.9c-.4-.2-1.2-.6-1.6-.7-.4-.1-.7 0-1 .3l-.6.6a7.2 7.2 0 0 1-2.1-2.1l.6-.6c.3-.3.4-.6.3-1-.1-.4-.4-1.2-.7-1.6-.3-.4-.7-.5-1-.4-.3 0-.7 0-1 .1-.3.1-1.1.4-1.6.7-.6.4-1.1 1.1-1.4 1.8-.3.7-.5 1.6-.2 2.7.3 1.1 1 2.6 2.6 3.9 1.6 1.3 3.1 1.8 4 1.9 1 .1 1.9 0 2.6-.3.7-.3 1.4-.8 1.8-1.4.4-.6.6-1.1.5-1.5-.1-.4-.3-.7-.5-.9z" />
        </svg>
      );
    }

    return (
      <svg {...commonProps}>
        <title>{title}</title>
        <circle cx="12" cy="12" r="11" fill="var(--wa-green, #25D366)" />
        <path
          d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.472-.148-.672.149-.2.297-.773.967-.947 1.165-.174.199-.347.223-.644.075-.297-.149-1.255-.462-2.39-1.475-.884-.788-1.48-1.761-1.653-2.059-.174-.297-.018-.458.13-.606.134-.134.297-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.372-.025-.521-.075-.149-.672-1.612-.92-2.207-.242-.579-.487-.5-.672-.51l-.572-.01c-.199 0-.52.074-.793.372-.273.297-1.04 1.015-1.04 2.479 0 1.464 1.065 2.884 1.213 3.082.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.695.628.712.227 1.36.195 1.872.118.571-.086 1.758-.718 2.006-1.412.248-.694.248-1.287.174-1.412-.074-.124-.272-.198-.57-.347z"
          fill="#fff"
        />
      </svg>
    );
  };

  // ========== Data Fetching ==========
  const refresh = async () => {
    try {
      setLoading(true);
      setError(null);
      const raw_data = await Api.listAppts();
      console.log("Fetched appointments:", raw_data);

      let data = [];
      if (user?.role === "patient") {
        data = raw_data.filter((a) => a.patient === user.id);
      } else if (user?.role === "doctor") {
        data = raw_data;
      }

      const sorted = data.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));

      setAppts(sorted);
      calculateStats(sorted);
    } catch (err) {
      console.error("Error fetching appointments:", err);
      setError("Failed to load appointments. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Calculate statistics
  const calculateStats = (appointments) => {
    const s = {
      total: appointments.length,
      today: appointments.filter((a) => new Date(a.scheduled_at).toDateString() === new Date().toDateString()).length,
      scheduled: appointments.filter((a) => a.status?.toLowerCase() === "scheduled").length,
      completed: appointments.filter((a) => a.status?.toLowerCase() === "done").length,
      cancelled: appointments.filter((a) => a.status?.toLowerCase() === "cancelled").length,
    };
    setStats(s);
  };

  // ========== Search and Filter Logic ==========
  const getFilteredAppointments = () => {
    if (!searchTerm.trim()) return appts;

    const term = searchTerm.toLowerCase().trim();
    return appts.filter((appt) => {
      const patientName = appt.patient_name?.toLowerCase() || "";
      const patientPhone = appt.patient_phone?.toLowerCase() || "";
      const patientContact = appt.contact?.toLowerCase() || "";

      return patientName.includes(term) || patientPhone.includes(term) || patientContact.includes(term);
    });
  };

  // ========== Pagination Logic ==========
  const getPaginatedAppointments = () => {
    const filtered = getFilteredAppointments();
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filtered.slice(startIndex, endIndex);
  };

  const getTotalPages = () => {
    const filtered = getFilteredAppointments();
    return Math.ceil(filtered.length / itemsPerPage);
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // ADD this new function after handleSearchChange
const handleItemsPerPageChange = (e) => {
  setItemsPerPage(Number(e.target.value));
  setCurrentPage(1); // Reset to first page when changing items per page
};

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); // Reset to first page when searching
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ========== Status Utilities ==========
  const statusClass = (status) => {
    const statusMap = {
      scheduled: "badge scheduled",
      completed: "badge completed",
      cancelled: "badge cancelled",
      rescheduled: "badge rescheduled",
      approved: "badge approved",
      done: "badge done",
    };
    return statusMap[status?.toLowerCase()] || "badge";
  };

  // ========== Date/Time Utilities ==========
  const toDateTimeLocal = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const fromDateTimeLocalToISO = (localValue) => {
    if (!localValue) return null;
    return new Date(localValue).toISOString();
  };

  const formatDateTime = (iso) => {
    if (!iso) return "";
    const date = new Date(iso);
    return date.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // ========== Error Formatting ==========
  const formatValidationError = (errObj) => {
    if (!errObj) return "Validation error";
    if (typeof errObj === "string") return errObj;

    try {
      const parts = [];
      for (const key of Object.keys(errObj)) {
        const val = errObj[key];
        if (Array.isArray(val)) {
          parts.push(`${key}: ${val.join(" / ")}`);
        } else if (typeof val === "object") {
          parts.push(`${key}: ${JSON.stringify(val)}`);
        } else {
          parts.push(`${key}: ${String(val)}`);
        }
      }
      return parts.join("; ");
    } catch (e) {
      return "Validation error";
    }
  };

  // ========== API Update Logic ==========
  const STATUS_MAP = {
    approved: "approved",
  };

  const updateAppt = async (id, updates) => {
    const appt = appts.find((x) => x.id === id) || {};
    const payload = {
      ...appt,
      ...updates,
      doctor: appt.doctor || user?.id,
      scheduled_at: updates.scheduled_at || appt.scheduled_at,
    };

    if (payload.status && STATUS_MAP[payload.status]) {
      payload.status = STATUS_MAP[payload.status];
    }

    try {
      setRowError((e) => ({ ...e, [id]: null }));
      setSaving((s) => ({ ...s, [id]: true }));

      await Api.updateAppt(id, payload);
      await refresh();
    } catch (err) {
      console.error("Update failed", err);

      let errorMessage = err?.message || "Failed to update appointment.";
      try {
        if (err?.response?.json) {
          const json = await err.response.json();
          errorMessage = formatValidationError(json);
        } else if (err?.response?.data) {
          errorMessage = formatValidationError(err.response.data);
        } else if (typeof err === "object") {
          errorMessage = formatValidationError(err);
        }
      } catch (parseErr) {
        console.warn("Couldn't parse error body", parseErr);
      }

      setRowError((e) => ({ ...e, [id]: errorMessage }));
    } finally {
      setSaving((s) => ({ ...s, [id]: false }));
    }
  };

  // ========== Action Handlers ==========
  const handleApprove = (appt) => {
    updateAppt(appt.id, { status: "approved" });
  };

  const handleReschedule = async (apptId, localDateTimeValue) => {
    const iso = fromDateTimeLocalToISO(localDateTimeValue);
    if (!iso) return;
    updateAppt(apptId, { scheduled_at: iso, status: "rescheduled" });
  };

  const handleCancel = (appt) => {
    if (window.confirm("Are you sure you want to cancel this appointment?")) {
      updateAppt(appt.id, { status: "cancelled" });
    }
  };

  const handleComplete = (appt) => {
    if (window.confirm("Are you sure you want to mark this appointment as completed?"))
    updateAppt(appt.id, { status: "done" });
  };

  // ========== WhatsApp Contact Logic ==========
  const normalizePhoneCandidate = (candidate) => {
    if (!candidate) return null;

    const s = String(candidate).trim();
    const lower = s.toLowerCase();

    if (lower.startsWith("https://wa.me/") || lower.startsWith("https://api.whatsapp.com/")) {
      return s;
    }

    const digitsOnly = s.replace(/[^\d]/g, "");
    if (!digitsOnly || digitsOnly.length < 7) return null;
    return digitsOnly;
  };

  const extractPhone = (phoneField) => {
    if (!phoneField) return null;

    if (Array.isArray(phoneField)) {
      for (const cand of phoneField) {
        const n = normalizePhoneCandidate(cand);
        if (n) return n;
      }
      return null;
    }

    if (typeof phoneField === "object") {
      const keys = ["whatsapp", "mobile", "phone", "contact", "phone_number", "number"];
      for (const k of keys) {
        if (phoneField[k]) {
          const n = normalizePhoneCandidate(phoneField[k]);
          if (n) return n;
        }
      }
      return null;
    }

    return normalizePhoneCandidate(String(phoneField));
  };

  const buildWhatsappUrl = ({ phone, doctor, doctor_name, scheduled_at }) => {
    const phoneDigitsOrUrl = extractPhone(phone ?? doctor ?? doctor_name);
    if (!phoneDigitsOrUrl) return null;

    if (phoneDigitsOrUrl.startsWith("https://wa.me/") || phoneDigitsOrUrl.startsWith("https://api.whatsapp.com/")) {
      return phoneDigitsOrUrl;
    }

    const name = doctor_name || (doctor && (doctor.first_name || doctor.name)) || "Doctor";
    const when = scheduled_at ? ` on ${formatDateTime(scheduled_at)}` : "";
    const message = `Hello ${name}, I am contacting regarding my appointment${when}.`;

    return `https://wa.me/${phoneDigitsOrUrl}?text=${encodeURIComponent(message)}`;
  };

  const handleContact = async (appt) => {
    try {
      let doctor = null;

      if (appt.doctor && typeof appt.doctor === "object") {
        doctor = appt.doctor;
      } else if (appt.doctor) {
        doctor = await Api.listDoctorbyId(appt.doctor);
      }

      const url = buildWhatsappUrl({
        phone: doctor?.phone ?? doctor?.mobile ?? doctor?.whatsapp ?? appt.phone ?? appt.contact,
        doctor,
        doctor_name: appt.doctor_name ?? doctor?.name ?? doctor?.first_name,
        scheduled_at: appt.scheduled_at,
      });

      if (!url) {
        alert("No WhatsApp number available for this doctor.");
        return;
      }

      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("Failed to open WhatsApp:", e);
      alert("Couldn't open WhatsApp. Please try again later.");
    }
  };

  // ========== Render ==========
  return (
    <Layout>
      <div className={`appointments-page ${user?.role === "doctor" ? "doctor-view" : ""}`}>
        {/* Left: Form (patients only) */}
        {user?.role === "patient" && (
          <div className="form-container">
            <h3>Book New Appointment</h3>
            <AppointmentForm onCreated={refresh} />
          </div>
        )}

        {/* Right: Appointments */}
        <div className="appointments-container">
          {/* Statistics Cards (Doctor only) */}
          {user?.role === "doctor" && !loading && (
            <div className="stats-grid">
              <div className="stat-card">
                <h4>Today</h4>
                <p className="stat-value">{stats.today}</p>
              </div>
              <div className="stat-card">
                <h4>Total</h4>
                <p className="stat-value">{stats.total}</p>
              </div>
              <div className="stat-card">
                <h4>Completed</h4>
                <p className="stat-value" style={{ color: "#10b981" }}>
                  {stats.completed}
                </p>
              </div>
              <div className="stat-card">
                <h4>Cancelled</h4>
                <p className="stat-value" style={{ color: "#ef4444" }}>
                  {stats.cancelled}
                </p>
              </div>
            </div>
          )}

          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                flexWrap: "wrap",
                gap: "16px",
              }}
            >
              <h3 style={{ margin: 0 }}>{user?.role === "patient" ? "My Appointments" : "Patient Appointments"}</h3>

              {/* Search Bar (Doctor only) */}
              {user?.role === "doctor" && (
                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    flex: "1",
                    justifyContent: "flex-end",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  {/* Items Per Page Selector */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <label
                      htmlFor="itemsPerPage"
                      style={{ fontSize: "0.9rem", color: "var(--gray-700)", whiteSpace: "nowrap" }}
                    >
                      Show:
                    </label>
                    <select
                      id="itemsPerPage"
                      value={itemsPerPage}
                      onChange={handleItemsPerPageChange}
                      style={{
                        padding: "8px 32px 8px 12px",
                        border: "2px solid var(--gray-200)",
                        borderRadius: "8px",
                        fontSize: "0.9rem",
                        background: "var(--gray-50)",
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <option value="5">5</option>
                      <option value="10">10</option>
                      <option value="15">15</option>
                      <option value="20">20</option>
                      <option value="25">25</option>
                      <option value="50">50</option>
                    </select>
                  </div>

    {/* Search Bar */}
                <div style={{ position: "relative", flex: "1", maxWidth: "400px" }}>
                  <input
                    type="text"
                    placeholder="Search by patient name or phone..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    className="search-input"
                    style={{
                      width: "100%",
                      padding: "10px 16px 10px 40px",
                      border: "2px solid var(--gray-200)",
                      borderRadius: "10px",
                      fontSize: "0.95rem",
                      transition: "all 0.2s ease",
                      background:
                        "var(--gray-50) url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"%236b7280\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.35-4.35\"/></svg>') no-repeat 12px center",
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = "var(--primary-blue)";
                      e.target.style.background =
                        "var(--white) url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"%232563eb\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.35-4.35\"/></svg>') no-repeat 12px center";
                      e.target.style.boxShadow = "0 0 0 4px rgba(37, 99, 235, 0.1)";
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = "var(--gray-200)";
                      e.target.style.background =
                        "var(--gray-50) url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"%236b7280\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.35-4.35\"/></svg>') no-repeat 12px center";
                      e.target.style.boxShadow = "none";
                    }}
                  />
                  {searchTerm && (
                    <button
                      onClick={() => {
                        setSearchTerm("");
                        setCurrentPage(1);
                      }}
                      style={{
                        position: "absolute",
                        right: "12px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        color: "var(--gray-500)",
                        cursor: "pointer",
                        fontSize: "1.2rem",
                        padding: "4px",
                        lineHeight: 1,
                      }}
                      title="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>

            </div>)}
            </div>

            {loading && <div className="loading-text">Loading appointments...</div>}

            {error && (
              <div className="error-text">
                ⚠️ {error}
              </div>
            )}

            {/* Patient View */}
            {!loading && !error && user?.role === "patient" && (
              <div className="appointments-table-wrapper">
                <table className="appointments-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Date & Time</th>
                      <th>Status</th>
                      <th>Contact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appts.length > 0 ? (
                      appts.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <strong>{a.doctor_name}</strong>
                          </td>
                          <td>{formatDateTime(a.scheduled_at)}</td>
                          <td>
                            <span className={statusClass(a.status)}>{a.status}</span>
                          </td>
                          <td>
                            <button
                              className="icon-btn whatsapp-btn"
                              onClick={() => handleContact(a)}
                              aria-label={`Contact ${a.doctor_name} on WhatsApp`}
                              title={`Contact ${a.doctor_name} on WhatsApp`}
                              disabled={!!saving[a.id]}
                            >
                              <WhatsappIcon size={24} variant="filled" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4">
                          <div className="empty-state">No appointments found. Book one now!</div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Doctor View */}
            {!loading && !error && user?.role === "doctor" && (
              <>

              {/* Top pagination View */}

              {getTotalPages() > 1 && (
                  <div
                    className="pagination-container"
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: "8px",
                      marginTop: "24px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === 1 ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === 1 ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === 1 ? "not-allowed" : "pointer",
                        fontWeight: "500",
                        transition: "all 0.2s ease",
                      }}
                    >
                      ← Previous
                    </button>

                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {Array.from({ length: getTotalPages() }, (_, i) => i + 1).map((page) => {
                        const showPage = page === 1 || page === getTotalPages() || (page >= currentPage - 1 && page <= currentPage + 1);

                        if (!showPage && page === 2) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage && page === getTotalPages() - 1) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage) return null;

                        return (
                          <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className="pagination-btn"
                            style={{
                              padding: "8px 14px",
                              border: "2px solid var(--gray-300)",
                              borderRadius: "8px",
                              background: currentPage === page ? "var(--primary-blue)" : "var(--white)",
                              color: currentPage === page ? "var(--white)" : "var(--gray-700)",
                              cursor: "pointer",
                              fontWeight: currentPage === page ? "700" : "500",
                              transition: "all 0.2s ease",
                              minWidth: "40px",
                            }}
                          >
                            {page}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === getTotalPages()}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === getTotalPages() ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === getTotalPages() ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === getTotalPages() ? "not-allowed" : "pointer",
                        fontWeight: "500",
                        transition: "all 0.2s ease",
                      }}
                    >
                      Next →
                    </button>

                    <span
                      style={{
                        marginLeft: "12px",
                        color: "var(--gray-600)",
                        fontSize: "0.9rem",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Page {currentPage} of {getTotalPages()} ({getFilteredAppointments().length} total)
                    </span>
                  </div>
                )}
                <br />
                {searchTerm && (
                  <div
                    style={{
                      padding: "12px 16px",
                      background: "rgba(37, 99, 235, 0.08)",
                      borderRadius: "8px",
                      marginBottom: "16px",
                      fontSize: "0.9rem",
                      color: "var(--gray-700)",
                    }}
                  >
                    Found <strong>{getFilteredAppointments().length}</strong> appointment(s) matching "{searchTerm}"
                  </div>
                )}

                <div className="appointments-table-wrapper">
                  <table className="appointments-table">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Scheduled Time</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getPaginatedAppointments().length > 0 ? (
                        getPaginatedAppointments().map((a) => (
                          <tr key={a.id}>
                            <td>
                              <strong>{a.patient_name}</strong>
                            </td>

                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                                <div style={{ fontWeight: "500", fontSize: "0.9rem" }}>{formatDateTime(a.scheduled_at)}</div>

                                <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                                  <input
                                    type="datetime-local"
                                    defaultValue={toDateTimeLocal(a.scheduled_at)}
                                    onBlur={(e) => {
                                      const newVal = e.target.value;
                                      const oldVal = toDateTimeLocal(a.scheduled_at);
                                      if (newVal && newVal !== oldVal) {
                                        handleReschedule(a.id, newVal);
                                      }
                                    }}
                                    aria-label={`Reschedule appointment for ${a.patient_name}`}
                                    disabled={!!saving[a.id]}
                                    style={{
                                      fontSize: "0.8rem",
                                      padding: "4px 6px",
                                      borderRadius: "6px",
                                      border: "1px solid var(--gray-300)",
                                      minWidth: "160px",
                                      maxWidth: "100%",
                                    }}
                                  />
                                  <small style={{ opacity: 0.7, fontSize: "0.7rem", whiteSpace: "nowrap" }}>(edit to reschedule)</small>
                                </div>

                                {rowError[a.id] && (
                                  <div className="row-error" style={{ fontSize: "0.75rem", wordBreak: "break-word" }}>
                                    ⚠️ {rowError[a.id]}
                                  </div>
                                )}
                              </div>
                            </td>

                            <td>
                              <span className={statusClass(a.status)}>{a.status}</span>
                            </td>

                            <td>
                              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                                {a.status?.toLowerCase() !== "approved" && a.status?.toLowerCase() !== "done" && (
                                  <button
                                    onClick={() => handleApprove(a)}
                                    disabled={!!saving[a.id]}
                                    className="btn btn-sm btn-success"
                                    title="Approve appointment"
                                    style={{ color: "var(--black)",fontSize: "0.8rem", padding: "6px 10px", whiteSpace: "nowrap" }}
                                  >
                                    {saving[a.id] ? "..." : "✓ Approve"}
                                  </button>
                                )}

                                {a.status?.toLowerCase() !== "cancelled" && a.status?.toLowerCase() !== "done" && (
                                  <button
                                    onClick={() => handleCancel(a)}
                                    disabled={!!saving[a.id]}
                                    className="btn btn-sm btn-danger"
                                    title="Cancel appointment"
                                    style={{ color: "var(--black)", fontSize: "0.8rem", padding: "6px 10px", whiteSpace: "nowrap" }}
                                  >
                                    ✕ Cancel
                                  </button>
                                )}

                              {a.status?.toLowerCase() === "approved" && (
                                <button
                                  onClick={() => handleComplete(a)}
                                  disabled={!!saving[a.id]}
                                  className="btn btn-sm btn-success"
                                  title="Mark as completed"
                                  style={{ fontSize: "0.8rem", padding: "6px 10px", whiteSpace: "nowrap", color: "var(--black)" }}
                                >
                                  ✔️ Complete
                                </button>
                              )}
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4">
                            <div className="empty-state">No appointments found. Check back later!</div>
                          </td>
                        </tr>
                      
                        
                      )}
                    </tbody>
                  </table>
                </div>
                {/* Pagination Controls */}
                {getTotalPages() > 1 && (
                  <div
                    className="pagination-container"
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: "8px",
                      marginTop: "24px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === 1 ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === 1 ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === 1 ? "not-allowed" : "pointer",
                        fontWeight: "500",
                        transition: "all 0.2s ease",
                      }}
                    >
                      ← Previous
                    </button>

                    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                      {Array.from({ length: getTotalPages() }, (_, i) => i + 1).map((page) => {
                        const showPage = page === 1 || page === getTotalPages() || (page >= currentPage - 1 && page <= currentPage + 1);

                        if (!showPage && page === 2) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage && page === getTotalPages() - 1) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage) return null;

                        return (
                          <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className="pagination-btn"
                            style={{
                              padding: "8px 14px",
                              border: "2px solid var(--gray-300)",
                              borderRadius: "8px",
                              background: currentPage === page ? "var(--primary-blue)" : "var(--white)",
                              color: currentPage === page ? "var(--white)" : "var(--gray-700)",
                              cursor: "pointer",
                              fontWeight: currentPage === page ? "700" : "500",
                              transition: "all 0.2s ease",
                              minWidth: "40px",
                            }}
                          >
                            {page}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === getTotalPages()}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === getTotalPages() ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === getTotalPages() ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === getTotalPages() ? "not-allowed" : "pointer",
                        fontWeight: "500",
                        transition: "all 0.2s ease",
                      }}
                    >
                      Next →
                    </button>

                    <span
                      style={{
                        marginLeft: "12px",
                        color: "var(--gray-600)",
                        fontSize: "0.9rem",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Page {currentPage} of {getTotalPages()} ({getFilteredAppointments().length} total)
                    </span>
                  </div>
                )}
              </>
            )}
            
          </div>
        </div>
      </div>
    </Layout>
  );
}
