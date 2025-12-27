import React, { useEffect, useState } from 'react'
import { Api } from '../api/api'
import { useAuth } from '../contexts/AuthContext'

export default function AppointmentForm({ onCreated }){
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [form, setForm] = useState({ patient:'', doctor:'', scheduled_at:'', reason:'' })
  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value })
  const { user, logout } = useAuth();

  console.log("user name:", user?.name || "No user logged in");
  // include user in the form data
  form.patient = user?.id || form.patient; // Use user ID if available
  console.log("Submitting appointment form with data:", {form, user});
  useEffect(() => {
    Api.listDoctors().then(setDoctors)
  }, [])

  async function onSubmit(e){
    e.preventDefault()
    const created = await Api.createAppt(form)
    onCreated?.(created)
    setForm({ patient:'', doctor:'', scheduled_at:'', reason:'' })
  }
function getMinDateTime(selected) {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  const localNow = new Date(now.getTime() - offset * 60000)

  // Always block past dates by default
  let min = localNow

  if (selected) {
    const selectedDate = new Date(selected)

    // ✅ guard against invalid date
    if (!isNaN(selectedDate.getTime())) {
      const isToday =
        selectedDate.toDateString() === localNow.toDateString()

      if (!isToday) {
        selectedDate.setHours(0, 0, 0, 0)
        min = selectedDate
      }
    }
  }

  return min.toISOString().slice(0, 16)
}
const isPast =
  form.scheduled_at &&
  new Date(form.scheduled_at) < new Date()


  return (
    <div className="form-container">
    <form onSubmit={onSubmit} className="appointment-form">
      <h2 className="form-title">🩺 Create Appointment</h2>
{/* all are required fields */}
      <div>
        <label className="label">Doctor</label>
        <select
          name="doctor"
          className="input"
          value={form.doctor}
          onChange={onChange}
          required
        >
          <option value="">Select doctor</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              Dr. {d.first_name} {d.last_name} ({d.speciality || "General"})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label">Scheduled at</label>
        <input
          className="input"
          type="datetime-local"
          name="scheduled_at"
          value={form.scheduled_at}
          onChange={onChange}
          min={getMinDateTime(form.scheduled_at)}
          required
        />
      </div>
      {isPast && (
        <p style={{ color: 'red', fontSize: '14px', marginTop: '4px' }}>
          Please select the current time or a future time.
        </p>
      )}
     
      <div>
        <label className="label">Reason</label>
        <textarea
          className="input"
          name="reason"
          value={form.reason}
          onChange={onChange}
          required
        />
      </div>

      {/* attachments for prescriptions and reports */}

      <div>
        <label className="label">Attachments (optional)</label>
        <input
          className="input"
          type="file"
          name="attachments"
          multiple
          onChange={onChange}
        />
      </div>
      <br />

      <button className="btn-primary" type="submit">
        Create Appointment
      </button>
    </form>
  </div>
  )
}