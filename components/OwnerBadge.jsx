"use client";

import React from "react";
import { isOwnerAccount } from "../lib/vicetagram-features";

export default function OwnerBadge({ user, compact = false }) {
  if (!isOwnerAccount(user)) return null;

  return (
    <span
      title="Creador y Dueño de Vicetagram"
      aria-label="Creador y Dueño de Vicetagram"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? "3px" : "5px",
        padding: compact ? "1px 6px" : "2px 8px",
        borderRadius: "999px",
        background: "linear-gradient(135deg, #1d4ed8 0%, #0f766e 100%)",
        color: "#ffffff",
        fontSize: compact ? "10px" : "11px",
        fontWeight: 700,
        letterSpacing: "0.02em",
        border: "1px solid rgba(255,255,255,0.25)",
        boxShadow: "0 2px 6px rgba(15, 23, 42, 0.18)",
        verticalAlign: "middle",
        userSelect: "none",
      }}
    >
      <span aria-hidden="true">🏅</span>
      <span>{compact ? "Dueño" : "Creador · Dueño"}</span>
    </span>
  );
}
