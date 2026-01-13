import React from "react"

export default function ChiefComplaints({ form, setForm }) {

  function update(i, field, value) {
    const complaints = [...form.complaints]
    complaints[i][field] = value
    setForm({ ...form, complaints })
  }

  function add() {
    setForm({
      ...form,
      complaints: [...form.complaints, { complaint: "", duration: "", onset: "", progress: "" }]
    })
  }

  function remove(i) {
    const complaints = form.complaints.filter((_, idx) => idx !== i)
    setForm({ ...form, complaints })
  }

  return (
    <div>
      <h3>Chief Complaints</h3>

      {form.complaints.map((c, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr auto", gap: 8 }}>
          <input
            className="input"
            placeholder="Complaint"
            value={c.complaint}
            onChange={e => update(i, "complaint", e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Duration"
            value={c.duration}
            onChange={e => update(i, "duration", e.target.value)}
          />
          <input
            className="input"
            placeholder="Onset"
            value={c.onset}
            onChange={e => update(i, "onset", e.target.value)}
          />
          <input
            className="input"
            placeholder="Progress"
            value={c.progress}
            onChange={e => update(i, "progress", e.target.value)}
          />
          {form.complaints.length > 1 && (
            <button type="button" onClick={() => remove(i)}>✕</button>
          )}
        </div>
      ))}

      <button type="button" onClick={add} className="btn btn-sm">
        + Add Complaint
      </button>
    </div>
  )
}
