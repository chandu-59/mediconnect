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
  // track saving per appointment id
  const [saving, setSaving] = useState({}); // { [id]: true/false }
  const [rowError, setRowError] = useState({}); // { [id]: "error message" }

  // Improved WhatsApp icon — supports 'filled' and 'outline' variants.
// - size: number (px)
// - variant: 'filled' | 'outline'
const WhatsappIcon = ({ size = 20, title = "WhatsApp", variant = "filled" }) => {
  const commonProps = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    role: "img",
    "aria-label": title,
    xmlns: "http://www.w3.org/2000/svg",
  };

  if (variant === "outline") {
    // Outline version: green stroke, transparent fill
    return (
      <svg {...commonProps} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <title>{title}</title>
        {/* outer chat bubble / phone circle */}
        <path d="M21 11.5A8.5 8.5 0 1 1 8.5 3 8.51 8.51 0 0 1 21 11.5z" />
        {/* small tail */}
        <path d="M6.2 19.8l-1.2 3 3-1.1" />
        {/* phone handset */}
        <path d="M16.1 14.9c-.4-.2-1.2-.6-1.6-.7-.4-.1-.7 0-1 .3l-.6.6a7.2 7.2 0 0 1-2.1-2.1l.6-.6c.3-.3.4-.6.3-1-.1-.4-.4-1.2-.7-1.6-.3-.4-.7-.5-1-.4-.3 0-.7 0-1 .1-.3.1-1.1.4-1.6.7-.6.4-1.1 1.1-1.4 1.8-.3.7-.5 1.6-.2 2.7.3 1.1 1 2.6 2.6 3.9 1.6 1.3 3.1 1.8 4 1.9 1 .1 1.9 0 2.6-.3.7-.3 1.4-.8 1.8-1.4.4-.6.6-1.1.5-1.5-.1-.4-.3-.7-.5-.9z" />
      </svg>
    );
  }

  // Default: filled variant (WhatsApp-style: green circular background + white phone inside)
  return (
    <svg {...commonProps} viewBox="0 0 24 24" role="img" aria-label={title}>
      <title>{title}</title>
      {/* green circle background — uses CSS variable fallback to WhatsApp green */}
      <circle cx="12" cy="12" r="11" fill="var(--wa-green, #25D366)" />
      {/* white chat bubble + phone path */}
      <path
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.472-.148-.672.149-.2.297-.773.967-.947 1.165-.174.199-.347.223-.644.075-.297-.149-1.255-.462-2.39-1.475-.884-.788-1.48-1.761-1.653-2.059-.174-.297-.018-.458.13-.606.134-.134.297-.347.446-.52.149-.174.198-.298.298-.496.099-.198.05-.372-.025-.521-.075-.149-.672-1.612-.92-2.207-.242-.579-.487-.5-.672-.51l-.572-.01c-.199 0-.52.074-.793.372-.273.297-1.04 1.015-1.04 2.479 0 1.464 1.065 2.884 1.213 3.082.149.198 2.095 3.2 5.076 4.487 0.709.306 1.262.489 1.695.628.712.227 1.36.195 1.872.118.571-.086 1.758-.718 2.006-1.412.248-.694.248-1.287.174-1.412-.074-.124-.272-.198-.57-.347z"
        fill="#fff"
      />
    </svg>
  );
};

  const refresh = async () => {
    try {
      setLoading(true);
      const raw_data = await Api.listAppts();
      let data = [];
      if (user.role === "patient") {
        // Filter appointments for the logged-in patient
        data = raw_data.filter((a) => a.patient === user.id);
      } else if (user.role === "doctor") {
        data = raw_data;
      }
      console.log("Fetched appointments:", raw_data);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "scheduled":
        return "badge scheduled";
      case "completed":
        return "badge completed";
      case "cancelled":
        return "badge cancelled";
      case "rescheduled":
        return "badge rescheduled";
      case "approved":
        return "badge approved";
      default:
        return "badge";
    }
  };

  // helper to convert ISO to datetime-local input value
  const toDateTimeLocal = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    // produce yyyy-MM-ddTHH:mm (no seconds) in local timezone
    const pad = (n) => String(n).padStart(2, "0");
    const YYYY = d.getFullYear();
    const MM = pad(d.getMonth() + 1);
    const DD = pad(d.getDate());
    const hh = pad(d.getHours());
    const mm = pad(d.getMinutes());
    return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
  };

  // convert datetime-local value (local) back to ISO
  const fromDateTimeLocalToISO = (localValue) => {
    if (!localValue) return null;
    const d = new Date(localValue);
    return d.toISOString();
  };

  const setRowSaving = (id, value) => {
    setSaving((s) => ({ ...s, [id]: value }));
  };

  // --- helper to pretty-format validation error objects from backend ---
  const formatValidationError = (errObj) => {
    // errObj often looks like { field1: ["msg"], non_field_errors: ["..."] }
    if (!errObj) return "Validation error";
    if (typeof errObj === "string") return errObj;
    try {
      const parts = [];
      for (const key of Object.keys(errObj)) {
        const val = errObj[key];
        if (Array.isArray(val)) parts.push(`${key}: ${val.join(" / ")}`);
        else if (typeof val === "object") parts.push(`${key}: ${JSON.stringify(val)}`);
        else parts.push(`${key}: ${String(val)}`);
      }
      return parts.join("; ");
    } catch (e) {
      return "Validation error";
    }
  };

  // map UI actions to server-expected status values (adjust as needed)
  const STATUS_MAP = {
    approved: "approved", // change to whatever your server expects
    // add more mappings if necessary
  };

  // NOTE: we include required fields (doctor, scheduled_at) so API validation passes
  const updateAppt = async (id, updates) => {
    const appt = appts.find((x) => x.id === id) || {};
    // Compose payload: include existing required fields when not present in updates
    const payload = {
      ...appt,                 // start from full object
      ...updates,              // patch with requested updates
      doctor: appt.doctor || user.id, // ensure doctor is present (doctor is logged-in user)
      scheduled_at: updates.scheduled_at || appt.scheduled_at, // ensure scheduled_at present
    };

    // map status values if necessary
    if (payload.status && STATUS_MAP[payload.status]) {
      payload.status = STATUS_MAP[payload.status];
    }

    try {
      setRowError((e) => ({ ...e, [id]: null }));
      setRowSaving(id, true);

      // Use your Api helper. Many Api implementations accept partial updates,
      // but to satisfy server validation we send `payload` (full object).
      // If your Api.updateAppt expects (id, partial) and does a PATCH, that's fine too.
      await Api.updateAppt(id, payload);

      // refresh the list after successful update
      await refresh();
    } catch (err) {
      console.error("Update failed", err);

      // Try to parse validation details if the Api layer provides the response object
      // Different Api implementations throw different errors — try a few possibilities:
      let errorMessage = err?.message || "Failed to update appointment.";
      try {
        // If your Api throws an object with `response` that has `json()` (axios/fetch wrapper)
        if (err?.response?.json) {
          const json = await err.response.json();
          errorMessage = formatValidationError(json);
        } else if (err?.response?.data) {
          // axios style
          errorMessage = formatValidationError(err.response.data);
        } else if (typeof err === "object") {
          // some backends throw parsed JSON directly
          errorMessage = formatValidationError(err);
        }
      } catch (parseErr) {
        // ignore parsing errors and keep the original message
        console.warn("Couldn't parse error body", parseErr);
      }

      setRowError((e) => ({ ...e, [id]: errorMessage }));
    } finally {
      setRowSaving(id, false);
    }
  };

  // --- action handlers ---
  const handleApprove = (appt) => {
    // send an update that includes required fields; STATUS_MAP will convert "approved" => "confirmed"
    updateAppt(appt.id, { status: "approved" });
  };

  const handleReschedule = async (apptId, localDateTimeValue) => {
    const iso = fromDateTimeLocalToISO(localDateTimeValue);
    if (!iso) return;
    // send scheduled_at and mark it rescheduled (server must allow "rescheduled"; adjust if needed)
    updateAppt(apptId, { scheduled_at: iso, status: "rescheduled" });
  };

  const handleCancel = (appt) => {
    updateAppt(appt.id, { status: "cancelled" });
  }

  // ---------- NEW: open WhatsApp chat with doctor's number ----------
 // utils
