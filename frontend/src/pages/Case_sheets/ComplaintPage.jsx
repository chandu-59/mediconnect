import { useParams } from "react-router-dom";
import  { useState } from "react";
import Layout from "../../components/Layout";
import React from "react";
import { Api } from "../../api/api";

export const INITIAL_FORM = (patientId) => ({
  patient_id: patientId ?? "",
  reason: "General Consultation",
  is_followup: false,
  visit_summary: "",
})
export default function ComplaintPage() {
  const { patientId } = useParams();
  const [form, setForm] = useState(() => INITIAL_FORM(patientId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }
  const onSaved = null; // Optional callback after save
  
  // get the approved appointments of the patient id to link the complaint
  const getappointmentIds = async () => {
    try {
      const data = await Api.listAppts();
      //filter approved appointments for this patient
      const approvedAppts = data.filter(appt => appt.patient === parseInt(form.patient_id) && appt.status === 'approved');
      return approvedAppts;
    } catch (err) {
      console.error("Failed to fetch appointments", err);
    }
  };

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
  
      try {
        const res = await Api.createChiefComplaint(form, form.patient_id)
        onSaved?.(res)
  
        window.alert("Complaint saved successfully!")
  
        // Reset only on success
        setForm(INITIAL_FORM(patientId))
      } catch (err) {
        console.error("Failed to save Complaint", err)
        setError(
      err?.data?.error ||
      err?.data?.detail ||
      err?.message ||
      "Failed to save Complaint. Please try again."
    );
      } finally {
        setSaving(false)
      }
    }

  return (
    <Layout>
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ display: "grid", gap: 16 }}
      >
        <h3>Complaint</h3>

        {error && (
          <div className="error-text">
            {error}
          </div>
        )}

        {/* Patient ID */}
        <input
          className="input"
          type="text"
          placeholder="Patient ID"
          value={form.patient_id}
          onChange={(e) => updateField("patient_id", e.target.value)}
          required
          disabled={!!patientId} // lock if passed from parent
        />

        {/* Visit Context */}
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={form.is_followup}
            onChange={(e) =>
              updateField("is_followup", e.target.checked)
            }
          />
          Follow-up Visit
        </label>

        {/* Visit Notes */}
        <textarea
          className="input"
          style={{
            minHeight: 320,
            fontFamily: "monospace",
            lineHeight: 1.6,
          }}
          placeholder={`Write visit notes freely...

Visit Notes:
History of present illness:
Past / Family / Personal history:
Mental & Physical generals:
Examination findings:
Diagnosis:
Plan / Prescription:
`}
          value={form.visit_summary}
          onChange={(e) =>
            updateField("visit_summary", e.target.value)
          }
          required
        />

        {/* Actions */}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save the complaint"}
        </button>
      </form>
    </Layout>
  )
}
