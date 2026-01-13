import React from "react"

/**
 * Default empty prescription object
 * Kept constant to avoid duplication and mutation bugs
 */
const EMPTY_REMEDY = {
  remedy: "",
  potency: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: ""
}

export default function Prescriptions({ form, setForm }) {
  /**
   * Defensive fallback:
   * - Prevents crashes if form is undefined during initial render
   */
  const prescriptions = form?.prescriptions?.length
    ? form.prescriptions
    : [{ ...EMPTY_REMEDY }]

  function update(index, field, value) {
    const updated = prescriptions.map((p, i) =>
      i === index ? { ...p, [field]: value } : p
    )

    setForm({
      ...form,
      prescriptions: updated
    })
  }

  function add() {
    setForm({
      ...form,
      prescriptions: [...prescriptions, { ...EMPTY_REMEDY }]
    })
  }

  function remove(index) {
    setForm({
      ...form,
      prescriptions: prescriptions.filter((_, i) => i !== index)
    })
  }

  return (
      <div>
        <h3>Prescription</h3>

        {prescriptions.map((p, i) => (
          <div
            key={i}
            className="card"
            style={{ display: "grid", gap: 8, marginBottom: 12 }}
          >
            <input
              className="input"
              placeholder="Remedy"
              value={p.remedy}
              onChange={e => update(i, "remedy", e.target.value)}
            />

            <input
              className="input"
              placeholder="Potency"
              value={p.potency}
              onChange={e => update(i, "potency", e.target.value)}
            />

            <input
              className="input"
              placeholder="Dosage"
              value={p.dosage}
              onChange={e => update(i, "dosage", e.target.value)}
            />

            <input
              className="input"
              placeholder="Frequency"
              value={p.frequency}
              onChange={e => update(i, "frequency", e.target.value)}
            />

            <input
              className="input"
              placeholder="Duration"
              value={p.duration}
              onChange={e => update(i, "duration", e.target.value)}
            />

            <textarea
              className="input"
              placeholder="Instructions"
              value={p.instructions}
              onChange={e => update(i, "instructions", e.target.value)}
            />

            {prescriptions.length > 1 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => remove(i)}
              >
                Remove
              </button>
            )}
          </div>
        ))}

        <button type="button" className="btn btn-sm" onClick={add}>
          + Add Remedy
        </button>
      </div>

  )
}
