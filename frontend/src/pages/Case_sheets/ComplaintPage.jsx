import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../../components/Layout";
import ScribblePad from "../../components/ScribblePad";
import VoiceDictation from "../../components/voice/VoiceDictation";
import { Api } from "../../api/api";
import "../../styles/ComplaintPage.css";
import { createLogger } from "../../utils/logger";

const log = createLogger("ComplaintPage");

const NOTE_MODES = [
  { value: "typed", label: "Free-style typing" },
  { value: "scribble", label: "Scribble" },
];

export const INITIAL_FORM = (patientId) => ({
  patient_id: patientId ?? "",
  appointment_id: "",
  complaint: "",
  is_followup: false,
  visit_summary: "",
});

const EMPTY_PRESCRIPTION = {
  prescription_text: "",
};

export default function ComplaintPage() {
  const { patientId } = useParams();

  const [form, setForm] = useState(() => INITIAL_FORM(patientId));
  const [appointments, setAppointments] = useState([]);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceNoteFile, setVoiceNoteFile] = useState(null);
  const [dictationResetKey, setDictationResetKey] = useState(0);
  const [prescriptions, setPrescriptions] = useState([{ ...EMPTY_PRESCRIPTION }]);
  const [noteMode, setNoteMode] = useState("typed");
  const [hasScribble, setHasScribble] = useState(false);
  const [scribbleKey, setScribbleKey] = useState(0);
  const canvasRef = useRef(null);

  const [openDropdown, setOpenDropdown] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState("");
  const dropdownRef = useRef(null);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const updatePrescription = (index, field, value) => {
    setPrescriptions((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  };

  const addPrescriptionRow = () => {
    setPrescriptions((prev) => [...prev, { ...EMPTY_PRESCRIPTION }]);
  };

  const removePrescriptionRow = (index) => {
    setPrescriptions((prev) =>
      prev.length === 1 ? prev : prev.filter((_, i) => i !== index)
    );
  };

  const changeNoteMode = (mode) => {
    setNoteMode(mode);
    setHasScribble(false);
    setScribbleKey((k) => k + 1);
  };

  const resetForm = () => {
    setForm(INITIAL_FORM(patientId));
    setSelectedLabel("");
    setOpenDropdown(false);
    setVoiceNoteFile(null);
    setDictationResetKey((k) => k + 1);
    setInterimText("");
    setPrescriptions([{ ...EMPTY_PRESCRIPTION }]);
    setError(null);
    changeNoteMode("typed");
  };

  useEffect(() => {
    async function loadAppointments() {
      try {
        const data = await Api.listAppts();
        const approved = data.filter(
          (appt) => appt.patient === Number(patientId) && appt.status === "approved"
        );
        setAppointments(approved);
        setOpenDropdown(false);
      } catch (err) {
        log.error("Failed to fetch appointments", err);
        setError("Unable to load appointments. Please refresh the page.");
      } finally {
        setLoadingAppts(false);
      }
    }

    if (patientId) loadAppointments();
  }, [patientId]);

  useEffect(() => {
    function onClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdown(false);
      }
    }

    function onEscape(e) {
      if (e.key === "Escape") setOpenDropdown(false);
    }

    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const payload = new FormData();
      payload.append("complaint", form.complaint);
      payload.append("visit_summary", noteMode === "typed" ? form.visit_summary : "");
      payload.append("is_followup", form.is_followup);
      payload.append("appointment_id", form.appointment_id);
      payload.append("note_mode", noteMode);
      if (noteMode === "scribble") {
        const blob = await new Promise((resolve) =>
          canvasRef.current.toBlob(resolve, "image/png")
        );
        payload.append("scribble", blob, "scribble.png");
      } else if (voiceNoteFile) {
        payload.append("voice_note", voiceNoteFile);
      }

      const createdComplaint = await Api.createChiefComplaint(payload, form.patient_id);

      const validPrescriptions = prescriptions
        .map((p) => ({ ...p, prescription_text: p.prescription_text.trim() }))
        .filter((p) => p.prescription_text.length > 0);

      if (validPrescriptions.length > 0) {
        await Promise.all(
          validPrescriptions.map((p) => Api.createPrescription(createdComplaint.id, p))
        );
      }

      setSuccess(true);
      resetForm();
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      log.error("Failed to save complaint", err);
      setError(
        err?.data?.error ||
          err?.data?.detail ||
          err?.message ||
          "Failed to save complaint. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  const hasSummary =
    noteMode === "scribble" ? hasScribble : form.visit_summary.trim().length > 0;

  const isFormValid = form.complaint && hasSummary && !loadingAppts;

  const selectedAppointment = useMemo(
    () => appointments.find((appt) => appt.id === Number(form.appointment_id)) || null,
    [appointments, form.appointment_id]
  );

  const completedRequiredCount = useMemo(() => {
    const parts = [Boolean(form.complaint), hasSummary];
    return parts.filter(Boolean).length;
  }, [form.complaint, hasSummary]);

  const validPrescriptionCount = useMemo(
    () => prescriptions.filter((p) => p.prescription_text.trim().length > 0).length,
    [prescriptions]
  );

  return (
    <Layout>
      <div className="complaint-page-container">
        <div className="complaint-page-header">
          <div>
            <h2>New Patient Complaint</h2>
            <p className="subtitle">
              Record visit details, clinical notes, and prescriptions.
            </p>
          </div>
          <div className="header-progress" aria-label="Form progress">
            <span className="header-progress-label">
              Required fields completed: {completedRequiredCount}/2
            </span>
            <div className="header-progress-track" aria-hidden="true">
              <div
                className="header-progress-bar"
                style={{ width: `${(completedRequiredCount / 2) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="complaint-form">
          {success && (
            <div className="alert alert-success" role="status" aria-live="polite">
              <svg className="alert-icon" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Complaint saved successfully.</span>
            </div>
          )}

          {error && (
            <div className="alert alert-error" role="alert" aria-live="assertive">
              <svg className="alert-icon" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <div className="top-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="patient-id">
                Patient ID
                <span className="label-badge">Read-only</span>
              </label>
              <input id="patient-id" className="form-input" type="text" value={form.patient_id} disabled />
            </div>

            <div className="form-group" ref={dropdownRef}>
              <label className="form-label">
                Appointment
                <span className="required">*</span>
              </label>

              {loadingAppts ? (
                <div className="loading-state">
                  <div className="spinner" />
                  <span>Loading approved appointments...</span>
                </div>
              ) : appointments.length === 0 ? (
                <div className="empty-state compact">
                  <svg className="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <p>No approved appointments found for this patient.</p>
                </div>
              ) : (
                <div className="dropdown">
                  <button
                    type="button"
                    className={`dropdown-trigger ${form.appointment_id ? "has-value" : ""}`}
                    onClick={() => setOpenDropdown((v) => !v)}
                    aria-expanded={openDropdown}
                    aria-haspopup="listbox"
                  >
                    <span className="dropdown-trigger-text">
                      {selectedLabel || "Select an approved appointment"}
                    </span>
                    <svg className={`dropdown-arrow ${openDropdown ? "open" : ""}`} viewBox="0 0 20 20" fill="currentColor">
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {openDropdown && (
                    <div className="complaint-dropdown-menu" role="listbox">
                      {appointments.map((appt) => {
                        const date = new Date(appt.scheduled_at);
                        const formattedDate = date.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                        const formattedTime = date.toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        });
                        const label = `${formattedDate} at ${formattedTime} - ${appt.reason || "Consultation"}`;

                        return (
                          <button
                            type="button"
                            key={appt.id}
                            className={`dropdown-item ${Number(form.appointment_id) === appt.id ? "selected" : ""}`}
                            onClick={() => {
                              updateField("appointment_id", appt.id);
                              updateField("complaint", appt.reason || "Consultation");
                              setSelectedLabel(label);
                              setOpenDropdown(false);
                            }}
                          >
                            <span className="dropdown-item-primary">
                              {formattedDate} at {formattedTime}
                            </span>
                            <span className="dropdown-item-secondary">
                              {appt.reason || "Consultation"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {selectedAppointment && (
                <p className="form-support-text">
                  Complaint will be saved as: "{selectedAppointment.reason || "Consultation"}"
                </p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                className="checkbox-input"
                checked={form.is_followup}
                onChange={(e) => updateField("is_followup", e.target.checked)}
              />
              <span className="checkbox-text">
                <strong>Follow-up Visit</strong>
                <span className="checkbox-description">
                  Mark if this visit follows a previous consultation.
                </span>
              </span>
            </label>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="visit-summary">
              Visit Summary and Clinical Notes
              <span className="required">*</span>
            </label>

            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              {NOTE_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className={noteMode === mode.value ? "btn btn-primary" : "btn"}
                  onClick={() => changeNoteMode(mode.value)}
                  aria-pressed={noteMode === mode.value}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {noteMode === "typed" ? (
              <>
            <VoiceDictation
              onFinalText={(text) =>
                setForm((prev) => ({
                  ...prev,
                  visit_summary: prev.visit_summary ? `${prev.visit_summary} ${text}` : text,
                }))
              }
              onInterimText={(text) => setInterimText(text)}
              onAudioCaptured={(file) => setVoiceNoteFile(file)}
              resetKey={dictationResetKey}
            />

            <div className="voice-textarea-wrapper">
              <textarea
                id="visit-summary"
                className="form-textarea"
                value={form.visit_summary}
                onChange={(e) => updateField("visit_summary", e.target.value)}
                placeholder="Include symptoms, findings, diagnosis notes, and next plan."
                required
              />
              {interimText && <div className="interim-preview">{interimText}</div>}
            </div>

            <div className="form-hint">
              <span className="char-count">{form.visit_summary.length} characters</span>
              {voiceNoteFile && <span className="char-count">Voice note: {voiceNoteFile.name}</span>}
            </div>
              </>
            ) : (
              <ScribblePad
                key={scribbleKey}
                canvasRef={canvasRef}
                onChange={setHasScribble}
              />
            )}
          </div>

          <div className="prescriptions-section">
            <div className="prescriptions-header">
              <h3>Prescriptions</h3>
              <span className="prescription-meta">
                {validPrescriptionCount} filled / {prescriptions.length} total
              </span>
              <button type="button" className="btn btn-primary" onClick={addPrescriptionRow}>
                Add Prescription
              </button>
            </div>

            <div className="prescriptions-list">
              {prescriptions.map((p, index) => (
                <div key={index} className="prescription-row">
                  <span className="prescription-index">#{index + 1}</span>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Medicine, dosage, frequency, duration"
                    value={p.prescription_text}
                    onChange={(e) => updatePrescription(index, "prescription_text", e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => removePrescriptionRow(index)}
                    disabled={prescriptions.length === 1}
                    aria-label={`Remove prescription ${index + 1}`}
                  >
                    <svg viewBox="0 0 20 20" fill="currentColor" className="btn-icon">
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM5.293 7.293a1 1 0 011.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="form-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (window.confirm("Are you sure you want to clear this form?")) {
                  resetForm();
                }
              }}
              disabled={saving}
            >
              Clear Form
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || !isFormValid}>
              {saving ? (
                <>
                  <div className="btn-spinner" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <svg className="btn-icon" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V6h5a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h5v5.586l-1.293-1.293zM9 4a1 1 0 012 0v2H9V4z" />
                  </svg>
                  <span>Save Complaint</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
