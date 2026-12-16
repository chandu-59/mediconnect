import React, { useEffect, useState, useMemo, useCallback } from "react";
import { Api } from "../api/api";
import AppointmentForm from "../components/AppointmentForm";
import { useAuth } from "../contexts/AuthContext";
import Layout from "../components/Layout";
import ModalCard from "../components/ModalCard";
import { createLogger } from "../utils/logger";
import "../styles/Dashboard.css";
import MediKitPopup from "../components/MediKitPopup";

const log = createLogger("Dashboard");

/* ==============================
   Small, stable components
============================== */

const WhatsappIcon = React.memo(({ size = 24, title = "WhatsApp", variant = "filled" }) => {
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
});

/* ==============================
   Utilities (stable)
============================== */

const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "";

const toDateTimeLocal = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const fromDateTimeLocalToISO = (val) => (val ? new Date(val).toISOString() : null);

const statusClass = (status) => {
  const map = {
    scheduled: "badge scheduled",
    completed: "badge completed",
    cancelled: "badge cancelled",
    rescheduled: "badge rescheduled",
    approved: "badge approved",
    done: "badge done",
  };
  return map[status?.toLowerCase()] || "badge";
};

/* ==============================
   Main Component
============================== */

export default function Dashboard() {
  const { user } = useAuth();

  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState({});
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [rowError, setRowError] = useState({});
  const [showMediKit, setShowMediKit] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    scheduled: 0,
    completed: 0,
    cancelled: 0,
  });

  /* ==============================
     Data Fetching
  ============================== */

  const formatScheduledLabel = (dateString) => {
  if (!dateString) return "";

  const scheduled = new Date(dateString);
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  const startOfDayAfterTomorrow = new Date(startOfTomorrow);
  startOfDayAfterTomorrow.setDate(startOfDayAfterTomorrow.getDate() + 1);

  const time = scheduled.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (scheduled >= startOfToday && scheduled < startOfTomorrow) {
    return `Today, ${time}`;
  }

  if (scheduled >= startOfTomorrow && scheduled < startOfDayAfterTomorrow) {
    return `Tomorrow, ${time}`;
  }

  return scheduled.toLocaleDateString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};


  const calculateStats = useCallback((list) => {
    const today = new Date().toDateString();

    const s = list.reduce(
      (acc, a) => {
        acc.total++;
        if (new Date(a.scheduled_at).toDateString() === today) acc.today++;
        switch (a.status?.toLowerCase()) {
          case "scheduled":
            acc.scheduled++;
            break;
          case "done":
            acc.completed++;
            break;
          case "cancelled":
            acc.cancelled++;
            break;
          default:
            break;
        }
        return acc;
      },
      { total: 0, today: 0, scheduled: 0, completed: 0, cancelled: 0 }
    );

    setStats(s);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const raw = await Api.listAppts();
      const filtered =
        user?.role === "patient"
          ? raw.filter((a) => a.patient === user.id)
          : raw.filter((a) => a.doctor === user.doctor_id);

        


      const sorted = [...filtered].sort(
        (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)
      );
      

      setAppts(sorted);
      calculateStats(sorted);
    } catch (e) {
      log.error("Failed to load appointments", e);
      setError("Failed to load appointments.");
    } finally {
      setLoading(false);
    }
  }, [user, calculateStats]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /* ==============================
     Search + Pagination (Memoized)
  ============================== */

  const filteredAppointments = useMemo(() => {
    if (!searchTerm.trim()) return appts;
    const term = searchTerm.toLowerCase().trim();
    return appts.filter(
      (a) =>
        a.patient_name?.toLowerCase().includes(term) ||
        a.patient_phone?.toLowerCase().includes(term) ||
        a.contact?.toLowerCase().includes(term)
    );
  }, [appts, searchTerm]);

  const totalPages = useMemo(
    () => Math.ceil(filteredAppointments.length / itemsPerPage),
    [filteredAppointments.length, itemsPerPage]
  );

  const paginatedAppointments = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredAppointments.slice(start, start + itemsPerPage);
  }, [filteredAppointments, currentPage, itemsPerPage]);

  /* ==============================
     Handlers (stable)
  ============================== */

  const handlePageChange = useCallback((p) => {
    setCurrentPage(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const closeAppointmentDetails = useCallback(() => {
    setSelectedAppointment(null);
  }, []);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  }, []);

  const handleItemsPerPageChange = useCallback((e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  }, []);

  const updateAppt = useCallback(
    async (id, updates) => {
      const appt = appts.find((x) => x.id === id);
      if (!appt) return;

      try {
        setSaving((s) => ({ ...s, [id]: true }));
        await Api.updateAppt(id, { ...appt, ...updates });
        refresh();
      } catch (e) {
        setRowError((r) => ({ ...r, [id]: e?.message || "Update failed" }));
      } finally {
        setSaving((s) => ({ ...s, [id]: false }));
      }
    },
    [appts, refresh]
  );

  /* ==============================
   WhatsApp Contact Logic
============================== */

const normalizePhoneCandidate = (candidate) => {
  if (!candidate) return null;

  const s = String(candidate).trim();
  const lower = s.toLowerCase();

  if (lower.startsWith("https://wa.me/") || lower.startsWith("https://api.whatsapp.com/")) {
    return s;
  }

  const digitsOnly = s.replace(/[^\d]/g, "");
  if (digitsOnly.length < 7) return null;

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

  return normalizePhoneCandidate(phoneField);
};

const buildWhatsappUrl = ({ phone, doctor, doctor_name, scheduled_at }) => {
  const phoneDigitsOrUrl = extractPhone(phone);
  if (!phoneDigitsOrUrl) return null;

  if (
    phoneDigitsOrUrl.startsWith("https://wa.me/") ||
    phoneDigitsOrUrl.startsWith("https://api.whatsapp.com/")
  ) {
    return phoneDigitsOrUrl;
  }

  const name = doctor_name || doctor?.first_name || doctor?.name || "Doctor";
  const when = scheduled_at ? ` on ${formatDateTime(scheduled_at)}` : "";
  const message = `Hello ${name}, I am contacting regarding my appointment${when}.`;

  return `https://wa.me/${phoneDigitsOrUrl}?text=${encodeURIComponent(message)}`;
};

const handleContact = useCallback(
  async (appt) => {
    try {
      let doctor = null;

      if (appt.doctor && typeof appt.doctor === "object") {
        doctor = appt.doctor;
      } else if (appt.doctor) {
        doctor = await Api.listDoctorbyId(appt.doctor);
      }

      const url = buildWhatsappUrl({
        phone: doctor?.phone ?? doctor?.mobile ?? appt.phone ?? appt.contact,
        doctor,
        doctor_name: appt.doctor_name ?? doctor?.first_name,
        scheduled_at: appt.scheduled_at,
      });

      if (!url) {
        alert("No WhatsApp number available.");
        return;
      }

      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      log.error("Failed to open WhatsApp reminder", e);
      alert("Could not open WhatsApp.");
    }
  },
  []
);

/* ==============================
   Appointment Action Handlers
============================== */

const handleReschedule = useCallback(
  (apptId, localDateTimeValue) => {
    const iso = fromDateTimeLocalToISO(localDateTimeValue);
    if (!iso) return;

    updateAppt(apptId, {
      scheduled_at: iso,
      status: "rescheduled",
    });
  },
  [updateAppt]
);

const handleCancel = useCallback(
  (appt) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?")) return;

    updateAppt(appt.id, { status: "cancelled" });
  },
  [updateAppt]
);

