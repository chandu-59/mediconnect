import React from 'react'
export default function AvailabilityIndicator({ availabilities }){
  const now = new Date()
  const weekday = (now.getDay()+6)%7 // Convert Sun=0 to Sun=6, Mon=0
  const current = now.toTimeString().slice(0,5)
  const today = (availabilities||[]).filter(a => a.weekday === weekday && a.is_active)
  const isAvailable = today.some(a => a.start_time <= current && a.end_time >= current)
  return <span className={`badge ${isAvailable? 'green':''}`}>{isAvailable? 'Available now' : 'Not available'}</span>
}