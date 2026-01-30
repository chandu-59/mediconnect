import React from "react";
import PatientTimelineItem from "./PatientTimelineItem";

export default function Timeline({ patients }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {patients.map((patient) => (
        <PatientTimelineItem key={patient.id} patient={patient} />
      ))}
    </div>
  );
}
