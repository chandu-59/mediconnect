import React, { useState } from "react";
import ModalCard from "./Modalcard";

export default function CaseSheetItem({ caseSheet }) {
  const [open, setOpen] = useState(false);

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

          <button
            className="btn btn-xs"
            onClick={() => setOpen(true)}
          >
            View Notes
          </button>
        </div>
      </div>

      {/* Modal Window */}
      {open && (
        <ModalCard
          title="Clinical Notes"
          onClose={() => setOpen(false)}
        >
          <p
            style={{
              fontSize: 14,
              lineHeight: 1.6,
              whiteSpace: "pre-line",
              color: "#374151"
            }}
          >
            {caseSheet.clinical_notes || "No clinical notes recorded"}
          </p>
        </ModalCard>
      )}
    </>
  );
}
