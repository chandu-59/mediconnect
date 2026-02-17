import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Layout from "../../components/Layout";
import VoiceDictation from "../../components/voice/VoiceDictation";
import { Api } from "../../api/api";
import "../../styles/ComplaintPage.css";

/* -------------------- INITIAL STATE -------------------- */

export const INITIAL_FORM = (patientId) => ({
  patient_id: patientId ?? "",
  appointment_id: "",
  is_followup: false,
  visit_summary: "",
});

/* -------------------- COMPONENT -------------------- */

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


  /* Dropdown state */
  const [openDropdown, setOpenDropdown] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState("");

  /* -------------------- HELPERS -------------------- */

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null); // Clear error on user input
  };

  /* -------------------- LOAD APPOINTMENTS -------------------- */

  useEffect(() => {
    async function loadAppointments() {
      try {
        const data = await Api.listAppts();

        const approved = data.filter(
          (appt) =>
            appt.patient === Number(patientId) &&
            appt.status === "approved"
        );

        setAppointments(approved);
        setOpenDropdown(false);
      } catch (err) {
        console.error("Failed to fetch appointments", err);
        setError("Unable to load appointments. Please refresh the page.");
      } finally {
        setLoadingAppts(false);
      }
    }

    if (patientId) loadAppointments();
  }, [patientId]);

  /* -------------------- SUBMIT -------------------- */

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const payload = new FormData();
      payload.append("visit_summary", form.visit_summary);
      if (voiceNoteFile) {
        payload.append("voice_note", voiceNoteFile);
      }

      await Api.createChiefComplaint(payload, form.patient_id);
      setSuccess(true);
      setForm(INITIAL_FORM(patientId));
      setSelectedLabel("");
      setVoiceNoteFile(null);
      
      // Auto-hide success message after 5 seconds
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error("Failed to save complaint", err);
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

  /* -------------------- VALIDATION -------------------- */

  const isFormValid = 
    form.appointment_id && 
    form.visit_summary.trim().length > 0 && 
    !loadingAppts;

  /* -------------------- RENDER -------------------- */

  return (
    <Layout>
      <div className="complaint-page-container">
        <div className="complaint-page-header">
          <h2>New Patient Complaint</h2>
          <p className="subtitle">Record visit details and clinical notes</p>
        </div>

        <form onSubmit={handleSubmit} className="complaint-form">
          {/* Success Message */}
          {success && (
            <div className="alert alert-success">
              <svg className="alert-icon" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <span>Complaint saved successfully!</span>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="alert alert-error">
              <svg className="alert-icon" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293z" clipRule="evenodd" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <div className="form-section">
            <div className="form-group">
              <label className="form-label">
                Patient ID
                <span className="label-badge">Read-only</span>
              </label>
              <input
                className="form-input"
                type="text"
                value={form.patient_id}
                disabled
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Appointment
                <span className="required">*</span>
              </label>
              
              {loadingAppts ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <span>Loading appointments...</span>
                </div>
              ) : appointments.length === 0 ? (
                <div className="empty-state">
                  <svg className="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p>No approved appointments found for this patient.</p>
                </div>
              ) : (
                <div className="dropdown">
                  <button
                    type="button"
                    className={`dropdown-trigger ${form.appointment_id ? 'has-value' : ''}`}
                    onClick={() => setOpenDropdown((v) => !v)}
                  >
                    <span className="dropdown-trigger-text">
                      {selectedLabel || "Select an appointment"}
                    </span>
                    <svg 
                      className={`dropdown-arrow ${openDropdown ? 'open' : ''}`} 
                      viewBox="0 0 20 20" 
                      fill="currentColor"
                    >
                      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>

                 {openDropdown && (
                    <div className="complaint-dropdown-menu">


                      {appointments.map((appt) => {
                        const date = new Date(appt.scheduled_at);
                        const formattedDate = date.toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric', 
                          year: 'numeric' 
                        });
                        const formattedTime = date.toLocaleTimeString('en-US', { 
                          hour: 'numeric', 
                          minute: '2-digit' 
                        });
                        
                        return (
                          <div
                            key={appt.id}
                            className={`dropdown-item ${form.appointment_id === appt.id ? 'selected' : ''}`}
                            onClick={() => {
                              updateField("complaint", appt.reason || "Consultation");
                              setSelectedLabel(
                                `${formattedDate} at ${formattedTime} — ${appt.reason || "Consultation"}`
                              );
                              setOpenDropdown(false);
                            }}
                          >
                            <div className="dropdown-item-primary">
                              {formattedDate} at {formattedTime}
                            </div>
                            <div className="dropdown-item-secondary">
                              {appt.reason || "Consultation"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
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
                  <span className="checkbox-description">This is a follow-up to a previous consultation</span>
                </span>
              </label>
            </div>

            <div className="form-group">
              <label className="form-label">
                Visit Summary & Clinical Notes
                <span className="required">*</span>
              </label>

              <VoiceDictation
              onFinalText={(text) =>
                setForm((prev) => ({
                  ...prev,
                  visit_summary: prev.visit_summary
                    ? prev.visit_summary + " " + text
                    : text
                }))
              }
              onInterimText={(text) => setInterimText(text)}
              onAudioCaptured={(file) => setVoiceNoteFile(file)}
              />


              <div className="voice-textarea-wrapper">
                <textarea
                  className="form-textarea"
                  value={form.visit_summary}
                  onChange={(e) => updateField("visit_summary", e.target.value)}
                  required
                />

                {interimText && (
                  <div className="interim-preview">
                    {interimText}
                  </div>
                )}
              </div>

              <div className="form-hint">
                {form.visit_summary.length > 0 && (
                  <span className="char-count">{form.visit_summary.length} characters</span>
                )}
                {voiceNoteFile && (
                  <span className="char-count">Voice note attached: {voiceNoteFile.name}</span>
                )}
              </div>
            </div>
          </div>

          <div className="form-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (window.confirm("Are you sure you want to clear this form?")) {
                  setForm(INITIAL_FORM(patientId));
                  setSelectedLabel("");
                  setVoiceNoteFile(null);
                  setError(null);
                }
              }}
              disabled={saving}
            >
              Clear Form
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !isFormValid}
            >
              {saving ? (
                <>
                  <div className="btn-spinner"></div>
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
