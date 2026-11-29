"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  getInitials,
  loadRecentSearches,
  removeRecentSearchItem,
  saveRecentSearchItem,
} from "../lib/vicetagram-features";
import OwnerBadge from "./OwnerBadge";
import Icon from "./Icon";

export default function VicetagramSearchView({
  users = [],
  onCancel,
  onSelectUser,
  onSearchSubmit,
}) {
  const [query, setQuery] = useState("");
  const [recentItems, setRecentItems] = useState([]);
  const [showAllRecent, setShowAllRecent] = useState(false);

  useEffect(() => {
    setRecentItems(loadRecentSearches());
  }, []);

  const trimmed = query.trim().toLowerCase();

  const textSuggestions = useMemo(() => {
    if (!trimmed) return [];
    const matches = new Set();
    matches.add(query.trim());

    for (const u of users) {
      const uname = String(u.username || u.player_id || "");
      const dname = String(u.display_name || u.email || "");
      if (uname.toLowerCase().includes(trimmed)) matches.add(uname);
      if (dname.toLowerCase().includes(trimmed)) matches.add(dname);
    }
    for (const r of recentItems) {
      const text = String(r.query || r.username || "");
      if (text.toLowerCase().includes(trimmed)) matches.add(text);
    }
    return Array.from(matches).slice(0, 4);
  }, [trimmed, query, users, recentItems]);

  const userMatches = useMemo(() => {
    if (!trimmed) return [];
    return users.filter((u) => {
      const uname = String(u.username || u.player_id || "").toLowerCase();
      const dname = String(u.display_name || u.email || "").toLowerCase();
      const bio = String(u.bio || "").toLowerCase();
      return uname.includes(trimmed) || dname.includes(trimmed) || bio.includes(trimmed);
    });
  }, [trimmed, users]);

  const handlePickUser = (user) => {
    const handle = user.username || user.player_id || user.email || "usuario";
    const display = user.display_name || user.player_id || handle;
    const updated = saveRecentSearchItem({
      type: "user",
      id: `user:${String(handle).toLowerCase()}`,
      userId: user.id,
      username: handle,
      displayName: display,
      avatarUrl: user.avatar_url || "",
      subtitle:
        user.subtitle ||
        (user.followed_by ? `${display} · ${user.followed_by}` : display),
    });
    setRecentItems(updated);
    onSelectUser?.(user);
  };

  const handlePickSuggestion = (text) => {
    setQuery(text);
    const updated = saveRecentSearchItem({
      type: "query",
      id: `query:${text.toLowerCase()}`,
      query: text,
      subtitle: "Búsqueda reciente",
    });
    setRecentItems(updated);
    onSearchSubmit?.(text);
  };

  const handleDeleteRecent = (id) => {
    setRecentItems(removeRecentSearchItem(id));
  };

  const visibleRecent = showAllRecent ? recentItems : recentItems.slice(0, 8);

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        color: "#0f172a",
        border: "1px solid #e2e8f0",
        borderRadius: "16px",
        padding: "14px",
        width: "100%",
        minWidth: 0,
        maxWidth: "100%",
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            backgroundColor: "#f1f5f9",
            borderRadius: "12px",
            padding: "8px 12px",
          }}
        >
          <Icon name="search" size={18} strokeWidth={2} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar"
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              background: "transparent",
              color: "#0f172a",
              fontSize: "15px",
            }}
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "999px",
                border: "none",
                backgroundColor: "#cbd5e1",
                color: "#0f172a",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onCancel}
          style={{
            background: "transparent",
            border: "none",
            color: "#0f172a",
            fontWeight: 600,
            fontSize: "14px",
            cursor: "pointer",
            padding: "6px 4px",
          }}
        >
          Cancelar
        </button>
      </div>

      {!trimmed ? (
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "10px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#0f172a" }}>
              Recientes
            </h3>
            {recentItems.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAllRecent((prev) => !prev)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#2563eb",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                {showAllRecent ? "Ver menos" : "Ver todo"}
              </button>
            )}
          </div>

          {visibleRecent.length === 0 ? (
            <p style={{ margin: "12px 0", fontSize: "13px", color: "#64748b" }}>
              No hay búsquedas recientes todavía.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {visibleRecent.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "6px 4px",
                    borderRadius: "10px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      item.type === "user"
                        ? handlePickUser({
                            id: item.userId,
                            username: item.username,
                            player_id: item.username,
                            display_name: item.displayName,
                            avatar_url: item.avatarUrl,
                          })
                        : handlePickSuggestion(item.query)
                    }
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      background: "transparent",
                      border: "none",
                      textAlign: "left",
                      cursor: "pointer",
                      padding: 0,
                      color: "#0f172a",
                    }}
                  >
                    {item.avatarUrl ? (
                      <img
                        src={item.avatarUrl}
                        alt={item.username || item.query}
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "999px",
                          objectFit: "cover",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "999px",
                          backgroundColor: "#e2e8f0",
                          color: "#0f172a",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 700,
                          fontSize: "14px",
                          flexShrink: 0,
                        }}
                      >
                        {item.type === "user" ? getInitials(item.username) : <Icon name="search" size={18} />}
                      </div>
                    )}

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 700, fontSize: "14px" }}>
                          {item.type === "user" ? item.username : item.query}
                        </span>
                        {item.type === "user" && <OwnerBadge user={{ username: item.username }} compact />}
                      </div>
                      {item.subtitle && (
                        <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteRecent(item.id)}
                    aria-label={`Eliminar ${item.username || item.query} de recientes`}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#64748b",
                      fontSize: "16px",
                      cursor: "pointer",
                      padding: "4px 8px",
                    }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {textSuggestions.map((sug) => (
            <button
              key={`sug-${sug}`}
              type="button"
              onClick={() => handlePickSuggestion(sug)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                background: "transparent",
                border: "none",
                textAlign: "left",
                cursor: "pointer",
                padding: "4px",
                color: "#0f172a",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "999px",
                  border: "1px solid #cbd5e1",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "15px",
                  flexShrink: 0,
                }}
              >
                <Icon name="search" size={17} />
              </span>
              <span style={{ fontWeight: 600, fontSize: "14px" }}>{sug}</span>
            </button>
          ))}

          {userMatches.map((u) => {
            const handle = u.username || u.player_id || u.email || "usuario";
            const display = u.display_name || u.player_id || "";
            return (
              <button
                key={u.id || handle}
                type="button"
                onClick={() => handlePickUser(u)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  background: "transparent",
                  border: "none",
                  textAlign: "left",
                  cursor: "pointer",
                  padding: "4px",
                  color: "#0f172a",
                }}
              >
                {u.avatar_url ? (
                  <img
                    src={u.avatar_url}
                    alt={handle}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "999px",
                      objectFit: "cover",
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "999px",
                      backgroundColor: "#dbeafe",
                      color: "#1e3a8a",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "14px",
                      flexShrink: 0,
                    }}
                  >
                    {getInitials(display || handle)}
                  </div>
                )}

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 700, fontSize: "14px" }}>{handle}</span>
                    <OwnerBadge user={u} compact />
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                    {display}
                    {u.followed_by ? ` · ${u.followed_by}` : ""}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