const normalizePhoneCandidate = (candidate) => {
  if (!candidate) return null;

  // if it's already a full wa.me / api.whatsapp URL — return it unchanged
  const s = String(candidate).trim();
  const lower = s.toLowerCase();
  if (lower.startsWith("https://wa.me/") || lower.startsWith("https://api.whatsapp.com/")) {
    return s;
  }

  // try to extract digits (drop + and non-digits)
  const digitsOnly = s.replace(/[^\d]/g, "");
  // quick sanity check (phone numbers should be at least a few digits)
  if (!digitsOnly || digitsOnly.length < 7) return null;
  return digitsOnly;
};

const extractPhone = (phoneField) => {
  // phoneField might be:
  // - a plain string " +91-98765..."
  // - an array of strings
  // - an object like { phone: "...", mobile: "...", whatsapp: "..." }
  if (!phoneField) return null;

  // if array -> try each candidate
  if (Array.isArray(phoneField)) {
    for (const cand of phoneField) {
      const n = normalizePhoneCandidate(cand);
      if (n) return n;
    }
    return null;
  }

  // if object -> try common keys
  if (typeof phoneField === "object") {
    const keys = ["whatsapp", "mobile", "phone", "contact", "phone_number", "number"];
    for (const k of keys) {
      if (phoneField[k]) {
        const n = normalizePhoneCandidate(phoneField[k]);
        if (n) return n;
      }
    }
    // maybe the object itself is a URL-like string in some prop
    const asString = JSON.stringify(phoneField);
    const n = normalizePhoneCandidate(asString);
    if (n) return n;
    return null;
  }

  // otherwise treat as string
  return normalizePhoneCandidate(String(phoneField));
};

