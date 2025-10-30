import React from 'react'
import AvailabilityIndicator from './AvailabilityIndicator'
import ContactDoctorButton from './ContactDoctorButton'

export default function DoctorCard({ doctor }){
  return (
    <div className="card">
      <h3>Dr. {doctor.first_name} {doctor.last_name}</h3>
      <p style={{color:'#6b7280'}}>{doctor.speciality || 'General'}</p>
      <p>{doctor.bio}</p>
      <div style={{display:'flex', gap:8, alignItems:'center'}}>
        <AvailabilityIndicator availabilities={doctor.availabilities} />
        <ContactDoctorButton whatsappUrl={doctor.whatsapp} />
      </div>
    </div>
  )
}