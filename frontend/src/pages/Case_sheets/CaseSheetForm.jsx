import React, { useEffect, useRef, useState } from "react"
import { Api } from "../../api/api"
import Layout from "../../components/Layout"
import ScribblePad from "../../components/ScribblePad"
import VoiceDictation from "../../components/voice/VoiceDictation"
import { createLogger } from "../../utils/logger"

const log = createLogger("CaseSheetForm")

const INITIAL_FORM = (patientId) => ({
  patient_id: patientId ?? "",
  is_followup: false,
  clinical_notes: "",
})

const NOTE_MODES = [
  { value: "typed", label: "Free-style typing" },
  { value: "scribble", label: "Scribble" },
]

export default function CaseSheetForm({ patientId, onSaved }) {
  const [form, setForm] = useState(() => INITIAL_FORM(patientId))
  const [noteMode, setNoteMode] = useState("typed")
  const [hasScribble, setHasScribble] = useState(false)
  const [scribbleKey, setScribbleKey] = useState(0)
  const canvasRef = useRef(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [interimText, setInterimText] = useState("");
  

  // Keep form in sync if patientId prop changes
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      patient_id: patientId ?? "",
    }))
  }, [patientId])

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function changeNoteMode(mode) {
    setNoteMode(mode)
    setHasScribble(false)
    setScribbleKey((k) => k + 1)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      let payload
      if (noteMode === "scribble") {
        const blob = await new Promise((resolve) =>
          canvasRef.current.toBlob(resolve, "image/png")
        )
        payload = new FormData()
        payload.append("note_mode", "scribble")
        payload.append("is_followup", form.is_followup)
        payload.append("scribble", blob, "scribble.png")
      } else {
        payload = { ...form, note_mode: "typed" }
      }

      const res = await Api.createCaseSheet(payload, form.patient_id)
      onSaved?.(res)

      window.alert("Case sheet saved successfully!")

      // Reset only on success
      setForm(INITIAL_FORM(patientId))
      setHasScribble(false)
      setScribbleKey((k) => k + 1)
    } catch (err) {
      log.error("Failed to save case sheet", err)
      setError(
    err?.data?.error ||
    err?.data?.detail ||
    err?.message ||
    "Failed to save case sheet"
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
        <h3>Case Sheet</h3>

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

        {/* Note Mode */}
        <div style={{ display: "flex", gap: 8 }}>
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

        {noteMode === "typed" && (
          <>
<VoiceDictation
              onFinalText={(text) =>
              setForm((prev) => ({
                ...prev,
                clinical_notes: prev.clinical_notes
                  ? prev.clinical_notes + " " + text
                  : text
              }))
            }

              onInterimText={(text) => setInterimText(text)}
              />

        {/* Clinical Notes */}
        <textarea
          className="input"
          style={{
            minHeight: 320,
            fontFamily: "monospace",
            lineHeight: 1.6,
          }}
          placeholder={`Write clinical notes freely...

Chief complaints:
History of present illness:
Past / Family / Personal history:
Mental & Physical generals:
Examination findings:
Diagnosis:
Plan / Prescription:
`}
          value={form.clinical_notes}
          onChange={(e) =>
            updateField("clinical_notes", e.target.value)
          }
          required={noteMode === "typed"}
        />
          </>
        )}

        {noteMode === "scribble" && (
          <ScribblePad
            key={scribbleKey}
            canvasRef={canvasRef}
            onChange={setHasScribble}
          />
        )}

        {interimText && (
  <div style={{ color: "#999", fontStyle: "italic" }}>
    {interimText}
  </div>
)}


        {/* Actions */}
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving || (noteMode === "scribble" && !hasScribble)}
        >
          {saving ? "Saving..." : "Save Case Sheet"}
        </button>
      </form>
    </Layout>
  )
}
