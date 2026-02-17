import React, { useState } from "react";
import CaseSheetItem from "./CaseSheetItem";

export default function PatientTimelineItem({ patient }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card" style={{ padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}
      >
        <div>
          <strong>{patient.name || "-"}</strong>
          <div style={{ fontSize: 13, color: "#6b7280" }}>
            Name: {patient.name || "-"} 
            <br />
            ID: {patient.id}
          </div>
        </div>

        <button
          className="btn btn-sm"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Hide Cases" : "View Cases"}
        </button>
      </div>

      {expanded && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 12 }}>
          {patient.cases.length === 0 ? (
            <em>No case sheets available</em>
          ) : (
            patient.cases.map((caseSheet) => (
              <CaseSheetItem key={caseSheet.id} caseSheet={caseSheet} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