const handleComplete = useCallback(
  (appt) => {
    if (!window.confirm("Are you sure you want to mark this appointment as completed?")) return;

    updateAppt(appt.id, { status: "done" });
  },
  [updateAppt]
);

const handleApprove = useCallback(
  (appt) => {
    updateAppt(appt.id, { status: "approved" });
  },
  [updateAppt]
);



  /* ==============================
     Render (unchanged UI)
  ============================== */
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
              {user?.role === "patient" && (
                <button className="btn btn-primary" type="button" onClick={() => setShowMediKit(true)}>
                  💊 My Medi-Kit
                </button>
              )}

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
                <table className="appointments-table patient-appointments-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Date & Time</th>
                      <th>Status</th>
                      <th>Contact</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appts.length > 0 ? (
                      appts.map((a) => (
                        <tr
                          key={a.id}
                          onClick={() => setSelectedAppointment(a)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedAppointment(a);
                            }
                          }}
                          tabIndex={0}
                          aria-label={`View appointment ${a.appointment_code || a.id}`}
                        >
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
                              onClick={(event) => {
                                event.stopPropagation();
                                handleContact(a);
                              }}
                              aria-label={`Contact ${a.doctor_name} on WhatsApp`}
                              title={`Contact ${a.doctor_name} on WhatsApp`}
                              disabled={!!saving[a.id]}
                            >
                              <WhatsappIcon size={24} variant="filled" />
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="appointment-details-button"
                              onClick={() => setSelectedAppointment(a)}
                            >
                              View details
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="5">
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

              {totalPages > 1 && (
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
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                        const showPage = page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1);

                        if (!showPage && page === 2) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage && page === totalPages - 1) {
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
                      disabled={currentPage === totalPages}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === totalPages ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === totalPages ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === totalPages ? "not-allowed" : "pointer",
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
                      Page {currentPage} of {totalPages} ({filteredAppointments.length} total)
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
                    Found <strong>{filteredAppointments.length}</strong> appointment(s) matching "{searchTerm}"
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
                      {paginatedAppointments.length > 0 ? (
                        paginatedAppointments.map((a) => (
                          <tr key={a.id}>
                            <td>
                              <strong>{a.patient_name}</strong>
                            </td>

                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
                                <div style={{ fontWeight: "500", fontSize: "0.9rem" }}>
                                    {formatScheduledLabel(a.scheduled_at)}
                                  </div>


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
                {totalPages > 1 && (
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
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                        const showPage = page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1);

                        if (!showPage && page === 2) {
                          return (
                            <span key={page} style={{ padding: "8px 4px", color: "var(--gray-400)" }}>
                              ...
                            </span>
                          );
                        }

                        if (!showPage && page === totalPages - 1) {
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
                      disabled={currentPage === totalPages}
                      className="pagination-btn"
                      style={{
                        padding: "8px 12px",
                        border: "2px solid var(--gray-300)",
                        borderRadius: "8px",
                        background: currentPage === totalPages ? "var(--gray-100)" : "var(--white)",
                        color: currentPage === totalPages ? "var(--gray-400)" : "var(--gray-700)",
                        cursor: currentPage === totalPages ? "not-allowed" : "pointer",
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
                      Page {currentPage} of {totalPages} ({filteredAppointments.length} total)
                    </span>
                  </div>
                )}
              </>
            )}
            
          </div>
        </div>
      </div>
      {showMediKit && user?.role === "patient" && (
        <MediKitPopup onClose={() => setShowMediKit(false)} />
      )}
      {selectedAppointment && user?.role === "patient" && (
        <ModalCard
          title={`Appointment ${selectedAppointment.appointment_code || `#${selectedAppointment.id}`}`}
          onClose={closeAppointmentDetails}
        >
          <dl className="appointment-details-list">
            <AppointmentDetail label="Appointment ID" value={selectedAppointment.id} />
            <AppointmentDetail label="Appointment code" value={selectedAppointment.appointment_code} />
            <AppointmentDetail label="Patient" value={selectedAppointment.patient_name || user.name} />
            <AppointmentDetail label="Patient ID" value={selectedAppointment.patient} />
            <AppointmentDetail label="Doctor" value={selectedAppointment.doctor_name} />
            <AppointmentDetail label="Doctor ID" value={selectedAppointment.doctor} />
            <AppointmentDetail label="Scheduled for" value={formatDateTime(selectedAppointment.scheduled_at)} />
            <AppointmentDetail label="Status" value={selectedAppointment.status} />
            <AppointmentDetail label="Reason" value={selectedAppointment.reason || "Not provided"} />
            <AppointmentDetail label="Created at" value={formatDateTime(selectedAppointment.created_at)} />
          </dl>
        </ModalCard>
      )}
    </Layout>
  );
}

function AppointmentDetail({ label, value }) {
  return (
    <div className="appointment-details-row">
      <dt>{label}</dt>
      <dd>{value || "Not provided"}</dd>
    </div>
  );
}
