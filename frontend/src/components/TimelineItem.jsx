import React, { useState } from "react";

export default function TimelineItem({ item }) {
  const [expanded, setExpanded] = useState(false);

  const isCase = item.type === "case_sheet";
  const isFollowUp = item.type === "followup";

  return (
    <div
      className="card"
      style={{
        borderLeft: isCase
          ? "4px solid var(--primary-blue)"
          : "4px solid var(--accent-green)",
        padding: 16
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
          <strong>
            {isCase ? "Case Sheet" : "Follow-up"}
          </strong>
          <div style={{ fontSize: 13, color: "#6b7280" }}>
            {new Date(item.date).toLocaleString()}
          </div>
        </div>

        <button
          className="btn btn-sm"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Hide" : "View"}
        </button>
      </div>

      <div style={{ marginTop: 10 }}>
        <p style={{ margin: 0 }}>
          {item.summary}
        </p>
      </div>

      {expanded && (
        <div
          style={{
            marginTop: 12,
            fontSize: 14,
            color: "#374151"
          }}
        >
          <em>Detailed view coming here (optional)</em>
        </div>
      )}
    </div>
  );
}