// builds final whatsapp url or returns null
const buildWhatsappUrl = ({ phone, doctor, doctor_name, scheduled_at }) => {
  // allow caller to pass phone in many shapes; try extraction
  const phoneDigitsOrUrl = extractPhone(phone ?? doctor ?? doctor_name);
  if (!phoneDigitsOrUrl) return null;

  // if extractPhone returned a full wa.me or api.whatsapp url (string with https)
  if (phoneDigitsOrUrl.startsWith("https://wa.me/") || phoneDigitsOrUrl.startsWith("https://api.whatsapp.com/")) {
    return phoneDigitsOrUrl;
  }

  const digitsOnly = phoneDigitsOrUrl;
  const name = doctor_name || (doctor && (doctor.first_name || doctor.name)) || "Doctor";
  const when = scheduled_at ? ` on ${new Date(scheduled_at).toLocaleString()}` : "";
  const message = `Hello ${name}, I am contacting regarding my appointment${when}.`;
  const encoded = encodeURIComponent(message);

  return `https://wa.me/${digitsOnly}?text=${encoded}`;
};

// API helper (unchanged but explicit)
const listDoctorbyId = async (id) => {
  try {
    const doctor = await Api.listDoctorbyId(id);
    return doctor;
  } catch (e) {
    console.error("Failed to fetch doctor details:", e);
    return null;
  }
};

// handleContact must await the async fetch
const handleContact = async (appt) => {
  try {
    // appt.doctor might be an id or an object already
    let doctor = null;

    if (appt.doctor && typeof appt.doctor === "object") {
      doctor = appt.doctor;
    } else if (appt.doctor) {
      // assume id -> fetch
      doctor = await listDoctorbyId(appt.doctor);
    }

    console.log("Doctor details:", doctor);

    const url = buildWhatsappUrl({
      phone: doctor?.phone ?? doctor?.mobile ?? doctor?.whatsapp ?? appt.phone ?? appt.contact,
      doctor,
      doctor_name: appt.doctor_name ?? doctor?.name ?? doctor?.first_name,
      scheduled_at: appt.scheduled_at
    });

    if (!url) {
      alert("No WhatsApp number available for this doctor.");
      return;
    }

    window.open(url, "_blank");
  } catch (e) {
    console.error("Failed to open WhatsApp:", e);
    alert("Couldn't open WhatsApp. Please try copying the doctor's phone number and opening WhatsApp manually.");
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
            <h3>Upcoming Appointments</h3>

            {loading && <p className="loading-text">Loading appointments...</p>}
            {error && <p className="error-text">{error}</p>}

            {!loading && !error && user.role === "patient" && (
              <div className="appointments-table-wrapper">
                <table className="appointments-table">
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>When</th>
                      <th>Status</th>
                      <th>Contact</th>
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
                          <td>
                            <button
                            className="icon-btn whatsapp-btn"
                            onClick={() => handleContact(a)}
                            aria-label={`Contact ${a.doctor_name} on WhatsApp`}
                            title={`Contact ${a.doctor_name} on WhatsApp`}
                            disabled={!!saving[a.id]}
                          >
                            <WhatsappIcon size={20} variant="filled" />
                          </button>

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

            {!loading && !error && user.role === "doctor" && (
              <div className="appointments-table-wrapper">
                <table className="appointments-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>When</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appts.length > 0 ? (
                      appts.map((a) => (
                        <tr key={a.id}>
                          <td>{a.patient_name}</td>

                          <td>
                            {/* show human-friendly and inline editor for reschedule */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              <div>{new Date(a.scheduled_at).toLocaleString()}</div>

                              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                <input
                                  type="datetime-local"
                                  defaultValue={toDateTimeLocal(a.scheduled_at)}
                                  onBlur={(e) => {
                                    // only send update if value changed
                                    const newVal = e.target.value;
                                    const oldVal = toDateTimeLocal(a.scheduled_at);
                                    if (newVal && newVal !== oldVal) {
                                      handleReschedule(a.id, newVal);
                                    }
                                  }}
                                  aria-label={`Reschedule appointment ${a.id}`}
                                  disabled={!!saving[a.id]}
                                />
                                <small style={{ opacity: 0.8 }}>
                                  (edit & tab/click away to save)
                                </small>
                              </div>
                              {rowError[a.id] && (
                                <div className="row-error">{rowError[a.id]}</div>
                              )}
                            </div>
                          </td>

                          <td>
                            <span className={statusClass(a.status)}>{a.status}</span>
                          </td>

                          <td>
                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                              {a.status?.toLowerCase() !== "approved" && (
                                  <button
                                    onClick={() => handleApprove(a)}
                                    disabled={!!saving[a.id]}
                                    className="btn small"
                                    title="Approve appointment"
                                  >
                                    {saving[a.id] ? "Saving..." : "Approve"}
                                  </button>
                                )}

                              {a.status?.toLowerCase() !== "cancelled" && (
                              <button
                                onClick={() => handleCancel(a)}
                                disabled={!!saving[a.id]}
                                className="btn small danger"
                                title="Cancel appointment"
                              >
                                Cancel
                              </button>
      )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4" style={{ textAlign: "center" }}>
                          <span className="empty-state">
                            No appointments found. Share your availability! ✨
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
