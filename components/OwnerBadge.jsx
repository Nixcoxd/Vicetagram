"use client";

import React from "react";
import { isOwnerAccount } from "../lib/vicetagram-features";

export default function OwnerBadge({ user, compact = false }) {
  if (!isOwnerAccount(user)) return null;

  return (
    <span
      className={`vice-owner-badge${compact ? " vice-owner-badge--compact" : ""}`}
      title="Creador oficial de Vicetagram"
      aria-label="Creador oficial de Vicetagram"
      role="img"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="vice-owner-badge__mark"
        focusable="false"
      >
        <path d="M12 1.8 14.6 4l3.4-.1 1.1 3.2 2.8 1.9-1 3.2 1 3.2-2.8 1.9-1.1 3.2-3.4-.1L12 22.2 9.4 20l-3.4.1-1.1-3.2-2.8-1.9 1-3.2-1-3.2 2.8-1.9L6 3.5l3.4.1L12 1.8Z" fill="currentColor" />
        <path d="m8 12.2 2.5 2.5 5.6-5.7" fill="none" stroke="#241707" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="8.9" fill="none" stroke="rgba(36,23,7,.55)" strokeWidth=".65" />
      </svg>
      {!compact && <span className="vice-owner-badge__label">CREADOR</span>}
    </span>
  );
}
