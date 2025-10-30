import React, { useEffect, useState } from 'react'
import { Api } from '../api/api'
import DoctorCard from './DoctorCard'

export default function DoctorList(){
  const [doctors, setDoctors] = useState([])
  const [q, setQ] = useState('')

  useEffect(() => {
    Api.listDoctors().then(setDoctors).catch(err => alert(err.message))
  }, [])

  const filtered = doctors.filter(d => {
    const s = `${d.first_name} ${d.last_name} ${d.speciality}`.toLowerCase()
    return s.includes(q.toLowerCase())
  })

  return (
    <div className="grid">
      <div className="card" style={{gridColumn:'1/-1'}}>
        <input className="input" placeholder="Search doctors by name or speciality" value={q} onChange={e=>setQ(e.target.value)} />
      </div>
      {filtered.map(d => <DoctorCard key={d.id} doctor={d} />)}
    </div>
  )
}