import React from 'react'
export default function ContactDoctorButton({ whatsappUrl, label='Contact via WhatsApp' }){
  if(!whatsappUrl) return null
  return (
    <a href={whatsappUrl} target="_blank" rel="noreferrer">
      <button className="btn btn-success">{label}</button>
    </a>
  )
}