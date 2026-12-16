import React from "react";
import StockGroupSummary from "./StockGroupSummary";

export default function StockGroupSummaryPage() {
  return (
    <div
      style={{
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
        padding: "16px 18px",
        backgroundColor: "#111827",
        border: "1px solid #1f2937",
        borderRadius: "12px",
        color: "#f9fafb",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ marginBottom: "18px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "700", margin: "0 0 4px" }}>
          📊 Stock Group Summary
        </h1>
        <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
          Kallingal Timbers &amp; Furniture • Closing stock valuation by Stock Group
        </p>
      </div>
      <StockGroupSummary />
    </div>
  );
}
