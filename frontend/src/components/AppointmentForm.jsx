import React, { useEffect, useState } from 'react'
import { Api } from '../api/api'
import { useAuth } from '../contexts/AuthContext'

export default function AppointmentForm({ onCreated }){
  const [doctors, setDoctors] = useState([])
  const [form, setForm] = useState({ patient:'', doctor:'', scheduled_at:'', reason:'' })
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value })
  const { user } = useAuth();

  useEffect(() => {
    Api.listDoctors().then(setDoctors)
  }, [])

  const selectedDoctor = doctors.find((d) => Number(d.id) === Number(form.doctor))

  const availabilityText = (selectedDoctor?.availabilities || [])
    .filter((a) => a.is_active)
    .map((a) => `${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][a.weekday]} ${a.start_time?.slice(0, 5)}-${a.end_time?.slice(0, 5)}`)
    .join(", ")

  function isWithinDoctorAvailability() {
    if (!selectedDoctor || !form.scheduled_at) return true

    const toHM = (value) => (value ? value.slice(0, 5) : "")
    const dt = new Date(form.scheduled_at)
    if (Number.isNaN(dt.getTime())) return false

    const weekday = (dt.getDay() + 6) % 7
    const current = dt.toTimeString().slice(0, 5)
    const localDate = form.scheduled_at.split("T")[0]

    const overridesForDate = (selectedDoctor.day_availability_overrides || []).filter(
      (o) => o.date === localDate
    )

    if (overridesForDate.length > 0) {
      return overridesForDate.some(
        (o) => o.is_active && toHM(o.start_time) <= current && toHM(o.end_time) >= current
      )
    }

    const weeklySlots = (selectedDoctor.availabilities || []).filter((a) => a.is_active)
    return weeklySlots.some(
      (a) => Number(a.weekday) === weekday && toHM(a.start_time) <= current && toHM(a.end_time) >= current
    )
  }

  async function onSubmit(e){
    e.preventDefault()
    setSubmitError('')

    try {
      setSubmitting(true)
      const payload = { ...form, patient: user?.id || form.patient }
      const created = await Api.createAppt(payload)
      onCreated?.(created)
      setForm({ patient:'', doctor:'', scheduled_at:'', reason:'' })
    } catch (err) {
      setSubmitError(
        err?.data?.scheduled_at?.[0] ||
        err?.data?.non_field_errors?.[0] ||
        err?.message ||
        "Failed to create appointment."
      )
    } finally {
      setSubmitting(false)
    }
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
const violatesAvailability =
  form.doctor && form.scheduled_at && !isWithinDoctorAvailability()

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

      {selectedDoctor && (
        <p className="help-text" style={{ marginTop: 6 }}>
          Available: {availabilityText || "No active availability configured"}
        </p>
      )}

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
      {violatesAvailability && !isPast && (
        <p style={{ color: 'red', fontSize: '14px', marginTop: '4px' }}>
          Selected time looks unavailable for this doctor.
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

      <button className="btn-primary" type="submit" disabled={submitting || isPast}>
        {submitting ? "Creating..." : "Create Appointment"}
      </button>
      {submitError && (
        <p style={{ color: 'red', fontSize: '14px', marginTop: '8px' }}>{submitError}</p>
      )}
    </form>
  </div>
  )
}
