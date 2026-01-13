import React from "react";
import TimelineItem from "./TimelineItem";

export default function Timeline({ items }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {items.map((item, index) => (
        <TimelineItem key={`${item.type}-${item.id}`} item={item} />
      ))}
    </div>
  );
}
