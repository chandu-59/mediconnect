import React, { useState } from "react";
import ModalCard from "./ModalCard";

export default function CaseSheetItem({ caseSheet }) {
  const [open, setOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  const complaints = caseSheet?.complaints || [];

  return (
    <>
      {/* Timeline Item */}
      <div
        style={{
          borderLeft: "4px solid var(--primary-blue)",
          paddingLeft: 12,
          paddingTop: 8,
          paddingBottom: 8
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <div>
            <strong>Case Sheet</strong>
            <div style={{ fontSize: 13, color: "#6b7280" }}>
              {new Date(caseSheet.visit_date).toLocaleString()}
            </div>
          </div>

          <button className="btn btn-xs" onClick={() => setOpen(true)}>
            View Visits
          </button>
        </div>
      </div>

      {/* Visit List Modal */}
      {open && (
        <ModalCard title="Visits" onClose={() => setOpen(false)}>
          {complaints.length === 0 ? (
            <p style={{ fontSize: 14, color: "#6b7280" }}>
              No visits recorded
            </p>
          ) : (
            complaints.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedComplaint(item)}
                style={{
                  padding: 12,
                  marginBottom: 10,
                  border: "1px solid #e5e7eb",
                  borderRadius: 6,
                  cursor: "pointer",
                  background: "#f9fafb"
                }}
              >
                <div style={{ fontSize: 12, color: "#6b7280" }}>
                  {new Date(item.visit_at).toLocaleString()}
                </div>

                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 500,
                    color: "#111827",
                    marginTop: 4
                  }}
                >
                  {item.visit_summary ||
                    (item.note_mode === "scribble" ? "Handwritten scribble" : "No summary")}
                </div>
              </div>
            ))
          )}
        </ModalCard>
      )}

      {/* Visit Detail Modal */}
      {selectedComplaint && (
        <ModalCard
          title="Visit Details"
          onClose={() => setSelectedComplaint(null)}
        >
          <DetailRow label="Visit Date">
            {new Date(selectedComplaint.visit_at).toLocaleString()}
          </DetailRow>

          <DetailRow label="Complaint">
            {selectedComplaint.complaint || "—"}
          </DetailRow>

          <DetailRow label="Visit Summary">
            {selectedComplaint.visit_summary || "—"}
          </DetailRow>

          {selectedComplaint.scribble && (
            <DetailRow label="Scribble">
              <img
                src={selectedComplaint.scribble}
                alt="Handwritten visit notes"
                style={{
                  maxWidth: "100%",
                  border: "1px solid #e5e7eb",
                  borderRadius: 6,
                  background: "#fff"
                }}
              />
            </DetailRow>
          )}

          <DetailRow label="Prescriptions">
            {selectedComplaint.prescriptions?.length > 0 ? (
              <ul style={{ paddingLeft: 18 }}>
                {selectedComplaint.prescriptions.map((p, i) => (
                  <li key={i}>
                    {p.prescription_text || "Prescription item"}
                  </li>
                ))}
              </ul>
            ) : (
              "No prescriptions"
            )}
          </DetailRow>
        </ModalCard>
      )}
    </>
  );
}

/* Small helper component for clean UI */
function DetailRow({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          fontSize: 12,
          color: "#6b7280",
          marginBottom: 2
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 14, color: "#111827" }}>
        {children}
      </div>
    </div>
  );
}
