import React, { useEffect, useMemo, useState } from "react";
import Layout from "../../components/Layout";
import { Api } from "../../api/api";
import "../../styles/FollowUpsPage.css";
import { createLogger } from "../../utils/logger";

const log = createLogger("FollowUpsPage");

const INITIAL_FORM = {
  date: new Date().toISOString().slice(0, 10),
  patient_response: "",
  doctor_observation: "",
  next_plan: "",
  prescription: "",
};

export default function FollowUpsPage() {
  const [patients, setPatients] = useState([]);
  const [caseSheets, setCaseSheets] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [selectedCaseSheetId, setSelectedCaseSheetId] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);

  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingCaseSheets, setLoadingCaseSheets] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadPatients() {
      try {
        const data = await Api.listPatients();
        setPatients(Array.isArray(data) ? data : []);
      } catch (err) {
        log.error("Failed to load patients", err);
        setError("Unable to load patients.");
      } finally {
        setLoadingPatients(false);
      }
    }

    loadPatients();
  }, []);

  async function onSelectPatient(patientId) {
    setSelectedPatientId(String(patientId));
    setSelectedCaseSheetId("");
    setCaseSheets([]);
    setFollowUps([]);
    setPrescriptions([]);
    setError(null);
    setSuccess("");
    setLoadingCaseSheets(true);

    try {
      const data = await Api.listCaseSheetsByPatient(patientId);
      setCaseSheets(Array.isArray(data) ? data : []);
    } catch (err) {
      log.error("Failed to load case sheets", err);
      setError("Unable to load case sheets for selected patient.");
    } finally {
      setLoadingCaseSheets(false);
    }
  }

  async function onSelectCaseSheet(caseSheetId) {
    setSelectedCaseSheetId(String(caseSheetId));
    setError(null);
    setSuccess("");
    setLoadingDetails(true);

    try {
      const [details, fu] = await Promise.all([
        Api.getCaseSheetById(caseSheetId),
        Api.listFollowUps(caseSheetId),
      ]);

      setFollowUps(Array.isArray(fu) ? fu : []);

      const allPrescriptions = (details?.complaints || [])
        .flatMap((c) => c.prescriptions || [])
        .filter((p) => p?.id);

      const unique = [];
      const seen = new Set();
      for (const p of allPrescriptions) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          unique.push(p);
        }
      }
      setPrescriptions(unique);
    } catch (err) {
      log.error("Failed to load case details", err);
      setError("Unable to load follow-up context for selected case sheet.");
      setFollowUps([]);
      setPrescriptions([]);
    } finally {
      setLoadingDetails(false);
    }
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedCaseSheetId) return;
    setSaving(true);
    setError(null);
    setSuccess("");

    try {
      const payload = {
        ...form,
        prescription: form.prescription || null,
      };
      await Api.addFollowUp(selectedCaseSheetId, payload);
      setSuccess("Follow-up saved successfully.");
      setForm((prev) => ({
        ...INITIAL_FORM,
        date: prev.date || INITIAL_FORM.date,
      }));
      await onSelectCaseSheet(selectedCaseSheetId);
    } catch (err) {
      log.error("Failed to save follow-up", err);
      setError(
        err?.data?.error ||
          err?.data?.detail ||
          err?.message ||
          "Failed to save follow-up."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedPatient = useMemo(
    () => patients.find((p) => String(p.id) === selectedPatientId),
    [patients, selectedPatientId]
  );

  return (
    <Layout>
      <div className="followup-page-container">
        <div className="followup-page-header">
          <h2>Follow-Up Notes</h2>
          <p className="followup-subtitle">
            Record follow-up outcomes and link them to previous prescriptions.
          </p>
        </div>

        <div className="followup-card">
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <div className="followup-grid">
            <div className="form-group">
              <label className="form-label">Patient</label>
              <select
                className="form-input"
                value={selectedPatientId}
                onChange={(e) => onSelectPatient(e.target.value)}
                disabled={loadingPatients}
              >
                <option value="">Select patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || `Patient #${p.id}`} (ID: {p.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Case Sheet</label>
              <select
                className="form-input"
                value={selectedCaseSheetId}
                onChange={(e) => onSelectCaseSheet(e.target.value)}
                disabled={!selectedPatientId || loadingCaseSheets}
              >
                <option value="">Select case sheet</option>
                {caseSheets.map((c) => (
                  <option key={c.id} value={c.id}>
                    Case #{c.id} - {new Date(c.visit_date).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedPatient && (
            <div className="patient-pill">
              Selected: {selectedPatient.name || "Unnamed"} (ID: {selectedPatient.id})
            </div>
          )}

          <form onSubmit={handleSubmit} className="followup-form">
            <div className="followup-grid">
              <div className="form-group">
                <label className="form-label">Follow-Up Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={form.date}
                  onChange={(e) => updateField("date", e.target.value)}
                  required
                  disabled={!selectedCaseSheetId || loadingDetails}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Linked Prescription</label>
                <select
                  className="form-input"
                  value={form.prescription}
                  onChange={(e) => updateField("prescription", e.target.value)}
                  disabled={!selectedCaseSheetId || loadingDetails}
                >
                  <option value="">None</option>
                  {prescriptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.prescription_text || `Prescription #${p.id}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Patient Response</label>
              <textarea
                className="form-textarea"
                value={form.patient_response}
                onChange={(e) => updateField("patient_response", e.target.value)}
                required
                disabled={!selectedCaseSheetId || loadingDetails}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Doctor Observation</label>
              <textarea
                className="form-textarea"
                value={form.doctor_observation}
                onChange={(e) => updateField("doctor_observation", e.target.value)}
                disabled={!selectedCaseSheetId || loadingDetails}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Next Plan</label>
              <textarea
                className="form-textarea"
                value={form.next_plan}
                onChange={(e) => updateField("next_plan", e.target.value)}
                disabled={!selectedCaseSheetId || loadingDetails}
              />
            </div>

            <div className="form-footer">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!selectedCaseSheetId || saving || loadingDetails}
              >
                {saving ? "Saving..." : "Save Follow-Up"}
              </button>
            </div>
          </form>

          <div className="history-block">
            <h3>Follow-Up History</h3>
            {loadingDetails ? (
              <p>Loading follow-up history...</p>
            ) : followUps.length === 0 ? (
              <p>No follow-ups recorded for this case sheet.</p>
            ) : (
              <div className="history-list">
                {followUps.map((f) => (
                  <article className="history-item" key={f.id}>
                    <div className="history-head">
                      <strong>{new Date(f.date).toLocaleDateString()}</strong>
                      <span>FU #{f.id}</span>
                    </div>
                    <p><strong>Patient:</strong> {f.patient_response || "-"}</p>
                    <p><strong>Observation:</strong> {f.doctor_observation || "-"}</p>
                    <p><strong>Plan:</strong> {f.next_plan || "-"}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
