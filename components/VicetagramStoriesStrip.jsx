"use client";

import React from "react";
import { getFollowersWithActiveStories, getInitials } from "../lib/vicetagram-features";
import OwnerBadge from "./OwnerBadge";

export default function VicetagramStoriesStrip({
  currentUser,
  followers = [],
  stories = [],
  onAddOwnStory,
  onOpenStory,
}) {
  const activeFollowers = getFollowersWithActiveStories(followers, stories);
  const myLabel = currentUser?.username || currentUser?.player_id || "Tu historia";

  return (
    <section
      aria-label="Historias de seguidores"
      style={{
        backgroundColor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "14px",
        padding: "12px 14px",
        marginBottom: "14px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "14px",
          overflowX: "auto",
          paddingBottom: "4px",
        }}
      >
        <button
          type="button"
          onClick={onAddOwnStory}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "6px",
            minWidth: "74px",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            padding: 0,
            color: "#0f172a",
          }}
        >
          <div style={{ position: "relative", width: "62px", height: "62px" }}>
            {currentUser?.avatar_url ? (
              <img
                src={currentUser.avatar_url}
                alt={myLabel}
                style={{
                  width: "62px",
                  height: "62px",
                  borderRadius: "999px",
                  objectFit: "cover",
                  border: "2px solid #2563eb",
                }}
              />
            ) : (
              <div
                style={{
                  width: "62px",
                  height: "62px",
                  borderRadius: "999px",
                  background: "linear-gradient(135deg, #7e22ce 0%, #db2777 55%, #f97316 100%)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "18px",
                }}
              >
                {getInitials(myLabel)}
              </div>
            )}
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                right: "-2px",
                bottom: "-2px",
                width: "22px",
                height: "22px",
                borderRadius: "999px",
                backgroundColor: "#0f172a",
                color: "#ffffff",
                border: "2px solid #ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              +
            </span>
          </div>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#0f172a",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              maxWidth: "78px",
            }}
          >
            Tu historia
          </span>
          <OwnerBadge user={currentUser} compact />
        </button>

        {activeFollowers.map((follower) => {
          const label = follower.username || follower.player_id || follower.display_name || "usuario";
          const hasPhoto = Boolean(follower.avatar_url);

          return (
            <button
              key={follower.id || follower.player_id || label}
              type="button"
              onClick={() => onOpenStory?.(follower)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "6px",
                minWidth: "74px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: 0,
                color: "#0f172a",
              }}
            >
              <div
                style={{
                  padding: "2.5px",
                  borderRadius: "999px",
                  background: "linear-gradient(135deg, #9333ea 0%, #ec4899 55%, #f97316 100%)",
                }}
              >
                {hasPhoto ? (
                  <img
                    src={follower.avatar_url}
                    alt={label}
                    style={{
                      width: "57px",
                      height: "57px",
                      borderRadius: "999px",
                      objectFit: "cover",
                      border: "2px solid #ffffff",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "57px",
                      height: "57px",
                      borderRadius: "999px",
                      background: "linear-gradient(135deg, #7e22ce 0%, #c026d3 55%, #9333ea 100%)",
                      color: "#ffffff",
                      border: "2px solid #ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "17px",
                    }}
                  >
                    {getInitials(follower.display_name || label)}
                  </div>
                )}
              </div>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "#0f172a",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "82px",
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
