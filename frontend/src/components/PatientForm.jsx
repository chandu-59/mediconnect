import React, { useState } from 'react'
import { Api } from '../api/api'

export default function PatientForm({ onCreated }){
  const [form, setForm] = useState({ first_name:'', last_name:'', dob:'', phone:'', email:'', notes:'' })
  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value })

  async function onSubmit(e){
    e.preventDefault()
    const created = await Api.createPatient(form)
    onCreated?.(created)
    setForm({ first_name:'', last_name:'', dob:'', phone:'', email:'', notes:'' })
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{display:'grid', gap:12}}>
      <div>
        <label className="label">First name</label>
        <input className="input" name="first_name" value={form.first_name} onChange={onChange} required />
      </div>
      <div>
        <label className="label">Last name</label>
        <input className="input" name="last_name" value={form.last_name} onChange={onChange} required />
      </div>
      <div>
        <label className="label">Date of birth</label>
        <input className="input" type="date" name="dob" value={form.dob} onChange={onChange} />
      </div>
      <div>
        <label className="label">Phone</label>
        <input className="input" name="phone" value={form.phone} onChange={onChange} />
      </div>
      <div>
        <label className="label">Email</label>
        <input className="input" type="email" name="email" value={form.email} onChange={onChange} />
      </div>
      <div>
        <label className="label">Notes</label>
        <textarea className="input" name="notes" value={form.notes} onChange={onChange} />
      </div>
      <button className="btn btn-primary" type="submit">Save Patient</button>
    </form>
  )
}