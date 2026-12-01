"use client";

import React, { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../lib/supabase/client";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^[\'"]|[\'"]$/g, "");
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim().replace(/^[\'"]|[\'"]$/g, "");
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const LOGIN_BG_SRC = "/login-bg.jpg";

async function sbFetch(path, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o una clave pública de Supabase en Vercel.");
  }
  const url = `${SUPABASE_URL}${path}`;
  // Usa el JWT de la sesión iniciada para las consultas PostgREST.
  // En SSR/no autenticado se mantiene la clave pública como identidad anónima.
  let accessToken = "";
  if (typeof window !== "undefined") {
    try {
      accessToken = window.sessionStorage.getItem("vicetagram_access_token") || "";
    } catch {}
  }
  const headers = {
    // La publishable key va en apikey; Authorization debe llevar solo un JWT de usuario.
    apikey: SUPABASE_ANON_KEY,
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.isUpload ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const detail =
      (data && (data.msg || data.message || data.error_description || data.error)) ||
      `HTTP ${response.status}`;
    throw new Error(detail);
  }

  return data;
}

function validatePassword(pwd) {
  return {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
  };
}

function isInGameScreenshot(file) {
  if (!file) return false;
  const validTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!validTypes.includes(file.type)) return false;
  const name = (file.name || "").toLowerCase();
  const forbidden = ["selfie", "photo", "camara", "camera", "img_", "dsc_", "whatsapp"];
  return !forbidden.some((token) => name.includes(token));
}

async function applyVisualAiFilterToFile(file) {
  if (!file || typeof document === "undefined") return file;
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.filter = "contrast(1.18) saturate(1.35) hue-rotate(-8deg)";
        ctx.drawImage(img, 0, 0);

        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, "rgba(236, 72, 153, 0.14)");
        grad.addColorStop(0.5, "rgba(126, 34, 206, 0.06)");
        grad.addColorStop(1, "rgba(14, 165, 233, 0.16)");
        ctx.filter = "none";
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = (file.name || "capture").replace(/\.[^.]+$/, "");
            resolve(new File([blob], `${baseName}-vice-ai.png`, { type: "image/png" }));
          },
          "image/png",
          0.92
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function readLocalJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function formatTimeRemaining(expiresAt) {
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "Expirada (en Recuerdos)";
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hrs}h ${mins}m restantes`;
}

function formatMessageTime(isoOrDate) {
  try {
    const d = isoOrDate ? new Date(isoOrDate) : new Date();
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatDuration(totalSec) {
  const s = Math.max(0, Number(totalSec) || 0);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function AvatarImage({ src, label, size = 48, ring = false, greenRing = false }) {
  const [failed, setFailed] = useState(false);
  const initials = (label || "VC").slice(0, 2).toUpperCase();

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const inner = (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "999px",
        overflow: "hidden",
        background: "linear-gradient(135deg, #4A235A 0%, #A21CAF 55%, #EC4899 100%)",
        color: "#FFFFFF",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 800,
        fontSize: `${Math.max(11, Math.round(size * 0.32))}px`,
        flexShrink: 0,
      }}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={label || "Avatar"}
          onError={() => setFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      ) : (
        initials
      )}
    </div>
  );

  if (!ring && !greenRing) return inner;

  return (
    <div
      style={{
        width: `${size + 5}px`,
        height: `${size + 5}px`,
        borderRadius: "999px",
        padding: "2.5px",
        background: greenRing
          ? "linear-gradient(135deg, #10B981, #34D399)"
          : "linear-gradient(135deg, #F58529 0%, #DD2A7B 45%, #8134AF 78%, #515BD4 100%)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {inner}
    </div>
  );
}

const STAR_LEVEL_COLORS = ["#FDE047", "#FBBF24", "#FB923C", "#F97316", "#EF4444"];

function StarRatingIcon({ filled = false, size = 18, level = 1 }) {
  const color = STAR_LEVEL_COLORS[Math.max(0, Math.min(5, level - 1))];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{
        display: "block",
        overflow: "visible",
        filter: filled ? `drop-shadow(0 0 4px ${color}66)` : "none",
        transition: "filter 180ms ease, transform 180ms ease",
      }}
    >
      <polygon
        points="12,2.4 14.9,8.4 21.5,9.3 16.7,14 17.9,20.6 12,17.4 6.1,20.6 7.3,14 2.5,9.3 9.1,8.4"
        fill={filled ? color : "#27272A"}
        stroke={filled ? color : "#71717A"}
        strokeWidth={filled ? "1.5" : "1.35"}
        strokeLinejoin="round"
      />
      {filled && (
        <circle cx="12" cy="11.5" r="1.15" fill="#FFFFFF" opacity="0.72" />
      )}
    </svg>
  );
}

function CreatorBadge({ compact = false }) {
  return (
    <span role="img" aria-label="Creador Fundador de Vicetagram" title="Creador Fundador de Vicetagram"
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: compact ? "3px" : "5px",
        padding: compact ? "2px 5px" : "4px 8px", borderRadius: "999px",
        border: "1px solid rgba(250, 204, 21, 0.7)",
        background: "linear-gradient(135deg, rgba(120, 53, 15, 0.48), rgba(88, 28, 135, 0.42))",
        color: "#FDE68A", boxShadow: "0 0 12px rgba(250, 204, 21, 0.16)",
        fontSize: compact ? "10px" : "11px", fontWeight: 800, lineHeight: 1.2, whiteSpace: "nowrap", verticalAlign: "middle" }}>
      <svg width={compact ? "13" : "15"} height={compact ? "13" : "15"} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5L3 8Z" fill="#FACC15" stroke="#FDE68A" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M6 21h12" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {!compact && <span>Creador Fundador</span>}
    </span>
  );
}

function GoldStarRow({ count = 0, size = 16 }) {
  const total = 5;
  const active = Math.max(0, Math.min(total, Number(count) || 0));
  return (
    <div
      role="group"
      aria-label={`Nivel de advertencia: ${active} de 5 estrellas`}
      style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}
    >
      {Array.from({ length: total }).map((_, idx) => {
        const level = idx + 1;
        const filled = level <= active;
        const description = level === 5
          ? "La quinta estrella activa la restricción máxima de funciones"
          : `Estrella de advertencia nivel ${level}`;
        return (
          <span
            key={level}
            role="img"
            title={`${description} · ${filled ? "Activa" : "Inactiva"}`}
            aria-label={`${description} · ${filled ? "Activa" : "Inactiva"}`}
            style={{ display: "inline-flex", alignItems: "center" }}
          >
            <StarRatingIcon filled={filled} size={size} level={level} />
          </span>
        );
      })}
    </div>
  );
}

function VicetagramWordmark({ dark = true }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "9px",
        fontFamily: "'Georgia', 'Times New Roman', serif",
        fontStyle: "italic",
        fontWeight: 700,
        fontSize: "22px",
        letterSpacing: "-0.02em",
        color: dark ? "#FFFFFF" : "#111827",
        lineHeight: 1,
        userSelect: "none",
      }}
    >
      <img
        src="/vicetagram-logo.webp"
        alt=""
        aria-hidden="true"
        width="38"
        height="38"
        style={{ width: "38px", height: "38px", objectFit: "cover", borderRadius: "11px", flexShrink: 0 }}
      />
      <span>Vicetagram</span>
    </span>
  );
}

function PillNavIcon({ kind, active = false, badge = 0, avatarSrc = "", avatarLabel = "" }) {
  const strokeColor = active ? "#FFFFFF" : "#D4D4D8";
  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "44px",
        height: "36px",
        borderRadius: "999px",
        backgroundColor: active ? "rgba(113, 113, 122, 0.45)" : "transparent",
        transition: "background-color 0.15s ease",
      }}
    >
      {kind === "feed" && (
        <svg width="21" height="21" viewBox="0 0 24 24" fill={active ? strokeColor : "none"} stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
        </svg>
      )}
      {kind === "create" && (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      )}
      {kind === "reels" && (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <polygon points="10,8.5 16,12 10,15.5" fill={active ? strokeColor : "none"} />
        </svg>
      )}
      {kind === "messages" && (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 2L11 13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" fill={active ? strokeColor : "none"} />
        </svg>
      )}
      {kind === "search" && (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      )}
      {kind === "explore" && (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="m15.8 8.2-2.5 5.1-5.1 2.5 2.5-5.1 5.1-2.5Z" />
        </svg>
      )}
      {kind === "profile" && (
        <span
          style={{
            borderRadius: "999px",
            padding: "1.5px",
            border: active ? "2px solid #FFFFFF" : "1.5px solid rgba(255,255,255,0.45)",
            display: "inline-flex",
          }}
        >
          <AvatarImage src={avatarSrc} label={avatarLabel} size={24} />
        </span>
      )}
      {badge > 0 && (
        <span
          style={{
            position: "absolute",
            top: "2px",
            right: "4px",
            minWidth: "15px",
            height: "15px",
            borderRadius: "999px",
            backgroundColor: "#EF4444",
            color: "#FFFFFF",
            fontSize: "9px",
            fontWeight: 900,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 3px",
          }}
        >
          {badge}
        </span>
      )}
    </span>
  );
}

function SettingsRow({ icon, title, subtitle, valueText, danger = false, onClick }) {
  return (
    <button
      type="button"
      className="vt-settings-row"
      onClick={onClick}
      style={{
        width: "100%",
        minHeight: "48px",
        touchAction: "manipulation",
        padding: "13px 14px",
        backgroundColor: "transparent",
        border: "none",
        color: danger ? "#EF4444" : "#F5F5F5",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "13px", minWidth: 0 }}>
        {icon && (
          <span style={{ fontSize: "17px", lineHeight: 1.2, width: "22px", textAlign: "center", flexShrink: 0 }}>
            {icon}
          </span>
        )}
        <div style={{ display: "grid", gap: "2px", minWidth: 0 }}>
          <span style={{ fontSize: "14px", fontWeight: danger ? 700 : 500, color: danger ? "#EF4444" : "#F5F5F5" }}>
            {title}
          </span>
          {subtitle && (
            <span style={{ fontSize: "11.5px", lineHeight: 1.3, color: "#9CA3AF" }}>
              {subtitle}
            </span>
          )}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
        {valueText && <span style={{ fontSize: "12px", color: "#9CA3AF" }}>{valueText}</span>}
        {!danger && <span style={{ fontSize: "16px", color: "#71717A" }}>›</span>}
      </div>
    </button>
  );
}

function SettingsSectionBlock({ header, children }) {
  return (
    <div style={{ borderBottom: "6px solid #18181B", paddingBottom: "4px" }}>
      {header && (
        <div style={{ padding: "12px 14px 4px", fontSize: "12px", fontWeight: 700, color: "#A1A1AA" }}>
          {header}
        </div>
      )}
      <div style={{ display: "grid" }}>{children}</div>
    </div>
  );
}

export default function VicetagramClient() {
  const [darkMode, setDarkMode] = useState(true);
  const [screen, setScreen] = useState("auth");
  const [authTab, setAuthTab] = useState("login");
  const [navTab, setNavTab] = useState("feed");
  const [loginBgError, setLoginBgError] = useState(false);

  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverStep, setRecoverStep] = useState("request");
  const [recoverCodeGenerated, setRecoverCodeGenerated] = useState("");
  const [recoverCodeInput, setRecoverCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [directoryProfiles, setDirectoryProfiles] = useState([]);
  const [inspectedUser, setInspectedUser] = useState(null);
  const [inspectedTab, setInspectedTab] = useState("posts");

  const [viewedPost, setViewedPost] = useState(null);
  const [enlargedAvatar, setEnlargedAvatar] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);

  const [toastBanner, setToastBanner] = useState(null);
  const [soundTone, setSoundTone] = useState("pop_ig");
  const [soundVolume, setSoundVolume] = useState(0.75);
  const [muteNotifications, setMuteNotifications] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState({
    likes: true,
    comments: true,
    stories: true,
    messagesAndCalls: true,
  });
  const [settingsSearch, setSettingsSearch] = useState("");
  const [activeSubModal, setActiveSubModal] = useState(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTargetHandle, setReportTargetHandle] = useState("");
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [restrictedUsers, setRestrictedUsers] = useState([]);
  const [mutedUsers, setMutedUsers] = useState([]);
  const [favoriteUsers, setFavoriteUsers] = useState([]);
  const [limitInteractions, setLimitInteractions] = useState(false);
  const [hiddenWords, setHiddenWords] = useState("");
  const [mediaQuality, setMediaQuality] = useState("Alta");
  const [appLanguage, setAppLanguage] = useState("Español");
  const [igPlusActive, setIgPlusActive] = useState(false);
  const [metaVerifiedActive, setMetaVerifiedActive] = useState(false);
  const [helpInput, setHelpInput] = useState("");
  const [helpMessages, setHelpMessages] = useState([
    {
      from: "support",
      text: "Hola, soy el Asistente de ayuda de Vicetagram. Pregúntame sobre llamadas/videollamadas, sonidos, privacidad, estrellas o comandos como /ayuda.",
    },
  ]);

  const [callState, setCallState] = useState({
    status: "idle",
    role: null,
    type: "audio",
    peer: "",
    signalId: null,
    seconds: 0,
    muted: false,
    cameraOff: false,
    facingMode: "user",
    mediaMode: "pending",
  });
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnRef = useRef(null);
  const audioCtxRef = useRef(null);
  const seenCallSignalIdsRef = useRef(new Set());
  const appliedRemoteOfferRef = useRef(false);
  const appliedRemoteAnswerRef = useRef(false);
  const addedRemoteIceCountRef = useRef(0);

  const [allStories, setAllStories] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [storyTextDraft, setStoryTextDraft] = useState("");
  const [storyImageFile, setStoryImageFile] = useState(null);
  const [storyCloseFriendsOnly, setStoryCloseFriendsOnly] = useState(false);
  const [storyViewer, setStoryViewer] = useState(null);
  const [storyReply, setStoryReply] = useState("");

  const [notifications, setNotifications] = useState([]);
  const [notificationFilter, setNotificationFilter] = useState("all");
  const [notificationsSyncAvailable, setNotificationsSyncAvailable] = useState(false);
  const [closeFriends, setCloseFriends] = useState([]);

  const [inboxTab, setInboxTab] = useState("primary");
  const [inboxSearch, setInboxSearch] = useState("");
  const [activeChatHandle, setActiveChatHandle] = useState(null);
  const [chatThreads, setChatThreads] = useState({});
  const [unreadPeers, setUnreadPeers] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [chatMediaBusy, setChatMediaBusy] = useState(false);
  const [chatPeerTyping, setChatPeerTyping] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const chatPhotoInputRef = useRef(null);
  const voiceRecorderRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const typingTimerRef = useRef(null);
  const typingExpiryTimerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const directMessageSyncInFlightRef = useRef(false);
  const mediaSignedUrlCacheRef = useRef({});

  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [psnOnlineId, setPsnOnlineId] = useState("");
  const [bioText, setBioText] = useState("");
  const [musicTrack, setMusicTrack] = useState("");
  const [noteBubble, setNoteBubble] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileGridTab, setProfileGridTab] = useState("posts");
  const [profileConnectionsOpen, setProfileConnectionsOpen] = useState(false);
  const [profileConnectionsTab, setProfileConnectionsTab] = useState("followers");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");
  const [currentUser, setCurrentUser] = useState(null);
  const [isOwner, setIsOwner] = useState(false);

  const [warningStars, setWarningStars] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [moderationRestrictedUntil, setModerationRestrictedUntil] = useState(null);
  const [moderationReason, setModerationReason] = useState("");
  const [moderationAppealText, setModerationAppealText] = useState("");
  const isModerationRestricted = warningStars >= 3 && (!moderationRestrictedUntil || Date.parse(moderationRestrictedUntil) > Date.now());
  const [privateAccount, setPrivateAccount] = useState(false);
  const [aiFilterEnabled, setAiFilterEnabled] = useState(true);

  const [posts, setPosts] = useState([]);
  const [postCarouselIndexes, setPostCarouselIndexes] = useState({});
  const recordedPostViewsRef = useRef(new Set());
  const [likedPostIds, setLikedPostIds] = useState([]);
  const [savedPostIds, setSavedPostIds] = useState([]);
  const [repostedPostIds, setRepostedPostIds] = useState([]);
  const [postComments, setPostComments] = useState({});
  const [commentLikes, setCommentLikes] = useState({ counts: {}, mine: [] });
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");

  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [exploreTab, setExploreTab] = useState("accounts");
  const [friendRequests, setFriendRequests] = useState([]);

  const [commandInput, setCommandInput] = useState("");
  const [commandLogs, setCommandLogs] = useState([
    "Sistema listo. Escribe /ayuda para ver todos los comandos.",
  ]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const theme = darkMode
    ? {
        bgOuter: "#000000",
        surface: "#000000",
        card: "#121212",
        elevated: "#1C1C1E",
        border: "#262626",
        text: "#F5F5F5",
        muted: "#A8A8A8",
        inputBg: "#1C1C1E",
        accentPurple: "#7E22CE",
      }
    : {
        bgOuter: "#F3E8FF",
        surface: "#FFFFFF",
        card: "#FAFAFA",
        elevated: "#F3F4F6",
        border: "#E5E7EB",
        text: "#111827",
        muted: "#6B7280",
        inputBg: "#F3F4F6",
        accentPurple: "#7E22CE",
      };

  const pwdChecks = validatePassword(password);
  const passwordValid = pwdChecks.minLength && pwdChecks.hasUpper && pwdChecks.hasNumber;
  const newPwdChecks = validatePassword(newPassword);
  const newPasswordValid =
    newPwdChecks.minLength && newPwdChecks.hasUpper && newPwdChecks.hasNumber;

  const activeHandle = currentUser?.player_id || playerId || "NixcoxD";
  const activeDisplayName = displayName || activeHandle;

  useEffect(() => {
    if (!activeHandle) return;
    const savedSettings = readLocalJson("vicetagram_settings_" + activeHandle, null);
    if (!savedSettings || typeof savedSettings !== "object") return;
    if (typeof savedSettings.darkMode === "boolean") setDarkMode(savedSettings.darkMode);
    if (typeof savedSettings.appLanguage === "string") setAppLanguage(savedSettings.appLanguage);
    if (typeof savedSettings.mediaQuality === "string") setMediaQuality(savedSettings.mediaQuality);
    if (typeof savedSettings.limitInteractions === "boolean") setLimitInteractions(savedSettings.limitInteractions);
    if (typeof savedSettings.hiddenWords === "string") setHiddenWords(savedSettings.hiddenWords);
  }, [activeHandle]);

  function unlockAudioContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }

  function playNotificationTone(customTone = soundTone, customVol = soundVolume, forcePlay = false) {
    if (!forcePlay && muteNotifications) return;
    try {
      const ctx = unlockAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const vol = Math.max(0.02, Math.min(1, Number(customVol) || 0.5)) * 0.25;

      const scheduleNote = (freq, startOffset, duration, type = "sine") => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      if (customTone === "campanilla") {
        scheduleNote(880, 0, 0.16, "triangle");
        scheduleNote(1318.5, 0.12, 0.24, "sine");
      } else if (customTone === "pulso_vice") {
        scheduleNote(440, 0, 0.12, "sawtooth");
        scheduleNote(659.25, 0.1, 0.14, "triangle");
        scheduleNote(880, 0.2, 0.22, "sine");
      } else if (customTone === "chime_corto") {
        scheduleNote(1046.5, 0, 0.14, "sine");
      } else {
        scheduleNote(587.33, 0, 0.09, "sine");
        scheduleNote(880, 0.08, 0.14, "sine");
      }
    } catch {}
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    // No crear AudioContext al cargar la página: algunos navegadores lo bloquean
    // antes de una interacción explícita y muestran una advertencia de autoplay.
    const handleAudioGesture = () => {
      unlockAudioContext();
      window.removeEventListener("click", handleAudioGesture);
      window.removeEventListener("keydown", handleAudioGesture);
    };
    window.addEventListener("click", handleAudioGesture, { once: true });
    window.addEventListener("keydown", handleAudioGesture, { once: true });
    return () => {
      window.removeEventListener("click", handleAudioGesture);
      window.removeEventListener("keydown", handleAudioGesture);
    };
  }, []);

  function pushNotification(
    title,
    detail,
    actionType = "info",
    target = "",
    category = "messagesAndCalls",
    actorHandle = ""
  ) {
    if (actorHandle && (blockedUsers.includes(actorHandle) || mutedUsers.includes(actorHandle))) {
      return;
    }
    if (category && notifPrefs[category] === false) {
      return;
    }

    const newNotif = {
      id: Date.now() + Math.random(),
      title,
      detail,
      actionType,
      target,
      category,
      actorHandle,
      read: false,
      createdAt: Date.now(),
      time: formatMessageTime(new Date()),
    };

    if (!notificationsSyncAvailable) {
      setNotifications((prev) => {
        const updated = [newNotif, ...prev].slice(0, 60);
        writeLocalJson("vicetagram_notifs_" + activeHandle, updated);
        return updated;
      });
    }

    if (!muteNotifications) {
      playNotificationTone(soundTone, soundVolume, false);
      setToastBanner(newNotif);
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        document.hidden
      ) {
        try {
          new Notification(title, { body: detail });
        } catch {}
      }
    }
  }

  useEffect(() => {
    if (!toastBanner) return;
    const t = setTimeout(() => setToastBanner(null), 4200);
    return () => clearTimeout(t);
  }, [toastBanner]);

  function mergeProfileCache(handle, dataObj) {
    const cache = readLocalJson("vicetagram_profiles_map", {});
    cache[handle] = { ...(cache[handle] || {}), ...dataObj, player_id: handle };
    writeLocalJson("vicetagram_profiles_map", cache);
  }

  async function syncDirectMessages(forHandle = activeHandle) {
    if (!forHandle || directMessageSyncInFlightRef.current) return;
    directMessageSyncInFlightRef.current = true;
    try {
      const encoded = encodeURIComponent(forHandle);
      const rows = await sbFetch(
        `/rest/v1/direct_messages?or=(sender_id.eq.${encoded},recipient_id.eq.${encoded})&order=created_at.asc`
      );
      if (!Array.isArray(rows)) return;

      // El destinatario confirma entrega cuando su sesión sincroniza el mensaje.
      const pendingDeliveryIds = rows
        .filter((row) => row.recipient_id === forHandle && !row.delivered_at)
        .map((row) => row.id);
      if (pendingDeliveryIds.length > 0) {
        try {
          await sbFetch(
            `/rest/v1/direct_messages?id=in.(${pendingDeliveryIds.join(",")})&recipient_id=eq.${encodeURIComponent(forHandle)}&delivered_at=is.null`,
            {
              method: "PATCH",
              body: JSON.stringify({ delivered_at: new Date().toISOString() }),
            }
          );
          const deliveredAt = new Date().toISOString();
          for (const row of rows) {
            if (pendingDeliveryIds.includes(row.id)) row.delivered_at = deliveredAt;
          }
        } catch (deliveryError) {
          console.warn("No se pudo confirmar entrega de mensajes:", deliveryError?.message || deliveryError);
        }
      }

      const grouped = {};
      const seenIds = readLocalJson(`vicetagram_seen_dm_ids_${forHandle}`, []);
      const nextSeen = [...seenIds];
      const newlyReceivedPeers = new Set();

      for (const row of rows) {
        const sender = row.sender_id || "";
        const recipient = row.recipient_id || "";
        const textBody = row.body || "";
        const fromMe = sender === forHandle;
        const peer = fromMe ? recipient : sender;
        if (!peer || (!textBody && !row.media_path)) continue;
        if (!fromMe && blockedUsers.includes(sender)) continue;

        if (!grouped[peer]) grouped[peer] = [];
        let mediaUrl = null;
        if (row.media_path) {
          const cachedMedia = mediaSignedUrlCacheRef.current[row.media_path];
          if (cachedMedia && cachedMedia.expiresAt > Date.now() + 30000) {
            mediaUrl = cachedMedia.url;
          } else {
            try {
              const signed = await sbFetch(
                `/storage/v1/object/sign/dm-media/${row.media_path.split("/").map(encodeURIComponent).join("/")}`,
                { method: "POST", body: JSON.stringify({ expiresIn: 900 }) }
              );
              if (signed?.signedURL) {
                mediaUrl = signed.signedURL.startsWith("http")
                  ? signed.signedURL
                  : `${SUPABASE_URL}/storage/v1${signed.signedURL}`;
                mediaSignedUrlCacheRef.current[row.media_path] = {
                  url: mediaUrl,
                  expiresAt: Date.now() + 14 * 60 * 1000,
                };
              }
            } catch (mediaError) {
              console.warn("No se pudo generar URL temporal del archivo:", mediaError?.message || mediaError);
            }
          }
        }
        grouped[peer].push({
          id: row.id,
          fromMe,
          text: textBody,
          mediaType: row.media_type || "text",
          mediaPath: row.media_path || null,
          mediaUrl,
          mediaMimeType: row.media_mime_type || null,
          mediaSizeBytes: row.media_size_bytes || null,
          durationSeconds: row.duration_seconds || null,
          replyToId: row.reply_to_id || null,
          liked: Boolean(row.liked),
          delivered: Boolean(row.delivered_at || fromMe),
          read: Boolean(row.read_at),
          time: formatMessageTime(row.created_at),
        });

        if (!fromMe && !seenIds.includes(row.id)) {
          nextSeen.push(row.id);
          newlyReceivedPeers.add(peer);
          pushNotification(
            `@${sender}`,
            textBody,
            "chat",
            sender,
            "messagesAndCalls",
            sender
          );
        }
      }

      writeLocalJson(`vicetagram_seen_dm_ids_${forHandle}`, nextSeen.slice(-200));

      if (newlyReceivedPeers.size > 0) {
        setUnreadPeers((prev) => {
          const updated = Array.from(new Set([...prev, ...Array.from(newlyReceivedPeers)]));
          writeLocalJson(`vicetagram_unread_peers_${forHandle}`, updated);
          return updated;
        });
      }

      setChatThreads((prev) => {
        const merged = { ...prev };
        for (const [peer, msgs] of Object.entries(grouped)) {
          merged[peer] = msgs;
        }
        writeLocalJson(`vicetagram_chats_${forHandle}`, merged);
        return merged;
      });
    } catch (err) {
      setErrorMsg(`No se pudieron sincronizar los mensajes: ${err?.message || "error de conexión"}.`);
    } finally {
      directMessageSyncInFlightRef.current = false;
    }
  }

  async function syncStoriesAndComments() {
    try {
      const storyRows = await sbFetch("/rest/v1/stories?select=*&order=created_at.desc");
      if (Array.isArray(storyRows)) {
        let viewsByStory = {};
        try {
          const viewRows = await sbFetch("/rest/v1/story_views?select=story_id,viewer_player");
          if (Array.isArray(viewRows)) {
            viewRows.forEach((view) => {
              const key = String(view.story_id);
              if (!viewsByStory[key]) viewsByStory[key] = [];
              if (!viewsByStory[key].includes(view.viewer_player)) viewsByStory[key].push(view.viewer_player);
            });
          }
        } catch {}

        const normalized = await Promise.all(storyRows.map(async (s) => ({
          ...s,
          image_url: s.media_type === "video" ? "" : await signStorageReference(s.image_url),
          video_url: s.media_type === "video" ? await signStorageReference(s.video_url) : "",
          close_friends: Boolean(s.close_friends_only),
          text: s.story_text || s.text || "",
          viewers: viewsByStory[String(s.id)] || [],
          created_at: typeof s.created_at === "number" ? s.created_at : Date.parse(s.created_at) || Date.now(),
          expires_at:
            typeof s.expires_at === "number"
              ? s.expires_at
              : Date.parse(s.expires_at) || Date.now() + TWENTY_FOUR_HOURS_MS,
        })));
        setAllStories(normalized);
        setStoryViewer((current) => {
          if (!current || current.player_id !== activeHandle) return current;
          return normalized.find((story) => String(story.id) === String(current.id)) || current;
        });
        writeLocalJson("vicetagram_stories_global", normalized);
      }
    } catch {}

    try {
      const commentRows = await sbFetch("/rest/v1/comments?select=*&order=created_at.asc");
      if (Array.isArray(commentRows) && commentRows.length > 0) {
        const groupedComments = { ...readLocalJson("vicetagram_comments_global", {}) };
        for (const c of commentRows) {
          if (!c?.post_id || !c?.body) continue;
          if (!groupedComments[c.post_id]) groupedComments[c.post_id] = [];
          const exists = groupedComments[c.post_id].some(
            (item) => item.id && item.id === c.id
          );
          if (!exists) {
            groupedComments[c.post_id].push({
              id: c.id,
              author: c.player_id || "usuario",
              text: c.body,
            });
          }
        }
        setPostComments(groupedComments);
        writeLocalJson("vicetagram_comments_global", groupedComments);
      }
    } catch {}
  }

  async function openStory(story) {
    if (!story) return;
    setStoryViewer(story);
    if (!story.id || story.player_id === activeHandle || !activeHandle) return;

    const storyId = String(story.id);
    try {
      await sbFetch("/rest/v1/story_views?on_conflict=story_id,viewer_player", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ story_id: storyId, viewer_player: activeHandle }),
      });
    } catch {}

    setAllStories((prev) => prev.map((item) => (
      String(item.id) === storyId
        ? { ...item, viewers: Array.from(new Set([...(item.viewers || []), activeHandle])) }
        : item
    )));
  }

  async function getIceServers() {
    const fallback = [{ urls: "stun:stun.l.google.com:19302" }];
    try {
      const accessToken = window.sessionStorage.getItem("vicetagram_access_token") || "";
      if (!accessToken) return fallback;
      const response = await fetch("/api/turn-credentials", {
        method: "GET",
        headers: { Authorization: "Bearer " + accessToken },
        cache: "no-store",
      });
      if (!response.ok) return fallback;
      const payload = await response.json();
      return Array.isArray(payload.iceServers) && payload.iceServers.length
        ? payload.iceServers
        : fallback;
    } catch {
      return fallback;
    }
  }

  async function appendIceCandidateToSignal(signalId, role, candidateObj) {
    if (!signalId || !candidateObj) return;
    try {
      const rows = await sbFetch(
        `/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}&select=id,ice_candidates`
      );
      const current = Array.isArray(rows) ? rows[0] : null;
      if (!current) return;
      const existingList = Array.isArray(current.ice_candidates) ? current.ice_candidates : [];
      const nextList = [...existingList, { role, candidate: candidateObj }];
      await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}`, {
        method: "PATCH",
        body: JSON.stringify({ ice_candidates: nextList, updated_at: new Date().toISOString() }),
      });
    } catch {}
  }

  async function pollActiveCallNegotiation(signalId, role) {
    const pc = peerConnRef.current;
    if (!pc || !signalId) return;
    try {
      const rows = await sbFetch(
        `/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}&select=*`
      );
      const sig = Array.isArray(rows) ? rows[0] : null;
      if (!sig) return;

      if (sig.status === "ended" || sig.status === "declined") {
        endOrDeclineCall("", true);
        return;
      }

      if (role === "caller" && sig.answer_sdp && !appliedRemoteAnswerRef.current && pc.signalingState !== "stable") {
        appliedRemoteAnswerRef.current = true;
        await pc.setRemoteDescription(new RTCSessionDescription(sig.answer_sdp));
      }

      if (role === "callee" && sig.offer_sdp && !appliedRemoteOfferRef.current && pc.signalingState === "stable") {
        appliedRemoteOfferRef.current = true;
        await pc.setRemoteDescription(new RTCSessionDescription(sig.offer_sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}`, {
          method: "PATCH",
          body: JSON.stringify({ answer_sdp: answer, updated_at: new Date().toISOString() }),
        });
      }

      const remoteRole = role === "caller" ? "callee" : "caller";
      const allCandidates = Array.isArray(sig.ice_candidates) ? sig.ice_candidates : [];
      const remoteCandidates = allCandidates
        .filter((item) => item?.role === remoteRole && item?.candidate)
        .map((item) => item.candidate);

      if (pc.remoteDescription && remoteCandidates.length > addedRemoteIceCountRef.current) {
        const sliceToAdd = remoteCandidates.slice(addedRemoteIceCountRef.current);
        for (const cand of sliceToAdd) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
        addedRemoteIceCountRef.current = remoteCandidates.length;
      }
    } catch {}
  }

  async function syncCallSignals(forHandle = activeHandle) {
    if (!forHandle) return;

    if (
      callState.signalId &&
      ["ringing_out", "connecting", "connected"].includes(callState.status)
    ) {
      await pollActiveCallNegotiation(callState.signalId, callState.role || "caller");
    }

    if (callState.status !== "idle") return;
    try {
      const encoded = encodeURIComponent(forHandle);
      const rows = await sbFetch(
        `/rest/v1/call_signals?callee_id=eq.${encoded}&status=eq.ringing&order=created_at.desc&limit=5`
      );
      if (!Array.isArray(rows) || rows.length === 0) return;
      const incoming = rows[0];
      if (!incoming?.id || seenCallSignalIdsRef.current.has(incoming.id)) return;
      if (blockedUsers.includes(incoming.caller_id)) return;

      seenCallSignalIdsRef.current.add(incoming.id);
      appliedRemoteOfferRef.current = false;
      appliedRemoteAnswerRef.current = false;
      addedRemoteIceCountRef.current = 0;

      const isVideo = incoming.call_type === "video";
      setCallState({
        status: "ringing_in",
        role: "callee",
        type: isVideo ? "video" : "audio",
        peer: incoming.caller_id,
        signalId: incoming.id,
        seconds: 0,
        muted: false,
        cameraOff: !isVideo,
        facingMode: "user",
        mediaMode: "pending",
      });
      pushNotification(
        isVideo ? `Videollamada entrante de @${incoming.caller_id}` : `Llamada entrante de @${incoming.caller_id}`,
        "Toca para responder o rechazar",
        "call",
        incoming.caller_id,
        "messagesAndCalls",
        incoming.caller_id
      );
    } catch {}
  }

  function storageReferenceFromValue(value) {
    if (typeof value !== "string" || !value) return "";
    if (value.startsWith("captures-private/") || value.startsWith("reels-private/")) return value;
    const marker = "/storage/v1/object/sign/";
    const index = value.indexOf(marker);
    if (index >= 0) {
      const encoded = value.slice(index + marker.length).split("?")[0];
      try {
        return encoded.split("/").map((part) => decodeURIComponent(part)).join("/");
      } catch {
        return encoded;
      }
    }
    return value;
  }

  function storageObjectFromValue(value) {
    if (typeof value !== "string" || !value) return null;
    const buckets = ["captures-private", "reels-private", "captures", "reels"];
    for (const bucket of buckets) {
      if (value.startsWith(bucket + "/")) {
        return { bucket, path: value.slice(bucket.length + 1) };
      }
      for (const kind of ["public", "sign"]) {
        const marker = "/storage/v1/object/" + kind + "/" + bucket + "/";
        const index = value.indexOf(marker);
        if (index >= 0) {
          const encoded = value.slice(index + marker.length).split("?")[0];
          let objectPath = encoded;
          try {
            objectPath = encoded.split("/").map((part) => decodeURIComponent(part)).join("/");
          } catch {}
          return { bucket, path: objectPath };
        }
      }
    }
    return null;
  }

  async function signStorageReference(value) {
    const reference = storageReferenceFromValue(value);
    const match = /^(captures-private|reels-private)\/(.+)$/.exec(reference);
    if (!match) return value || "";
    const bucket = match[1];
    const objectPath = match[2].split("/").map(encodeURIComponent).join("/");
    try {
      const result = await sbFetch("/storage/v1/object/sign/" + bucket + "/" + objectPath, {
        method: "POST",
        body: JSON.stringify({ expiresIn: 86400 }),
      });
      const signed = result?.signedURL || result?.signedUrl;
      if (!signed) return "";
      if (/^https?:\/\//i.test(signed)) return signed;
      if (signed.startsWith("/storage/v1/")) return SUPABASE_URL + signed;
      return SUPABASE_URL + "/storage/v1" + (signed.startsWith("/") ? signed : "/" + signed);
    } catch {
      return "";
    }
  }

  async function syncPostLikes(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const localLikes = readLocalJson("vicetagram_likes_" + forHandle, []);
      if (Array.isArray(localLikes) && localLikes.length) {
        await Promise.all(localLikes.map(async (id) => {
          try {
            await sbFetch("/rest/v1/post_likes?on_conflict=post_id,player_id", {
              method: "POST",
              headers: { Prefer: "resolution=ignore-duplicates" },
              body: JSON.stringify({ post_id: String(id), player_id: forHandle }),
            });
          } catch {}
        }));
      }
      const rows = await sbFetch("/rest/v1/post_likes?select=post_id,player_id");
      if (!Array.isArray(rows)) return;
      const counts = {};
      const mine = [];
      rows.forEach((row) => {
        const id = String(row.post_id);
        counts[id] = (counts[id] || 0) + 1;
        if (row.player_id === forHandle) mine.push(id);
      });
      setLikedPostIds(mine);
      writeLocalJson("vicetagram_likes_" + forHandle, mine);
      setPosts((prev) => prev.map((post) => ({
        ...post,
        likes: counts[String(post.id)] || 0,
      })));
    } catch {}
  }

  async function syncCommentLikes(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch("/rest/v1/comment_likes?select=comment_id,player_id");
      if (!Array.isArray(rows)) return;
      const counts = {};
      const mine = [];
      rows.forEach((row) => {
        const id = String(row.comment_id);
        counts[id] = (counts[id] || 0) + 1;
        if (row.player_id === forHandle) mine.push(id);
      });
      setCommentLikes({ counts, mine });
    } catch {}
  }

  async function toggleLikeComment(commentId) {
    const id = String(commentId || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return;
    const alreadyLiked = commentLikes.mine.includes(id);
    try {
      if (alreadyLiked) {
        await sbFetch("/rest/v1/comment_likes?comment_id=eq." + encodeURIComponent(id) + "&player_id=eq." + encodeURIComponent(activeHandle), { method: "DELETE" });
      } else {
        await sbFetch("/rest/v1/comment_likes", {
          method: "POST",
          body: JSON.stringify({ comment_id: id, player_id: activeHandle }),
        });
      }
      await syncCommentLikes(activeHandle);
    } catch (error) {
      setErrorMsg("No se pudo actualizar el Me gusta del comentario: " + (error?.message || "inténtalo nuevamente") + ".");
    }
  }

  async function syncPostViews(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch("/rest/v1/post_views?select=post_id,viewer_player");
      if (Array.isArray(rows)) {
        const viewsByPost = {};
        rows.forEach((row) => {
          const key = String(row.post_id);
          if (!viewsByPost[key]) viewsByPost[key] = [];
          if (!viewsByPost[key].includes(row.viewer_player)) viewsByPost[key].push(row.viewer_player);
        });
        setPosts((prev) => prev.map((post) => ({
          ...post,
          viewers: viewsByPost[String(post.id)] || [],
          views_count: (viewsByPost[String(post.id)] || []).length,
        })));
      }
    } catch {}
  }

  async function recordPostView(post) {
    if (!post?.id || post.media_type !== "video" || !activeHandle || post.player_id === activeHandle) return;
    const postId = String(post.id);
    const key = postId + ":" + activeHandle;
    if (recordedPostViewsRef.current.has(key)) return;
    recordedPostViewsRef.current.add(key);
    try {
      await sbFetch("/rest/v1/post_views?on_conflict=post_id,viewer_player", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ post_id: postId, viewer_player: activeHandle }),
      });
      await syncPostViews(activeHandle);
    } catch {
      recordedPostViewsRef.current.delete(key);
    }
  }

  async function syncSavedPosts(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const localSaved = readLocalJson("vicetagram_saved_" + forHandle, []);
      if (Array.isArray(localSaved) && localSaved.length) {
        await Promise.all(localSaved.map(async (id) => {
          try {
            await sbFetch("/rest/v1/saved_posts?on_conflict=post_id,player_id", {
              method: "POST",
              headers: { Prefer: "resolution=ignore-duplicates" },
              body: JSON.stringify({ post_id: String(id), player_id: forHandle }),
            });
          } catch {}
        }));
      }
      const rows = await sbFetch(
        "/rest/v1/saved_posts?player_id=eq." + encodeURIComponent(forHandle) + "&select=post_id"
      );
      if (!Array.isArray(rows)) return;
      const mine = rows.map((row) => String(row.post_id));
      setSavedPostIds(mine);
      writeLocalJson("vicetagram_saved_" + forHandle, mine);
    } catch {}
  }

  async function syncCloseFriends(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch(
        "/rest/v1/close_friends?owner_player=eq." + encodeURIComponent(forHandle) + "&select=friend_player"
      );
      if (Array.isArray(rows)) {
        const handles = rows.map((row) => row.friend_player).filter(Boolean);
        setCloseFriends(handles);
        writeLocalJson("vicetagram_closefriends_" + forHandle, handles);
      }
    } catch {}
  }

  async function syncBlockedUsers(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch(
        "/rest/v1/user_blocks?blocker_player=eq." + encodeURIComponent(forHandle) + "&select=blocked_player"
      );
      if (Array.isArray(rows)) {
        const handles = rows.map((row) => row.blocked_player).filter(Boolean);
        setBlockedUsers(handles);
        writeLocalJson("vicetagram_blocked_" + forHandle, handles);
      }
    } catch {}
  }

  async function syncNotifications(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch(
        "/rest/v1/notifications?recipient_player=eq." + encodeURIComponent(forHandle) +
          "&select=*&order=created_at.desc&limit=60"
      );
      if (!Array.isArray(rows)) return;

      const normalized = rows
        .filter((row) =>
          (!row.actor_player || (!blockedUsers.includes(row.actor_player) && !mutedUsers.includes(row.actor_player))) &&
          notifPrefs[row.category] !== false
        )
        .map((row) => {
          const created = new Date(row.created_at);
          return {
            id: row.id,
            title: row.title,
            detail: row.detail || "",
            actionType: row.action_type || "info",
            target: row.target_id || "",
            category: row.category,
            actorHandle: row.actor_player || "",
            read: Boolean(row.is_read),
            createdAt: created.getTime(),
            time: formatMessageTime(created),
          };
        });

      setNotifications(normalized);
      writeLocalJson("vicetagram_notifs_" + forHandle, normalized);
      setNotificationsSyncAvailable(true);
    } catch {
      setNotificationsSyncAvailable(false);
    }
  }

  async function refreshAllData() {
    const localMap = readLocalJson("vicetagram_profiles_map", {});
    let remoteProfiles = [];
    let remoteProfilesLoaded = false;

    try {
      const rows = await sbFetch("/rest/v1/profiles?select=player_id,display_name,bio,note_bubble,music_track,avatar_url,account_type,is_private,warning_stars,is_banned,is_owner,role,moderation_restricted_until,moderation_reason");
      if (Array.isArray(rows)) {
        remoteProfiles = rows;
        remoteProfilesLoaded = true;
      }
    } catch {}

    const combinedByHandle = new Map();
    if (!remoteProfilesLoaded) {
      Object.values(localMap).forEach((p) => {
        if (p?.player_id) combinedByHandle.set(p.player_id, p);
      });
    }
    remoteProfiles.forEach((p) => {
      if (p?.player_id) {
        const prev = combinedByHandle.get(p.player_id) || {};
        combinedByHandle.set(p.player_id, {
          ...prev,
          ...p,
          display_name: p.display_name || prev.display_name || p.player_id,
          bio: p.bio ?? prev.bio ?? "",
          note_bubble: p.note_bubble ?? prev.note_bubble ?? "",
          music_track: p.music_track ?? prev.music_track ?? "",
          avatar_url: p.avatar_url ?? prev.avatar_url ?? "",
          is_private: Boolean(p.is_private ?? prev.is_private ?? false),
          moderation_restricted_until: p.moderation_restricted_until ?? prev.moderation_restricted_until ?? null,
          moderation_reason: p.moderation_reason ?? prev.moderation_reason ?? "",
        });
      }
    });

    const profileRowsForUi = Array.from(combinedByHandle.values());
    const signedProfiles = await Promise.all(profileRowsForUi.map(async (profile) => ({
      ...profile,
      avatar_url: await signStorageReference(profile.avatar_url),
    })));
    setDirectoryProfiles(signedProfiles);

    try {
      const postRows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(postRows)) {
        const mediaByPost = {};
        try {
          const mediaRows = await sbFetch("/rest/v1/post_media?select=*&order=media_order.asc");
          if (Array.isArray(mediaRows)) {
            const signedMediaRows = await Promise.all(mediaRows.map(async (media) => ({
              ...media,
              media_url: await signStorageReference(media.media_url),
            })));
            signedMediaRows.forEach((media) => {
              const key = String(media.post_id);
              if (!mediaByPost[key]) mediaByPost[key] = [];
              mediaByPost[key].push(media.media_url);
            });
          }
        } catch {}

        const signedPosts = await Promise.all(postRows.map(async (post) => {
          const imageUrl = await signStorageReference(post.image_url);
          return {
            ...post,
            image_url: imageUrl,
            video_url: await signStorageReference(post.video_url),
            media_items: mediaByPost[String(post.id)] || (imageUrl ? [imageUrl] : []),
          };
        }));
        setPosts(signedPosts);
      }
    } catch {}

    await syncPostLikes(activeHandle);
    await syncCommentLikes(activeHandle);
    await syncPostViews(activeHandle);
    await syncSavedPosts(activeHandle);
    await syncNotifications(activeHandle);
    await syncBlockedUsers(activeHandle);
    await syncCloseFriends(activeHandle);

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}

    await syncStoriesAndComments();
    await syncDirectMessages(activeHandle);
    await syncCallSignals(activeHandle);
  }

  async function hydrateUserProfile(userObj) {
    if (!userObj?.player_id) return false;
    const handle = userObj.player_id;
    const localMap = readLocalJson("vicetagram_profiles_map", {});
    const cached = localMap[handle] || {};

    let stars = cached.warning_stars ?? 0;
    let banned = Boolean(cached.is_banned);
    let nextRestrictionUntil = cached.moderation_restricted_until || null;
    let nextModerationReason = cached.moderation_reason || "";
    let nextDisplay = cached.display_name || userObj.display_name || handle;
    let nextBio = cached.bio ?? "";
    let nextNote = cached.note_bubble ?? "";
    let nextMusic = cached.music_track ?? "";
    let nextAvatar = cached.avatar_url ?? "";
    let nextType = cached.account_type || userObj.account_type || "cuenta básica";
    let nextPrivate = Boolean(cached.is_private ?? false);
    let nextOwner = Boolean(userObj.is_owner || userObj.role === "owner");

    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(handle)}&select=player_id,display_name,bio,note_bubble,music_track,avatar_url,account_type,is_private,warning_stars,is_banned,is_owner,role,moderation_restricted_until,moderation_reason`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        stars = Number(prof.warning_stars ?? stars);
        banned = Boolean(prof.is_banned);
        nextRestrictionUntil = prof.moderation_restricted_until || null;
        nextModerationReason = prof.moderation_reason || "";
        nextDisplay = prof.display_name || nextDisplay;
        nextBio = prof.bio ?? nextBio;
        nextNote = prof.note_bubble ?? nextNote;
        nextMusic = prof.music_track ?? nextMusic;
        nextAvatar = prof.avatar_url ?? nextAvatar;
        nextType = prof.account_type || nextType;
        if (typeof prof.is_private === "boolean") nextPrivate = prof.is_private;
        nextOwner = Boolean(prof.is_owner || prof.role === "owner");
      }
    } catch {}

    nextAvatar = await signStorageReference(nextAvatar);

    setWarningStars(Math.min(5, Math.max(0, stars)));
    setIsBanned(banned);
    setModerationRestrictedUntil(nextRestrictionUntil);
    setModerationReason(nextModerationReason);
    setDisplayName(nextDisplay);
    setBioText(nextBio);
    setNoteBubble(nextNote);
    setMusicTrack(nextMusic);
    setAvatarUrl(nextAvatar);
    setAccountType(nextType);
    setPrivateAccount(nextPrivate);
    setIsOwner(nextOwner);
    setCurrentUser((prev) => prev ? { ...prev, is_owner: nextOwner, role: nextOwner ? "owner" : (prev.role || "user") } : prev);
    setChatThreads(readLocalJson(`vicetagram_chats_${handle}`, {}));
    setUnreadPeers(readLocalJson(`vicetagram_unread_peers_${handle}`, []));
    setAllStories(readLocalJson("vicetagram_stories_global", []));
    setHighlights(readLocalJson(`vicetagram_highlights_${handle}`, []));
    setNotifications(readLocalJson(`vicetagram_notifs_${handle}`, []));
    setNotificationsSyncAvailable(false);
    setCloseFriends(readLocalJson(`vicetagram_closefriends_${handle}`, []));
    setLikedPostIds(readLocalJson(`vicetagram_likes_${handle}`, []));
    setSavedPostIds(readLocalJson(`vicetagram_saved_${handle}`, []));
    setRepostedPostIds(readLocalJson(`vicetagram_reposts_${handle}`, []));
    setPostComments(readLocalJson("vicetagram_comments_global", {}));
    setBlockedUsers(readLocalJson(`vicetagram_blocked_${handle}`, []));
    setRestrictedUsers(readLocalJson(`vicetagram_restricted_${handle}`, []));
    setMutedUsers(readLocalJson(`vicetagram_muted_${handle}`, []));
    setFavoriteUsers(readLocalJson(`vicetagram_favorites_${handle}`, []));

    const soundCfg = readLocalJson(`vicetagram_sound_cfg_${handle}`, null);
    if (soundCfg) {
      if (soundCfg.tone) setSoundTone(soundCfg.tone);
      if (typeof soundCfg.volume === "number") setSoundVolume(soundCfg.volume);
      if (typeof soundCfg.muted === "boolean") setMuteNotifications(soundCfg.muted);
      if (soundCfg.prefs) setNotifPrefs((prev) => ({ ...prev, ...soundCfg.prefs }));
    }

    if (banned) {
      setScreen("banned");
      return true;
    }
    return false;
  }

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const authClient = getSupabaseBrowserClient();
        const { data, error } = await authClient.auth.getSession();
        if (error) throw error;
        const session = data?.session;
        const meta = session?.user?.user_metadata || {};
        const handle = meta.player_id || "";
        if (!session?.access_token || !handle || cancelled) return;
        window.sessionStorage.setItem("vicetagram_access_token", session.access_token);
        if (session.refresh_token) window.sessionStorage.setItem("vicetagram_refresh_token", session.refresh_token);
        const restoredUser = {
          id: session.user.id,
          player_id: handle,
          display_name: meta.display_name || handle,
          email: session.user.email || "",
          account_type: meta.account_type || "cuenta básica",
          is_owner: false,
          role: "user",
          access_token: session.access_token,
          refresh_token: session.refresh_token || null,
        };
        setPlayerId(handle);
        setCurrentUser(restoredUser);
        const banned = await hydrateUserProfile(restoredUser);
        if (!cancelled && !banned) {
          setScreen("app");
          setNavTab("feed");
        }
      } catch (error) {
        console.error("No se pudo restaurar la sesión de Vicetagram:", error);
      }
    };
    void restoreSession();
    const authClient = getSupabaseBrowserClient();
    const { data: listener } = authClient.auth.onAuthStateChange((_event, session) => {
      try {
        if (session?.access_token) {
          window.sessionStorage.setItem("vicetagram_access_token", session.access_token);
          if (session.refresh_token) window.sessionStorage.setItem("vicetagram_refresh_token", session.refresh_token);
        } else {
          window.sessionStorage.removeItem("vicetagram_access_token");
          window.sessionStorage.removeItem("vicetagram_refresh_token");
        }
      } catch {}
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    writeLocalJson(`vicetagram_sound_cfg_${activeHandle}`, {
      tone: soundTone,
      volume: soundVolume,
      muted: muteNotifications,
      prefs: notifPrefs,
    });
  }, [activeHandle, soundTone, soundVolume, muteNotifications, notifPrefs]);

  // Realtime para mensajes: la suscripción acelera la sincronización entre sesiones.
  // El polling más lento se conserva como respaldo ante desconexiones del socket.
  useEffect(() => {
    if (screen !== "app" || !activeHandle || !SUPABASE_URL || !SUPABASE_ANON_KEY) return;

    let realtimeClient = null;
    let channel = null;
    let disposed = false;

    try {
      const accessToken = window.sessionStorage.getItem("vicetagram_access_token") || "";
      if (!accessToken) return;

      realtimeClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      realtimeClient.realtime.setAuth(accessToken);

      const channelName = `vicetagram-dm-${activeHandle.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
      channel = realtimeClient
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "direct_messages", filter: `sender_id=eq.${activeHandle}` },
          () => {
            if (!disposed) void syncDirectMessages(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${activeHandle}` },
          () => {
            if (!disposed) void syncDirectMessages(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "direct_message_presence", filter: `recipient_id=eq.${activeHandle}` },
          () => {
            if (!disposed && activeChatHandle) void refreshPeerTyping(activeChatHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "post_likes" },
          () => {
            if (!disposed) void syncPostLikes(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifications", filter: `recipient_player=eq.${activeHandle}` },
          () => {
            if (!disposed) void syncNotifications(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "story_views" },
          () => {
            if (!disposed) void syncStoriesAndComments();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_blocks", filter: `blocker_player=eq.${activeHandle}` },
          () => {
            if (!disposed) void syncBlockedUsers(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "close_friends", filter: `owner_player=eq.${activeHandle}` },
          () => {
            if (!disposed) void syncCloseFriends(activeHandle);
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "post_views" },
          () => {
            if (!disposed) void syncPostViews(activeHandle);
          }
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.warn("Realtime de mensajes no disponible; se mantiene la sincronización de respaldo.");
          }
        });
    } catch (realtimeError) {
      console.warn("No se pudo iniciar Realtime de mensajes:", realtimeError?.message || realtimeError);
    }

    return () => {
      disposed = true;
      if (realtimeClient && channel) {
        void realtimeClient.removeChannel(channel);
      }
    };
  }, [screen, activeHandle, activeChatHandle, blockedUsers]);

  useEffect(() => {
    if (screen !== "app" || !activeHandle) return;
    refreshAllData();
    const callSignalTimer = setInterval(() => {
      syncCallSignals(activeHandle);
    }, 2500);
    const dmFallbackTimer = setInterval(() => {
      syncDirectMessages(activeHandle);
    }, 10000);
    return () => {
      clearInterval(callSignalTimer);
      clearInterval(dmFallbackTimer);
    };
  }, [screen, activeHandle, callState.status, callState.signalId, blockedUsers]);

  useEffect(() => {
    if (screen !== "app" || !activeHandle || !activeChatHandle) {
      setChatPeerTyping(false);
      return;
    }
    refreshPeerTyping(activeChatHandle);
    const presenceTimer = setInterval(() => refreshPeerTyping(activeChatHandle), 10000);
    return () => {
      clearInterval(presenceTimer);
      setChatPeerTyping(false);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      updateChatTyping(false);
    };
  }, [screen, activeHandle, activeChatHandle]);

  useEffect(() => () => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== "inactive") {
      voiceRecorderRef.current.stream?.getTracks?.().forEach((track) => track.stop());
      voiceRecorderRef.current.stop();
    }
  }, []);

  useEffect(() => {
    if (callState.status === "connected") {
      const t = setInterval(() => {
        setCallState((prev) => ({ ...prev, seconds: prev.seconds + 1 }));
      }, 1000);
      return () => clearInterval(t);
    }
    if (callState.status === "ringing_in" || callState.status === "ringing_out") {
      const ringTimer = setInterval(() => {
        playNotificationTone("pulso_vice", soundVolume, false);
      }, 2200);
      return () => clearInterval(ringTimer);
    }
  }, [callState.status, soundVolume, muteNotifications]);

  useEffect(() => {
    if (activeChatHandle && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChatHandle, chatThreads]);

  function stopLocalMediaTracks() {
    if (localStreamRef.current) {
      try {
        localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      } catch {}
      localStreamRef.current = null;
    }
    if (peerConnRef.current) {
      try {
        peerConnRef.current.close();
      } catch {}
      peerConnRef.current = null;
    }
    appliedRemoteOfferRef.current = false;
    appliedRemoteAnswerRef.current = false;
    addedRemoteIceCountRef.current = 0;
  }

  function bindCallConnectionState(pc, signalId) {
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCallState((prev) =>
          prev.signalId === signalId
            ? { ...prev, status: "connected", mediaMode: "real" }
            : prev
        );
      } else if (pc.connectionState === "failed") {
        setErrorMsg("No se pudo establecer la llamada. Comprueba la red y vuelve a intentarlo.");
      }
    };
  }

  async function startCallWithPeer(targetHandle, type = "audio") {
    if (!targetHandle || targetHandle === activeHandle || isBanned) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setErrorMsg("Este navegador no permite llamadas WebRTC o no tiene acceso al micrófono.");
      return;
    }

    stopLocalMediaTracks();
    unlockAudioContext();
    let createdSignalId = null;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video" ? { facingMode: callState.facingMode || "user" } : false,
      });
      localStreamRef.current = stream;
      if (type === "video" && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection({
        iceServers: await getIceServers(),
      });
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams?.[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      };
      peerConnRef.current = pc;

      const created = await sbFetch("/rest/v1/call_signals", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          caller_id: activeHandle,
          callee_id: targetHandle,
          call_type: type,
          status: "ringing",
          ice_candidates: [],
        }),
      });
      const row = Array.isArray(created) ? created[0] : created;
      const signalId = row?.id;
      if (!signalId) throw new Error("Supabase no devolvió el identificador de señalización.");
      createdSignalId = signalId;

      seenCallSignalIdsRef.current.add(signalId);
      appliedRemoteOfferRef.current = false;
      appliedRemoteAnswerRef.current = false;
      addedRemoteIceCountRef.current = 0;

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void appendIceCandidateToSignal(signalId, "caller", event.candidate.toJSON());
        }
      };
      bindCallConnectionState(pc, signalId);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sbFetch("/rest/v1/call_signals?id=eq." + encodeURIComponent(signalId), {
        method: "PATCH",
        body: JSON.stringify({ offer_sdp: offer, updated_at: new Date().toISOString() }),
      });

      setCallState({
        status: "ringing_out",
        role: "caller",
        type,
        peer: targetHandle,
        signalId,
        seconds: 0,
        muted: false,
        cameraOff: type !== "video",
        facingMode: "user",
        mediaMode: "real",
      });
      if (pc.connectionState === "connected") {
        setCallState((prev) => prev.signalId === signalId ? { ...prev, status: "connected" } : prev);
      }
    } catch (error) {
      if (createdSignalId) {
        try {
          await sbFetch("/rest/v1/call_signals?id=eq." + encodeURIComponent(createdSignalId), {
            method: "PATCH",
            body: JSON.stringify({ status: "ended", updated_at: new Date().toISOString() }),
          });
        } catch {}
      }
      stopLocalMediaTracks();
      setCallState({
        status: "idle",
        role: null,
        type: "audio",
        peer: "",
        signalId: null,
        seconds: 0,
        muted: false,
        cameraOff: false,
        facingMode: "user",
        mediaMode: "pending",
      });
      setErrorMsg("No se pudo iniciar la llamada: " + (error?.message || "error de conexión") + ".");
    }
  }

  async function acceptIncomingCall() {
    const peer = callState.peer;
    const type = callState.type;
    const signalId = callState.signalId;

    if (!signalId || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setErrorMsg("No se puede aceptar: falta señalización o acceso a micrófono/cámara WebRTC.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });
      localStreamRef.current = stream;
      if (type === "video" && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = new RTCPeerConnection({
        iceServers: await getIceServers(),
      });
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams?.[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void appendIceCandidateToSignal(signalId, "callee", event.candidate.toJSON());
        }
      };
      peerConnRef.current = pc;
      bindCallConnectionState(pc, signalId);

      await sbFetch("/rest/v1/call_signals?id=eq." + encodeURIComponent(signalId), {
        method: "PATCH",
        body: JSON.stringify({ status: "accepted", updated_at: new Date().toISOString() }),
      });

      setCallState((prev) => ({
        ...prev,
        status: "connecting",
        role: "callee",
        mediaMode: "real",
        seconds: 0,
      }));
      await pollActiveCallNegotiation(signalId, "callee");
      if (pc.connectionState === "connected") {
        setCallState((prev) => prev.signalId === signalId ? { ...prev, status: "connected" } : prev);
      }

      if (peer) {
        setActiveChatHandle(peer);
        setNavTab("messages");
      }
    } catch (error) {
      stopLocalMediaTracks();
      setErrorMsg("No se pudo aceptar la llamada: " + (error?.message || "error de conexión") + ".");
    }
  }

  async function endOrDeclineCall(reasonText = "", remoteTerminated = false) {
    const prev = callState;
    stopLocalMediaTracks();

    if (prev.signalId && !remoteTerminated) {
      try {
        const nextStatus = prev.status === "ringing_in" ? "declined" : "ended";
        const updatePayload = {
          status: nextStatus,
          updated_at: new Date().toISOString(),
        };
        if (nextStatus === "ended") updatePayload.duration_seconds = prev.seconds;
        await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(prev.signalId)}`, {
          method: "PATCH",
          body: JSON.stringify(updatePayload),
        });
      } catch {}
    }

    if (prev.peer && prev.status !== "idle") {
      const labelType = prev.type === "video" ? "Videollamada" : "Llamada";
      const summary =
        prev.status === "connected"
          ? `${labelType} · ${formatDuration(prev.seconds)}`
          : prev.status === "ringing_in"
          ? `${labelType} perdida de @${prev.peer}`
          : `${labelType} cancelada con @${prev.peer}`;

      setChatThreads((curr) => {
        const existing = curr[prev.peer] || [];
        const updated = {
          ...curr,
          [prev.peer]: [
            ...existing,
            {
              id: `call-${Date.now()}`,
              fromMe: prev.status === "ringing_out" || prev.status === "connected",
              text: reasonText || summary,
              liked: false,
              delivered: true,
              time: formatMessageTime(new Date()),
            },
          ],
        };
        writeLocalJson(`vicetagram_chats_${activeHandle}`, updated);
        return updated;
      });
    }

    setCallState({
      status: "idle",
      role: null,
      type: "audio",
      peer: "",
      signalId: null,
      seconds: 0,
      muted: false,
      cameraOff: false,
      facingMode: "user",
      mediaMode: "pending",
    });
  }

  function toggleCallMute() {
    const nextMuted = !callState.muted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((tr) => {
        tr.enabled = !nextMuted;
      });
    }
    setCallState((prev) => ({ ...prev, muted: nextMuted }));
  }

  async function toggleCallCamera() {
    const nextOff = !callState.cameraOff;
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((tr) => {
        tr.enabled = !nextOff;
      });
    } else if (!nextOff && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: !callState.muted,
          video: { facingMode: callState.facingMode || "user" },
        });
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch {}
    }
    setCallState((prev) => ({ ...prev, cameraOff: nextOff, type: !nextOff ? "video" : prev.type }));
  }

  async function switchCallCameraFacing() {
    const nextFacing = callState.facingMode === "user" ? "environment" : "user";
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: !callState.muted,
          video: { facingMode: nextFacing },
        });
        localStreamRef.current = stream;
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } catch {}
    }
    setCallState((prev) => ({ ...prev, facingMode: nextFacing }));
  }

  const nowTs = Date.now();
  const activeStoriesList = allStories.filter((s) => s.expires_at > nowTs);
  const myActiveStories = activeStoriesList.filter((s) => s.player_id === activeHandle);
  const myMemoryStories = allStories.filter((s) => s.player_id === activeHandle);
  const reelPosts = posts.filter((post) => post.media_type === "video" && post.video_url);

  async function handlePublishStory(e) {
    e.preventDefault();
    if (isBanned) return;
    if (isModerationRestricted) { setErrorMsg("Tu cuenta está temporalmente restringida: no puedes publicar contenido hasta que termine la sanción."); return; }
    setErrorMsg("");

    if (!storyTextDraft.trim() && !storyImageFile) {
      setErrorMsg("Agrega una foto, un video o escribe un texto para tu historia de 24 horas.");
      return;
    }

    const storyIsVideo = Boolean(storyImageFile && ["video/mp4", "video/webm"].includes(storyImageFile.type));
    const storyImageTypes = ["image/png", "image/jpeg", "image/webp"];
    if (storyImageFile && (
      storyIsVideo
        ? storyImageFile.size > 100 * 1024 * 1024
        : !storyImageTypes.includes(storyImageFile.type) || storyImageFile.size > 20 * 1024 * 1024
    )) {
      setErrorMsg(storyIsVideo
        ? "El video de la historia debe ser MP4 o WEBM y pesar máximo 100 MB."
        : "La historia debe ser PNG, JPG o WEBP y pesar máximo 20 MB.");
      return;
    }

    setLoading(true);
    let uploadedStoryRef = "";
    try {
      if (storyImageFile) {
        const storyBucket = storyIsVideo ? "reels-private" : "captures-private";
        const safeName = `${activeHandle}/stories/${Date.now()}-${storyImageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        await sbFetch(`/storage/v1/object/${storyBucket}/${safeName}`, {
          method: "POST",
          isUpload: true,
          body: storyImageFile,
        });
        uploadedStoryRef = storyBucket + "/" + safeName;
      }

      const expiresAt = new Date(Date.now() + TWENTY_FOUR_HOURS_MS).toISOString();
      const storyPayload = {
        player_id: activeHandle,
        image_url: storyIsVideo ? null : (uploadedStoryRef || null),
        media_type: storyIsVideo ? "video" : "image",
        video_url: storyIsVideo ? uploadedStoryRef : null,
        story_text: storyTextDraft.trim() || null,
        close_friends_only: Boolean(storyCloseFriendsOnly),
        expires_at: expiresAt,
      };
      const inserted = await sbFetch("/rest/v1/stories", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(storyPayload),
      });
      const row = Array.isArray(inserted) ? inserted[0] : inserted;
      if (!row?.id) throw new Error("Supabase no devolvió el ID de la historia.");

      const mediaReference = storyIsVideo ? row.video_url : row.image_url;
      const signedMediaUrl = mediaReference ? await signStorageReference(mediaReference) : "";
      const createdAt = Date.parse(row.created_at) || Date.now();
      const normalizedStory = {
        ...row,
        id: row.id,
        player_id: activeHandle,
        display_name: activeDisplayName,
        avatar_url: avatarUrl,
        text: row.story_text || "",
        image_url: storyIsVideo ? "" : signedMediaUrl,
        video_url: storyIsVideo ? signedMediaUrl : "",
        media_type: row.media_type || (storyIsVideo ? "video" : "image"),
        close_friends: Boolean(row.close_friends_only),
        close_friends_only: Boolean(row.close_friends_only),
        created_at: createdAt,
        expires_at: Date.parse(row.expires_at) || Date.parse(expiresAt),
        viewers: [],
      };

      setAllStories((prev) => {
        const next = [normalizedStory, ...prev.filter((story) => String(story.id) !== String(row.id))];
        writeLocalJson("vicetagram_stories_global", next);
        return next;
      });

      setStoryTextDraft("");
      setStoryImageFile(null);
      setStoryCloseFriendsOnly(false);
      setStoryComposerOpen(false);
      setInfoMsg("Historia publicada por 24 horas. Luego quedará en tus Recuerdos.");
    } catch (err) {
      if (uploadedStoryRef) {
        const objectRef = storageObjectFromValue(uploadedStoryRef);
        if (objectRef) {
          const encodedPath = objectRef.path.split("/").map(encodeURIComponent).join("/");
          try {
            await sbFetch("/storage/v1/object/" + objectRef.bucket + "/" + encodedPath, { method: "DELETE" });
          } catch {}
        }
      }
      setErrorMsg(`No se pudo publicar la historia: ${err?.message || "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  function handlePinHighlight(storyObj) {
    const title = (storyObj.text || "Destacada").slice(0, 14);
    if (highlights.some((h) => h.story_id === storyObj.id)) {
      setInfoMsg("Esta historia ya está en tus Destacadas.");
      return;
    }
    const nextHighlights = [
      {
        id: Date.now(),
        story_id: storyObj.id,
        title,
        cover_url: storyObj.image_url || avatarUrl,
      },
      ...highlights,
    ];
    setHighlights(nextHighlights);
    writeLocalJson(`vicetagram_highlights_${activeHandle}`, nextHighlights);
    setInfoMsg(`Agregada a Destacadas: "${title}"`);
  }

  async function toggleCloseFriend(targetHandle) {
    const handle = String(targetHandle || "").trim();
    if (!handle || handle === activeHandle) return;
    const isCf = closeFriends.includes(handle);

    try {
      if (isCf) {
        await sbFetch(
          "/rest/v1/close_friends?owner_player=eq." + encodeURIComponent(activeHandle) +
            "&friend_player=eq." + encodeURIComponent(handle),
          { method: "DELETE" }
        );
      } else {
        await sbFetch("/rest/v1/close_friends", {
          method: "POST",
          body: JSON.stringify({ owner_player: activeHandle, friend_player: handle }),
        });
      }
      await syncCloseFriends(activeHandle);
      setInfoMsg(isCf
        ? "@" + handle + " quitado de Mejores Amigos."
        : "@" + handle + " agregado a Mejores Amigos.");
    } catch {
      setCloseFriends((prev) => {
        const next = isCf ? prev.filter((item) => item !== handle) : [...prev, handle];
        writeLocalJson("vicetagram_closefriends_" + activeHandle, next);
        return next;
      });
      setInfoMsg("Lista de Mejores Amigos actualizada solo en este dispositivo; falta sincronizar la migración.");
    }
  }

  async function toggleBlockUser(targetHandle) {
    const handle = String(targetHandle || "").trim();
    if (!handle || handle === activeHandle) return;
    const alreadyBlocked = blockedUsers.includes(handle);

    try {
      if (alreadyBlocked) {
        await sbFetch(
          "/rest/v1/user_blocks?blocker_player=eq." + encodeURIComponent(activeHandle) +
            "&blocked_player=eq." + encodeURIComponent(handle),
          { method: "DELETE" }
        );
      } else {
        await sbFetch("/rest/v1/user_blocks", {
          method: "POST",
          body: JSON.stringify({ blocker_player: activeHandle, blocked_player: handle }),
        });
        const requestFilter = "or=(and(from_player.eq." + activeHandle + ",to_player.eq." + handle +
          "),and(from_player.eq." + handle + ",to_player.eq." + activeHandle + "))";
        try {
          await sbFetch("/rest/v1/friend_requests?" + encodeURIComponent(requestFilter), { method: "DELETE" });
        } catch {}
        if (activeChatHandle === handle) setActiveChatHandle(null);
      }
      await syncBlockedUsers(activeHandle);
      if (!alreadyBlocked && inspectedUser?.player_id === handle) setInspectedUser(null);
      setInfoMsg(alreadyBlocked ? "Cuenta desbloqueada." : "Cuenta bloqueada. Se ocultaron sus publicaciones y se restringieron mensajes.");
    } catch {
      setBlockedUsers((prev) => {
        const next = alreadyBlocked ? prev.filter((item) => item !== handle) : [...prev, handle];
        writeLocalJson("vicetagram_blocked_" + activeHandle, next);
        return next;
      });
      setInfoMsg("Bloqueo actualizado solo en este dispositivo; falta sincronizar la migración de seguridad.");
    }
  }

  async function submitUserReport() {
    if (!reportTargetHandle || reportTargetHandle === activeHandle) return;
    try {
      await sbFetch("/rest/v1/user_reports", {
        method: "POST",
        body: JSON.stringify({
          reporter_player: activeHandle,
          reported_player: reportTargetHandle,
          reason: reportReason,
          details: reportDetails.trim() || null,
        }),
      });
      setReportModalOpen(false);
      setReportDetails("");
      setReportTargetHandle("");
      setInfoMsg("Reporte enviado. El equipo de moderación lo revisará.");
    } catch (error) {
      setErrorMsg("No se pudo enviar el reporte: " + (error?.message || "aplica primero la migración de reportes."));
    }
  }

  function toggleListMembership(listSetter, storageKey, currentList, targetHandle, label) {
    const exists = currentList.includes(targetHandle);
    const next = exists
      ? currentList.filter((h) => h !== targetHandle)
      : [...currentList, targetHandle];
    listSetter(next);
    writeLocalJson(`${storageKey}_${activeHandle}`, next);
    setInfoMsg(exists ? `Quitado de ${label}: @${targetHandle}` : `Agregado a ${label}: @${targetHandle}`);
  }

  async function handleTogglePrivacy(nextPrivateValue) {
    const valueToSet = typeof nextPrivateValue === "boolean" ? nextPrivateValue : !privateAccount;
    setPrivateAccount(valueToSet);
    mergeProfileCache(activeHandle, { is_private: valueToSet });
    setInfoMsg(valueToSet ? "Tu cuenta ahora es Privada." : "Tu cuenta ahora es Pública.");

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({ is_private: valueToSet }),
      });
    } catch {}
  }

  async function sendRemoteDirectMessage(targetHandle, text) {
    const cleanTarget = (targetHandle || "").trim();
    const cleanText = (text || "").trim();
    if (!cleanTarget || !cleanText) return;
    if (isModerationRestricted) { setErrorMsg("Tu cuenta está temporalmente restringida para enviar mensajes."); return; }

    setSendingMsg(true);
    try {
      const inserted = await sbFetch("/rest/v1/direct_messages", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          sender_id: activeHandle,
          recipient_id: cleanTarget,
          body: cleanText,
          liked: false,
        }),
      });

      const rowObj = Array.isArray(inserted) ? inserted[0] : inserted;
      if (rowObj?.id) {
        const seenIds = readLocalJson(`vicetagram_seen_dm_ids_${activeHandle}`, []);
        if (!seenIds.includes(rowObj.id)) {
          writeLocalJson(`vicetagram_seen_dm_ids_${activeHandle}`, [...seenIds, rowObj.id].slice(-200));
        }
      }

      await syncDirectMessages(activeHandle);
    } catch (err) {
      setErrorMsg(
        `Error al enviar mensaje (${err?.message || "revisa direct_messages en Supabase"}).`
      );
    } finally {
      setSendingMsg(false);
    }
  }

  async function sendChatMediaFile(file, mediaType, durationSeconds = null) {
    if (!file || !activeHandle || !activeChatHandle || chatMediaBusy) return;
    if (isModerationRestricted) { setErrorMsg("Tu cuenta está temporalmente restringida para enviar archivos por mensaje."); return; }
    const allowed = mediaType === "image"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"];
    // MediaRecorder suele devolver MIME con parámetros (p. ej. audio/webm;codecs=opus).
    // Validamos el tipo base para no rechazar notas de voz grabadas por el propio navegador.
    const normalizedMimeType = (file.type || "").split(";")[0].trim().toLowerCase();
    const maxBytes = mediaType === "image" ? 12 * 1024 * 1024 : 20 * 1024 * 1024;
    if (!allowed.includes(normalizedMimeType) || file.size > maxBytes) {
      setErrorMsg(mediaType === "image"
        ? "La foto debe ser JPG, PNG o WEBP y pesar hasta 12 MB."
        : "El audio debe usar un formato compatible y pesar hasta 20 MB.");
      return;
    }

    setChatMediaBusy(true);
    setErrorMsg("");
    try {
      const ext = (file.name.split(".").pop() || (mediaType === "image" ? "jpg" : "webm"))
        .toLowerCase().replace(/[^a-z0-9]/g, "");
      const objectPath = `${activeHandle}/${activeChatHandle}/${crypto.randomUUID()}.${ext}`;
      await sbFetch(`/storage/v1/object/dm-media/${objectPath.split("/").map(encodeURIComponent).join("/")}`, {
        method: "POST",
        isUpload: true,
        headers: { "Content-Type": file.type, "x-upsert": "false" },
        body: file,
      });

      await sbFetch("/rest/v1/direct_messages", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          sender_id: activeHandle,
          recipient_id: activeChatHandle,
          body: "",
          liked: false,
          media_type: mediaType,
          media_path: objectPath,
          media_mime_type: file.type,
          media_size_bytes: file.size,
          duration_seconds: durationSeconds,
          client_message_id: crypto.randomUUID(),
        }),
      });
      await syncDirectMessages(activeHandle);
    } catch (err) {
      setErrorMsg(`No se pudo enviar el archivo: ${err?.message || "error"}.`);
    } finally {
      setChatMediaBusy(false);
    }
  }

  async function startVoiceRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMsg("Tu navegador no admite grabación de voz.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
        .find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined);
      voiceChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data?.size) voiceChunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(voiceChunksRef.current, { type: mime });
        voiceChunksRef.current = [];
        if (blob.size) {
          const extension = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
          const voiceFile = new File([blob], `voice-message.${extension}`, { type: mime });
          await sendChatMediaFile(voiceFile, "audio", Math.max(1, Math.round((Date.now() - recorder.startedAt) / 1000)));
        }
      };
      recorder.startedAt = Date.now();
      voiceRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingVoice(true);
    } catch (err) {
      setErrorMsg(`No se pudo acceder al micrófono: ${err?.message || "permiso denegado"}.`);
    }
  }

  function stopVoiceRecording(cancel = false) {
    const recorder = voiceRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    if (cancel) {
      recorder.onstop = () => recorder.stream?.getTracks?.().forEach((track) => track.stop());
      voiceChunksRef.current = [];
    }
    setIsRecordingVoice(false);
    recorder.stop();
    voiceRecorderRef.current = null;
  }

  async function updateChatTyping(isTyping) {
    if (!activeHandle || !activeChatHandle) return;
    try {
      await sbFetch("/rest/v1/direct_message_presence?on_conflict=sender_id,recipient_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          sender_id: activeHandle,
          recipient_id: activeChatHandle,
          typing_until: isTyping ? new Date(Date.now() + 5000).toISOString() : null,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.warn("No se pudo actualizar el indicador de escritura:", err?.message || err);
    }
  }

  async function refreshPeerTyping(peerHandle = activeChatHandle) {
    if (!activeHandle || !peerHandle) return;
    try {
      const rows = await sbFetch(
        `/rest/v1/direct_message_presence?sender_id=eq.${encodeURIComponent(peerHandle)}&recipient_id=eq.${encodeURIComponent(activeHandle)}&select=typing_until&limit=1`
      );
      const typing = Boolean(rows?.[0]?.typing_until && Date.parse(rows[0].typing_until) > Date.now());
      setChatPeerTyping(typing);
    } catch {
      setChatPeerTyping(false);
    }
  }

  async function markPeerAsRead(peerHandle) {
    setUnreadPeers((prev) => {
      const next = prev.filter((h) => h !== peerHandle);
      writeLocalJson(`vicetagram_unread_peers_${activeHandle}`, next);
      return next;
    });

    if (!activeHandle || !peerHandle) return;
    try {
      await sbFetch(
        `/rest/v1/direct_messages?sender_id=eq.${encodeURIComponent(peerHandle)}&recipient_id=eq.${encodeURIComponent(activeHandle)}&read_at=is.null`,
        {
          method: "PATCH",
          body: JSON.stringify({ delivered_at: new Date().toISOString(), read_at: new Date().toISOString() }),
        }
      );
      await syncDirectMessages(activeHandle);
    } catch (err) {
      setErrorMsg(`No se pudo guardar el visto: ${err?.message || "error de conexión"}.`);
    }
  }

  async function toggleMessageLike(targetHandle, msgId) {
    const list = chatThreads[targetHandle] || [];
    const targetMsg = list.find((m) => m.id === msgId);
    const nextLiked = targetMsg ? !targetMsg.liked : true;

    const nextList = list.map((m) => (m.id === msgId ? { ...m, liked: nextLiked } : m));
    const nextThreads = { ...chatThreads, [targetHandle]: nextList };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);

    if (msgId !== null && msgId !== undefined && msgId !== "") {
      try {
        await sbFetch(`/rest/v1/direct_messages?id=eq.${encodeURIComponent(msgId)}`, {
          method: "PATCH",
          body: JSON.stringify({ liked: nextLiked }),
        });
      } catch {}
    }
  }

  async function handleFollowOrAddUser(targetHandle) {
    if (!targetHandle || targetHandle === activeHandle) return;
    const existingRequest = friendRequests.find(
      (r) => r.from_player === activeHandle && r.to_player === targetHandle
    );

    if (existingRequest) {
      const message = existingRequest.status === "pending"
        ? "Tu solicitud para @" + targetHandle + " está pendiente."
        : existingRequest.status === "accepted"
        ? "Ya sigues a @" + targetHandle + "."
        : "La solicitud anterior a @" + targetHandle + " fue rechazada.";
      setInfoMsg(message);
      return;
    }

    const targetProfile = directoryProfiles.find((profile) => profile.player_id === targetHandle);
    const requestStatus = targetProfile?.is_private ? "pending" : "accepted";
    const newRel = {
      id: Date.now(),
      from_player: activeHandle,
      to_player: targetHandle,
      status: requestStatus,
    };

    setFriendRequests((prev) => [newRel, ...prev]);
    setInfoMsg(
      requestStatus === "pending"
        ? "Solicitud enviada a @" + targetHandle + "."
        : "Ahora sigues a @" + targetHandle + "."
    );

    try {
      await sbFetch("/rest/v1/friend_requests", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          from_player: activeHandle,
          to_player: targetHandle,
          status: requestStatus,
        }),
      });
      await refreshAllData();
    } catch (error) {
      setErrorMsg("No se pudo enviar la solicitud: " + (error?.message || "error de conexión") + ".");
    }
  }

  async function respondToFriendRequest(requestId, decision) {
    if (!["accepted", "declined"].includes(decision)) return;
    const request = friendRequests.find((item) => String(item.id) === String(requestId));
    if (!request || request.to_player !== activeHandle || request.status !== "pending") return;

    try {
      await sbFetch(
        "/rest/v1/friend_requests?id=eq." + encodeURIComponent(requestId) +
          "&to_player=eq." + encodeURIComponent(activeHandle) + "&status=eq.pending",
        {
          method: "PATCH",
          body: JSON.stringify({ status: decision }),
        }
      );
      await refreshAllData();
      setInfoMsg(
        decision === "accepted"
          ? "Aceptaste la solicitud de @" + request.from_player + "."
          : "Rechazaste la solicitud de @" + request.from_player + "."
      );
    } catch (error) {
      setErrorMsg("No se pudo actualizar la solicitud: " + (error?.message || "error de conexión") + ".");
    }
  }

  async function handleRequestPasswordRecovery(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const cleanEmail = recoverEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Ingresa el correo electrónico registrado en tu cuenta.");
      return;
    }

    setLoading(true);
    try {
      const authClient = getSupabaseBrowserClient();
      const { error } = await authClient.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin + "/auth/callback?next=/reset-password",
      });
      if (error) throw error;
      setRecoverCodeInput("");
      setRecoverStep("reset");
      setInfoMsg("Te enviamos un enlace o código de recuperación a tu correo. Sigue las instrucciones del mensaje y vuelve aquí para confirmar el código si te lo solicita.");
    } catch (err) {
      setErrorMsg(err?.message || "No se pudo enviar el correo de recuperación. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const recoveryCode = recoverCodeInput.trim();
    if (!recoveryCode) {
      setErrorMsg("Ingresa el código recibido por correo.");
      return;
    }
    if (!newPasswordValid) {
      setErrorMsg("La nueva contraseña debe tener 8+ caracteres, 1 mayúscula y 1 número.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const cleanEmail = recoverEmail.trim().toLowerCase();
      const authClient = getSupabaseBrowserClient();
      const { error: verifyError } = await authClient.auth.verifyOtp({
        email: cleanEmail,
        token: recoveryCode,
        type: "recovery",
      });
      if (verifyError) throw verifyError;
      const { error: updateError } = await authClient.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      await authClient.auth.signOut();

      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("vicetagram_access_token");
        window.sessionStorage.removeItem("vicetagram_refresh_token");
      }
      setPassword("");
      setRecoverCodeInput("");
      setNewPassword("");
      setConfirmPassword("");
      setRecoverStep("request");
      setAuthTab("login");
      setScreen("auth");
      setInfoMsg("Tu contraseña fue actualizada correctamente. Ya puedes iniciar sesión.");
    } catch (err) {
      setErrorMsg(err?.message || "No se pudo actualizar la contraseña. Comprueba el código e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  async function submitModerationAppeal(e) {
    e.preventDefault();
    const message = moderationAppealText.trim();
    if (message.length < 10 || message.length > 2000 || !activeHandle) return;
    try {
      const actions = await sbFetch(
        "/rest/v1/moderation_actions?target_player=eq." + encodeURIComponent(activeHandle) + "&order=created_at.desc&limit=1&select=id"
      );
      const latestAction = Array.isArray(actions) ? actions[0] : null;
      await sbFetch("/rest/v1/moderation_appeals", {
        method: "POST",
        body: JSON.stringify({
          action_id: latestAction?.id || null,
          player_id: activeHandle,
          message,
        }),
      });
      setModerationAppealText("");
      setInfoMsg("Apelación enviada. El equipo administrador podrá revisar la sanción.");
    } catch (error) {
      setErrorMsg("No se pudo enviar la apelación: " + (error?.message || "inténtalo nuevamente") + ".");
    }
  }

  async function setStarsForHandle(targetHandle, newStarCount, restrictionHours = null, reason = "") {
    const clamped = Math.max(0, Math.min(5, newStarCount));
    const bannedFlag = false;

    try {
      const moderationRows = await sbFetch("/rest/v1/rpc/admin_set_profile_moderation_v2", {
        method: "POST",
        body: JSON.stringify({
          p_target_player_id: targetHandle,
          p_warning_stars: clamped,
          p_restriction_hours: restrictionHours,
          p_reason: reason || null,
        }),
      });
      var moderationResult = Array.isArray(moderationRows) ? moderationRows[0] : moderationRows;
    } catch (error) {
      setErrorMsg("No se pudo cambiar la moderación: " + (error?.message || "se requieren permisos de propietario") + ".");
      return { clamped, bannedFlag, updated: false };
    }

    mergeProfileCache(targetHandle, {
      warning_stars: clamped,
      is_banned: false,
      moderation_restricted_until: moderationResult?.moderation_restricted_until || null,
      moderation_reason: moderationResult?.moderation_reason || "",
    });

    if (targetHandle === activeHandle) {
      setWarningStars(clamped);
      setIsBanned(false);
      setModerationRestrictedUntil(moderationResult?.moderation_restricted_until || null);
      setModerationReason(moderationResult?.moderation_reason || "");
      setInfoMsg(clamped >= 3 ? `Cuenta restringida hasta ${new Date(moderationResult?.moderation_restricted_until).toLocaleString()}.` : "Restricción retirada. La cuenta vuelve a tener todas sus funciones.");
    }

    setDirectoryProfiles((prev) =>
      prev.map((p) =>
        p.player_id === targetHandle
          ? { ...p, warning_stars: clamped, is_banned: false, moderation_restricted_until: moderationResult?.moderation_restricted_until || null, moderation_reason: moderationResult?.moderation_reason || "" }
          : p
      )
    );

    if (inspectedUser?.player_id === targetHandle) {
      setInspectedUser((prev) =>
        prev ? { ...prev, warning_stars: clamped, is_banned: false, moderation_restricted_until: moderationResult?.moderation_restricted_until || null, moderation_reason: moderationResult?.moderation_reason || "" } : prev
      );
    }

    return { clamped, bannedFlag, updated: true };
  }

  async function handleRunCommand(e) {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;

    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg1 = parts[1] || "";
    const rest = parts.slice(1).join(" ");
    const restAfter2 = parts.slice(2).join(" ");

    let logReply = "";

    if (cmd === "/ayuda") {
      logReply =
        "Comandos: /estrella +1 | /estrella -1 | /restringir usuario estrellas(3-5) horas motivo | /ban usuario | /unban usuario | /agregar usuario | /ver usuario | /privacidad privada|publica | /nota texto | /bio texto | /ia on|off | /dm usuario msg | /llamada usuario | /video usuario | /limpiar";
    } else if (cmd === "/privacidad") {
      const makePrivate = arg1.toLowerCase() === "privada";
      await handleTogglePrivacy(makePrivate);
      logReply = `Cuenta configurada como ${makePrivate ? "PRIVADA" : "PÚBLICA"}.`;
    } else if (cmd === "/estrella") {
      const delta = arg1 === "-1" ? -1 : 1;
      const { clamped } = await setStarsForHandle(activeHandle, warningStars + delta);
      logReply = `Estrellas de @${activeHandle}: ${clamped}/5. ${clamped >= 3 ? "Restricción activa." : "Sin restricción."}`;
    } else if (cmd === "/restringir") {
      const target = parts[1] || activeHandle;
      const requestedStars = Number(parts[2]);
      const hours = Number(parts[3]);
      const reason = parts.slice(4).join(" ") || "Incumplimiento de las normas de la comunidad";
      if (!Number.isInteger(requestedStars) || requestedStars < 3 || requestedStars > 5 || !Number.isInteger(hours) || hours < 1 || hours > 720) {
        logReply = "Uso: /restringir usuario estrellas(3-5) horas(1-720) motivo";
      } else {
        const result = await setStarsForHandle(target, requestedStars, hours, reason);
        logReply = result.updated ? `@${target}: ${requestedStars} estrellas. Restricción por ${hours} horas. La cuenta permanece activa.` : "No se pudo aplicar la restricción.";
      }
    } else if (cmd === "/ban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 5, 168, "Sanción máxima aplicada por administración");
      logReply = `@${target} recibió 5 estrellas y una restricción de 7 días. Su cuenta sigue activa.`;
    } else if (cmd === "/unban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 0);
      logReply = `Restricción retirada a @${target}. La cuenta sigue activa.`;
    } else if (cmd === "/agregar") {
      if (arg1) {
        await handleFollowOrAddUser(arg1);
        logReply = `Agregado @${arg1} y habilitado su chat.`;
      } else {
        logReply = "Uso: /agregar [usuario]";
      }
    } else if (cmd === "/ver") {
      if (arg1) {
        const found = directoryProfiles.find(
          (p) => p.player_id?.toLowerCase() === arg1.toLowerCase()
        );
        setInspectedUser(
          found || {
            player_id: arg1,
            display_name: arg1,
            bio: "",
            note_bubble: "",
            music_track: "",
            avatar_url: "",
            warning_stars: 0,
            is_private: false,
          }
        );
        setNavTab("search");
        logReply = `Abriendo perfil de @${arg1}.`;
      } else {
        logReply = "Uso: /ver [usuario]";
      }
    } else if (cmd === "/nota") {
      setNoteBubble(rest);
      mergeProfileCache(activeHandle, { note_bubble: rest });
      logReply = rest ? `Nota actualizada: "${rest}"` : "Nota borrada.";
    } else if (cmd === "/bio") {
      setBioText(rest);
      mergeProfileCache(activeHandle, { bio: rest });
      logReply = "Biografía actualizada.";
    } else if (cmd === "/ia") {
      const nextVal = arg1.toLowerCase() !== "off";
      setAiFilterEnabled(nextVal);
      logReply = `Filtro anti-IA en capturas: ${nextVal ? "ACTIVADO" : "DESACTIVADO"}.`;
    } else if (cmd === "/tema") {
      const isDark = arg1.toLowerCase() !== "claro";
      setDarkMode(isDark);
      logReply = `Apariencia cambiada a Modo ${isDark ? "Oscuro" : "Claro"}.`;
    } else if (cmd === "/dm") {
      if (arg1 && restAfter2) {
        await sendRemoteDirectMessage(arg1, restAfter2);
        logReply = `Mensaje enviado a @${arg1}: "${restAfter2}"`;
      } else {
        logReply = "Uso: /dm [usuario] [mensaje]";
      }
    } else if (cmd === "/llamada" || cmd === "/video") {
      if (arg1) {
        await startCallWithPeer(arg1, cmd === "/video" ? "video" : "audio");
        logReply = `Iniciando ${cmd === "/video" ? "videollamada" : "llamada"} con @${arg1}.`;
      } else {
        logReply = `Uso: ${cmd} [usuario]`;
      }
    } else if (cmd === "/limpiar") {
      setCommandLogs(["Consola limpiada. Usa /ayuda."]);
      setCommandInput("");
      return;
    } else {
      logReply = `Comando no reconocido: ${cmd}. Usa /ayuda.`;
    }

    setCommandLogs((prev) => [`> ${raw}`, logReply, ...prev.slice(0, 8)]);
    setCommandInput("");
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    const cleanId = playerId.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanDisplay = (displayName || cleanId).trim();
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(cleanId)) {
      setErrorMsg("El usuario debe tener entre 3 y 24 caracteres (letras, números, punto o guion bajo).");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMsg("Ingresa un correo electrónico válido.");
      return;
    }
    if (!passwordValid) {
      setErrorMsg("La contraseña debe tener 8+ caracteres, 1 mayúscula y 1 número.");
      return;
    }
    setLoading(true);
    try {
      const authClient = getSupabaseBrowserClient();
      const { data, error } = await authClient.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            player_id: cleanId,
            display_name: cleanDisplay,
            account_type: accountType,
            psn_online_id: psnOnlineId.trim() || null,
            psn_link_status: psnOnlineId.trim() ? "pending_verification" : "not_linked",
          },
          emailRedirectTo: window.location.origin + "/auth/callback",
        },
      });
      if (error) throw error;
      if (data.session?.access_token) {
        window.sessionStorage.setItem("vicetagram_access_token", data.session.access_token);
        if (data.session.refresh_token) window.sessionStorage.setItem("vicetagram_refresh_token", data.session.refresh_token);
      }
      setInfoMsg(psnOnlineId.trim()
        ? "Cuenta creada. Revisa tu correo y confirma la dirección. Tu ID de PlayStation quedó guardado como pendiente de verificación; todavía no está vinculado ni verificado por Sony."
        : "Cuenta creada. Revisa tu correo y confirma la dirección. Después podrás iniciar sesión con tu contraseña.");
      setAuthTab("login");
      setScreen("auth");
    } catch (err) {
      setErrorMsg("Error al registrar: " + (err?.message || "No se pudo crear la cuenta"));
    } finally {
      setLoading(false);
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg("Completa tu correo y contraseña.");
      return;
    }
    setLoading(true);
    try {
      const authClient = getSupabaseBrowserClient();
      const { data, error } = await authClient.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) throw error;
      const sessionData = data.session;
      const userMeta = data.user?.user_metadata || {};
      const resolvedId = userMeta.player_id || "";
      if (!sessionData?.access_token || !resolvedId) {
        throw new Error("La cuenta autenticada no contiene una sesión o identificador de jugador válido. Contacta al administrador.");
      }
      window.sessionStorage.setItem("vicetagram_access_token", sessionData.access_token);
      if (sessionData.refresh_token) window.sessionStorage.setItem("vicetagram_refresh_token", sessionData.refresh_token);
      const matchingProfiles = await sbFetch(
        "/rest/v1/profiles?player_id=eq." + encodeURIComponent(resolvedId) + "&select=player_id,display_name,account_type,is_owner,role&limit=2"
      );
      if (!Array.isArray(matchingProfiles) || matchingProfiles.length !== 1) {
        throw new Error(matchingProfiles?.length > 1
          ? "Hay más de un perfil para este identificador. Contacta al administrador."
          : "La autenticación fue correcta, pero no se encontró tu perfil vinculado. Contacta al administrador.");
      }
      const profile = matchingProfiles[0];
      const loggedUser = {
        id: data.user.id,
        player_id: profile.player_id,
        display_name: profile.display_name || profile.player_id,
        email: cleanEmail,
        account_type: profile.account_type || userMeta.account_type || "cuenta básica",
        is_owner: Boolean(profile.is_owner || profile.role === "owner"),
        role: profile.role || "user",
        access_token: sessionData.access_token,
        refresh_token: sessionData.refresh_token || null,
      };
      setPlayerId(loggedUser.player_id);
      setCurrentUser(loggedUser);
      const banned = await hydrateUserProfile(loggedUser);
      if (!banned) {
        setScreen("app");
        setNavTab("feed");
      }
    } catch (err) {
      setErrorMsg("Error al iniciar sesión: " + (err?.message || "No se pudo autenticar"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfileChanges(e) {
    e.preventDefault();
    const cleanHandle = (playerId || activeHandle).trim();
    const cleanName = (displayName || cleanHandle).trim();

    const updatedFields = {
      display_name: cleanName,
      bio: bioText,
      note_bubble: noteBubble,
      music_track: musicTrack,
      avatar_url: storageReferenceFromValue(avatarUrl),
      is_private: privateAccount,
    };

    mergeProfileCache(cleanHandle, updatedFields);
    if (currentUser) {
      setCurrentUser({ ...currentUser, player_id: cleanHandle, display_name: cleanName });
    }

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(cleanHandle)}`, {
        method: "PATCH",
        body: JSON.stringify(updatedFields),
      });
    } catch {}

    await refreshAllData();
    setEditingProfile(false);
    setInfoMsg("Perfil actualizado y guardado.");
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setErrorMsg("La foto de perfil debe ser PNG, JPG o WEBP y pesar máximo 20 MB.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const safeName = `${activeHandle}/avatars/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await sbFetch(`/storage/v1/object/captures-private/${safeName}`, {
        method: "POST",
        isUpload: true,
        body: file,
      });
      const avatarRef = "captures-private/" + safeName;
      const signedAvatarUrl = await signStorageReference(avatarRef);
      setAvatarUrl(signedAvatarUrl);
      mergeProfileCache(activeHandle, { avatar_url: avatarRef });
      try {
        await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
          method: "PATCH",
          body: JSON.stringify({ avatar_url: avatarRef }),
        });
      } catch {}
      setInfoMsg("Foto de perfil subida y guardada.");
    } catch (err) {
      setErrorMsg(`No se pudo subir la foto de perfil: ${err?.message || "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  function handleFileChange(e) {
    setErrorMsg("");
    setInfoMsg("");
    setAiFilterApplied(false);
    const files = Array.from(e.target.files || []);

    if (!files.length) {
      setSelectedFile(null);
      setSelectedFiles([]);
      return;
    }

    const validImages = ["image/png", "image/jpeg", "image/webp"];
    const validVideos = ["video/mp4", "video/webm"];
    const firstIsVideo = validVideos.includes(files[0].type);

    if (firstIsVideo) {
      if (files.length !== 1) {
        setSelectedFile(null);
        setSelectedFiles([]);
        setErrorMsg("Un Reel debe contener un solo video.");
        return;
      }
      if (files[0].size > 100 * 1024 * 1024) {
        setSelectedFile(null);
        setSelectedFiles([]);
        setErrorMsg("El Reel supera el límite de 100 MB.");
        return;
      }
      setSelectedFile(files[0]);
      setSelectedFiles(files);
      setInfoMsg("Video listo para publicar como Reel: " + files[0].name);
      return;
    }

    if (files.length > 10) {
      setSelectedFile(null);
      setSelectedFiles([]);
      setErrorMsg("Puedes agregar hasta 10 imágenes por publicación.");
      return;
    }

    for (const file of files) {
      if (!validImages.includes(file.type)) {
        setSelectedFile(null);
        setSelectedFiles([]);
        setErrorMsg("No mezcles videos e imágenes. Usa PNG, JPG o WEBP para un carrusel.");
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        setSelectedFile(null);
        setSelectedFiles([]);
        setErrorMsg("Cada imagen debe pesar máximo 20 MB.");
        return;
      }
      if (aiFilterEnabled && !isInGameScreenshot(file)) {
        setSelectedFile(null);
        setSelectedFiles([]);
        setErrorMsg("Filtro anti-IA: solo se admiten capturas de pantalla del juego (PNG, JPG o WEBP).");
        return;
      }
    }

    setSelectedFile(files[0]);
    setSelectedFiles(files);
    setInfoMsg(files.length > 1
      ? "Carrusel listo: " + files.length + " imágenes seleccionadas."
      : "Captura validada: " + files[0].name);
  }

  async function handlePublishCapture(e) {
    e.preventDefault();
    if (isBanned) return;
    if (isModerationRestricted) { setErrorMsg("Tu cuenta está temporalmente restringida: no puedes subir publicaciones ni reels."); return; }
    setErrorMsg("");
    setInfoMsg("");

    if (!selectedFile) {
      setErrorMsg("Selecciona una captura, varias imágenes o un video para tu Reel.");
      return;
    }

    const isVideo = ["video/mp4", "video/webm"].includes(selectedFile.type);
    const uploadFiles = isVideo ? [selectedFile] : (selectedFiles.length ? selectedFiles : [selectedFile]);
    setLoading(true);
    try {
      const bucket = isVideo ? "reels-private" : "captures-private";
      const folder = isVideo ? "reels" : "posts";
      const mediaRefs = await Promise.all(uploadFiles.map(async (file, index) => {
        const fileToUpload =
          !isVideo && aiFilterEnabled && aiFilterApplied
            ? await applyVisualAiFilterToFile(file)
            : file;
        const safeName = activeHandle + "/" + folder + "/" + Date.now() + "-" + index + "-" +
          fileToUpload.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        await sbFetch("/storage/v1/object/" + bucket + "/" + safeName, {
          method: "POST",
          isUpload: true,
          body: fileToUpload,
        });
        return bucket + "/" + safeName;
      }));
      const signedMediaUrls = await Promise.all(mediaRefs.map((reference) => signStorageReference(reference)));

      const postPayload = {
        player_id: activeHandle,
        caption: caption.trim() || "",
        image_url: isVideo ? "" : mediaRefs[0],
        media_type: isVideo ? "video" : "image",
        video_url: isVideo ? mediaRefs[0] : null,
        ai_filter_applied: Boolean(!isVideo && aiFilterEnabled && aiFilterApplied),
      };

      let createdPost = null;
      let carouselSaved = true;
      try {
        const insertedRows = await sbFetch("/rest/v1/posts", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(postPayload),
        });
        createdPost = Array.isArray(insertedRows) ? insertedRows[0] : insertedRows;

        if (!isVideo && mediaRefs.length > 1 && createdPost?.id) {
          const mediaRows = mediaRefs.map((reference, index) => ({
            post_id: String(createdPost.id),
            player_id: activeHandle,
            media_url: reference,
            media_order: index,
            media_type: "image",
          }));
          try {
            await sbFetch("/rest/v1/post_media", {
              method: "POST",
              body: JSON.stringify(mediaRows),
            });
          } catch {
            carouselSaved = false;
          }
        }
        await refreshAllData();
        if (!carouselSaved && createdPost?.id) {
          setPosts((prev) => prev.map((post) => (
            String(post.id) === String(createdPost.id)
              ? { ...post, media_items: signedMediaUrls }
              : post
          )));
        }
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            ...postPayload,
            image_url: isVideo ? "" : signedMediaUrls[0],
            video_url: isVideo ? signedMediaUrls[0] : null,
            media_items: isVideo ? [] : signedMediaUrls,
          },
          ...prev,
        ]);
        carouselSaved = false;
      }

      setCaption("");
      setSelectedFile(null);
      setSelectedFiles([]);
      setAiFilterApplied(false);
      setInfoMsg(
        isVideo
          ? "Reel publicado en tu perfil."
          : mediaRefs.length > 1 && !carouselSaved
            ? "Publicación creada; el carrusel queda en este dispositivo hasta aplicar su migración."
            : mediaRefs.length > 1
              ? "Carrusel de " + mediaRefs.length + " imágenes publicado."
              : "Publicación compartida en tu perfil y en el inicio."
      );
      setNavTab(isVideo ? "reels" : "feed");
    } catch (err) {
      setErrorMsg("Error al publicar el contenido: " + (err?.message || "TypeError: Failed to fetch"));
    } finally {
      setLoading(false);
    }
  }

  async function handleDeletePost(postObj) {
    const pid = postObj.id;
    setPosts((prev) => prev.filter((p) => p.id !== pid));
    setViewedPost(null);
    setInfoMsg("Publicación eliminada.");
    try {
      await sbFetch("/rest/v1/posts?id=eq." + encodeURIComponent(pid), {
        method: "DELETE",
      });

      const mediaValues = postObj.media_type === "video"
        ? [postObj.video_url]
        : (Array.isArray(postObj.media_items) && postObj.media_items.length
          ? postObj.media_items
          : [postObj.image_url]);
      const objectRefs = mediaValues.map(storageObjectFromValue).filter(Boolean);
      await Promise.all(objectRefs.map(async (objectRef) => {
        const encodedPath = objectRef.path.split("/").map(encodeURIComponent).join("/");
        try {
          await sbFetch("/storage/v1/object/" + objectRef.bucket + "/" + encodedPath, { method: "DELETE" });
        } catch {}
      }));
    } catch {}
  }

  async function handleSendChatMessage(e) {
    e.preventDefault();
    if (isBanned || isModerationRestricted || sendingMsg || !activeChatHandle || !chatInput.trim()) { if (isModerationRestricted) setErrorMsg("Tu cuenta está temporalmente restringida para enviar mensajes."); return; }
    const text = chatInput.trim();
    setChatInput("");
    setErrorMsg("");
    await sendRemoteDirectMessage(activeChatHandle, text);
  }

  function isPostLiked(pid) {
    return likedPostIds.some((id) => String(id) === String(pid));
  }

  function isPostSaved(pid) {
    return savedPostIds.some((id) => String(id) === String(pid));
  }

  function getPostMediaItems(post) {
    const items = Array.isArray(post?.media_items) ? post.media_items.filter(Boolean) : [];
    if (items.length) return items;
    return post?.image_url ? [post.image_url] : [];
  }

  function getPostCarouselIndex(postId, total) {
    if (!total) return 0;
    const current = Number(postCarouselIndexes[String(postId)] || 0);
    return Math.max(0, Math.min(total - 1, current));
  }

  function movePostCarousel(postId, delta, total) {
    if (total < 2) return;
    setPostCarouselIndexes((prev) => {
      const current = Number(prev[String(postId)] || 0);
      const next = (current + delta + total) % total;
      return { ...prev, [String(postId)]: next };
    });
  }

  async function sharePost(post) {
    if (!post) return;
    const shareText = [`@${post.player_id} en Vicetagram`, post.caption || "Mira esta publicación de la comunidad GTA VI."].join("\n");
    const shareUrl = typeof window !== "undefined" ? window.location.origin : "";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "Vicetagram", text: shareText, url: shareUrl });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        setInfoMsg("Texto y enlace de Vicetagram copiados para compartir.");
        return;
      }
      setInfoMsg("Tu navegador no permite compartir automáticamente. Puedes compartir @" + post.player_id);
    } catch (error) {
      if (error?.name !== "AbortError") setErrorMsg("No se pudo abrir la opción para compartir.");
    }
  }

  async function toggleLikePost(pid, postAuthor = "") {
    if (isModerationRestricted) { setErrorMsg("Durante la restricción solo puedes dar Me gusta a los comentarios."); return; }
    const postId = String(pid);
    const isAlreadyLiked = isPostLiked(postId);

    try {
      if (isAlreadyLiked) {
        await sbFetch(
          "/rest/v1/post_likes?post_id=eq." + encodeURIComponent(postId) +
            "&player_id=eq." + encodeURIComponent(activeHandle),
          { method: "DELETE" }
        );
      } else {
        await sbFetch("/rest/v1/post_likes", {
          method: "POST",
          body: JSON.stringify({ post_id: postId, player_id: activeHandle }),
        });
      }
    } catch (error) {
      const next = isAlreadyLiked
        ? likedPostIds.filter((id) => String(id) !== postId)
        : [...likedPostIds.map(String), postId];
      setLikedPostIds(next);
      writeLocalJson("vicetagram_likes_" + activeHandle, next);
      setPosts((prev) => prev.map((post) => (
        String(post.id) === postId
          ? { ...post, likes: Math.max(0, (Number(post.likes) || 0) + (isAlreadyLiked ? -1 : 1)) }
          : post
      )));
      setInfoMsg("Me gusta guardado en este dispositivo; falta sincronizar la migración de interacciones.");
      return;
    }

    setLikedPostIds((prev) => {
      const next = isAlreadyLiked
        ? prev.filter((id) => String(id) !== postId)
        : [...prev.map(String), postId];
      writeLocalJson("vicetagram_likes_" + activeHandle, next);
      return next;
    });
    setPosts((prev) => prev.map((post) => (
      String(post.id) === postId
        ? { ...post, likes: Math.max(0, (Number(post.likes) || 0) + (isAlreadyLiked ? -1 : 1)) }
        : post
    )));

  }

  async function toggleSavePost(pid) {
    const postId = String(pid);
    const isAlreadySaved = isPostSaved(postId);

    try {
      if (isAlreadySaved) {
        await sbFetch(
          "/rest/v1/saved_posts?post_id=eq." + encodeURIComponent(postId) +
            "&player_id=eq." + encodeURIComponent(activeHandle),
          { method: "DELETE" }
        );
      } else {
        await sbFetch("/rest/v1/saved_posts", {
          method: "POST",
          body: JSON.stringify({ post_id: postId, player_id: activeHandle }),
        });
      }
    } catch {
      const next = isAlreadySaved
        ? savedPostIds.filter((id) => String(id) !== postId)
        : [...savedPostIds.map(String), postId];
      setSavedPostIds(next);
      writeLocalJson("vicetagram_saved_" + activeHandle, next);
      setInfoMsg("Publicación guardada en este dispositivo; falta sincronizar la migración de interacciones.");
      return;
    }

    setSavedPostIds((prev) => {
      const next = isAlreadySaved
        ? prev.filter((id) => String(id) !== postId)
        : [...prev.map(String), postId];
      writeLocalJson("vicetagram_saved_" + activeHandle, next);
      return next;
    });
  }

  function toggleRepostPost(pid) {
    setRepostedPostIds((prev) => {
      const next = prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid];
      writeLocalJson(`vicetagram_reposts_${activeHandle}`, next);
      return next;
    });
  }

  async function addCommentToPost(pid, text, postAuthor = "") {
    if (isModerationRestricted) { setErrorMsg("Tu cuenta está temporalmente restringida para comentar."); return; }
    if (!text.trim()) return;
    const cleanComment = text.trim();
    const commentObj = { id: Date.now(), author: activeHandle, text: cleanComment };

    setPostComments((prev) => {
      const next = {
        ...prev,
        [pid]: [...(prev[pid] || []), commentObj],
      };
      writeLocalJson("vicetagram_comments_global", next);
      return next;
    });

    try {
      await sbFetch("/rest/v1/comments", {
        method: "POST",
        body: JSON.stringify({
          post_id: pid,
          player_id: activeHandle,
          body: cleanComment,
        }),
      });
    } catch {}


  }

  async function markNotificationRead(notificationId) {
    if (!notificationId) return;
    setNotifications((prev) => {
      const updated = prev.map((notification) =>
        String(notification.id) === String(notificationId) ? { ...notification, read: true } : notification
      );
      writeLocalJson("vicetagram_notifs_" + activeHandle, updated);
      return updated;
    });

    if (notificationsSyncAvailable && activeHandle) {
      try {
        await sbFetch(
          "/rest/v1/notifications?id=eq." + encodeURIComponent(notificationId) +
            "&recipient_player=eq." + encodeURIComponent(activeHandle),
          { method: "PATCH", body: JSON.stringify({ is_read: true }) }
        );
      } catch {}
    }
  }

  async function markAllNotificationsRead() {
    if (notificationsSyncAvailable && activeHandle) {
      try {
        await sbFetch(
          "/rest/v1/notifications?recipient_player=eq." + encodeURIComponent(activeHandle) + "&is_read=eq.false",
          {
            method: "PATCH",
            body: JSON.stringify({ is_read: true }),
          }
        );
        await syncNotifications(activeHandle);
        return;
      } catch {}
    }

    setNotifications((prev) => {
      const marked = prev.map((notification) => ({ ...notification, read: true }));
      writeLocalJson("vicetagram_notifs_" + activeHandle, marked);
      return marked;
    });
  }

  const viewedMediaItems = viewedPost ? getPostMediaItems(viewedPost) : [];
  const viewedMediaIndex = viewedPost ? getPostCarouselIndex(viewedPost.id, viewedMediaItems.length) : 0;

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadDmCount = unreadPeers.length;

  const myPosts = posts.filter((p) => p.player_id === activeHandle);
  const myFollowersList = friendRequests
    .filter((r) => r.to_player === activeHandle)
    .map((r) => r.from_player);
  const myFollowingList = friendRequests
    .filter((r) => r.from_player === activeHandle)
    .map((r) => r.to_player);

  const otherRegisteredUsers = directoryProfiles.filter(
    (p) => p.player_id && p.player_id !== activeHandle && !blockedUsers.includes(p.player_id)
  );

  const filteredDirectory = searchQuery.trim()
    ? otherRegisteredUsers.filter(
        (p) =>
          p.player_id.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          (p.display_name || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : otherRegisteredUsers;

  const normalizedExploreQuery = searchQuery.trim().toLocaleLowerCase();
  const filteredExplorePosts = posts.filter((post) => {
    if (blockedUsers.includes(post.player_id)) return false;
    if (!normalizedExploreQuery) return true;
    const author = directoryProfiles.find((profile) => profile.player_id === post.player_id);
    const searchable = [
      post.caption,
      post.player_id,
      author?.display_name,
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return searchable.includes(normalizedExploreQuery) ||
      (normalizedExploreQuery.startsWith("#") && searchable.includes(normalizedExploreQuery.slice(1)));
  });
  const trendingExploreTags = Array.from(new Set(
    posts.flatMap((post) => (String(post.caption || "").match(/#[\\p{L}\\p{N}_]+/gu) || [])
      .map((tag) => tag.toLocaleLowerCase()))
  )).slice(0, 8);

  const allConversationHandles = Array.from(
    new Set([...Object.keys(chatThreads), ...myFollowingList, ...myFollowersList])
  ).filter((h) => h && h !== activeHandle && !blockedUsers.includes(h));

  const filteredInboxHandles = allConversationHandles.filter((handle) => {
    const prof = directoryProfiles.find((p) => p.player_id === handle);
    const isConnected = myFollowingList.includes(handle) || myFollowersList.includes(handle);
    const isPrivatePeer = Boolean(prof?.is_private);
    const hasMessages = (chatThreads[handle] || []).length > 0;

    const matchesSearch =
      !inboxSearch.trim() ||
      handle.toLowerCase().includes(inboxSearch.trim().toLowerCase()) ||
      (prof?.display_name || "").toLowerCase().includes(inboxSearch.trim().toLowerCase());

    if (!matchesSearch) return false;

    if (inboxTab === "requests") {
      return !isConnected && (isPrivatePeer || hasMessages);
    }
    if (inboxTab === "general") {
      return isConnected && !closeFriends.includes(handle);
    }
    return isConnected || closeFriends.includes(handle) || hasMessages;
  }).sort((a, b) => {
    const aMessages = chatThreads[a] || [];
    const bMessages = chatThreads[b] || [];
    const aId = Number(aMessages[aMessages.length - 1]?.id) || 0;
    const bId = Number(bMessages[bMessages.length - 1]?.id) || 0;
    return bId - aId;
  });

  const inspectedPosts = inspectedUser
    ? posts.filter((p) => p.player_id === inspectedUser.player_id)
    : [];
  const inspectedFollowersCount = inspectedUser
    ? friendRequests.filter((r) => r.to_player === inspectedUser.player_id).length
    : 0;
  const inspectedFollowingCount = inspectedUser
    ? friendRequests.filter((r) => r.from_player === inspectedUser.player_id).length
    : 0;
  const isFollowingInspected = inspectedUser
    ? myFollowingList.includes(inspectedUser.player_id)
    : false;
  const inspectedActiveStory = inspectedUser
    ? activeStoriesList.find((s) => s.player_id === inspectedUser.player_id)
    : null;

  const displayedProfilePosts =
    profileGridTab === "saved"
      ? posts.filter((p) => isPostSaved(p.id))
      : profileGridTab === "repost"
      ? posts.filter((p) => repostedPostIds.includes(p.id))
      : myPosts;

  function matchesSettingsFilter(label, desc = "") {
    const q = settingsSearch.trim().toLowerCase();
    if (!q) return true;
    return `${label} ${desc}`.toLowerCase().includes(q);
  }

  const isFeedHomeView = screen === "app" && !inspectedUser && navTab === "feed";
  const isProfileView = screen === "app" && !inspectedUser && navTab === "profile";

  return (
    <main
      className={screen === "app" ? "vt-app-shell" : "vt-auth-shell"}
      style={{
        minHeight: "100vh",
        backgroundColor: theme.bgOuter,
        color: theme.text,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: "14px 8px",
      }}
    >
      <div
        className={screen === "app" ? "vt-app-frame" : "vt-auth-frame"}
        style={{
          width: "100%",
          maxWidth: "430px",
          minHeight: "760px",
          backgroundColor: theme.surface,
          borderRadius: "24px",
          border: `1px solid ${theme.border}`,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          position: "relative",
        }}
      >
        {screen === "app" && toastBanner && (
          <div
            onClick={() => {
              const target = toastBanner.target;
              const act = toastBanner.actionType;
              setToastBanner(null);
              if (act === "chat" && target) {
                markPeerAsRead(target);
                setActiveChatHandle(target);
                setNavTab("messages");
              } else if (act === "call" && target) {
                setActiveChatHandle(target);
                setNavTab("messages");
              } else {
                setNotificationsOpen(true);
              }
            }}
            style={{
              position: "absolute",
              top: "52px",
              left: "10px",
              right: "10px",
              zIndex: 55,
              padding: "10px 12px",
              borderRadius: "16px",
              backgroundColor: "rgba(24, 24, 27, 0.95)",
              border: "1px solid rgba(168, 85, 247, 0.55)",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              cursor: "pointer",
              boxShadow: "0 10px 25px rgba(0,0,0,0.55)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
              <span style={{ fontSize: "16px" }}>🔔</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "12px", fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {toastBanner.title}
                </div>
                <div style={{ fontSize: "11px", color: "#D4D4D8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {toastBanner.detail}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setToastBanner(null);
              }}
              style={{ border: "none", background: "transparent", color: "#A1A1AA", fontSize: "14px", cursor: "pointer" }}
            >
              ✕
            </button>
          </div>
        )}

        {screen === "app" && callState.status !== "idle" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 60,
              background: "linear-gradient(180deg, #1E1B4B 0%, #09090B 65%, #000000 100%)",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "24px 18px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#D4D4D8" }}>
              <span>{callState.type === "video" ? "📹 Videollamada Vicetagram" : "📞 Llamada de voz Vicetagram"}</span>
              <span>
                {callState.status === "connected"
                  ? formatDuration(callState.seconds)
                  : callState.status === "ringing_in"
                  ? "Llamada entrante..."
                  : callState.status === "connecting"
                  ? "Conectando audio/video..."
                  : "Llamando..."}
              </span>
            </div>

            <div style={{ display: "grid", justifyItems: "center", gap: "14px", textAlign: "center", position: "relative" }}>
              {callState.type === "video" && !callState.cameraOff && callState.mediaMode === "real" && (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: "100%",
                    maxHeight: "290px",
                    borderRadius: "18px",
                    objectFit: "cover",
                    backgroundColor: "#18181B",
                    border: "1px solid rgba(255,255,255,0.2)",
                  }}
                />
              )}
              <video ref={remoteVideoRef} autoPlay playsInline style={{ width: callState.mediaMode === "real" ? "100%" : "0px", maxHeight: "160px", borderRadius: "14px", display: callState.mediaMode === "real" ? "block" : "none" }} />

              {(callState.type !== "video" || callState.cameraOff || callState.mediaMode !== "real") && (
                <AvatarImage
                  src={directoryProfiles.find((p) => p.player_id === callState.peer)?.avatar_url || ""}
                  label={callState.peer}
                  size={112}
                  ring={true}
                />
              )}

              <div>
                <div style={{ fontSize: "20px", fontWeight: 900 }}>@{callState.peer}</div>
                <div style={{ fontSize: "12px", color: "#A1A1AA", marginTop: "4px" }}>
                  {callState.status === "connected"
                    ? "Conexión WebRTC establecida"
                    : callState.status === "ringing_in"
                    ? "Responde para iniciar la conversación"
                    : callState.status === "connecting"
                    ? "Negociando conexión entre dispositivos..."
                    : "Esperando respuesta..."}
                </div>
              </div>
            </div>

            {callState.status === "ringing_in" ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                <button
                  type="button"
                  onClick={() => endOrDeclineCall()}
                  style={{
                    padding: "14px",
                    borderRadius: "999px",
                    border: "none",
                    backgroundColor: "#DC2626",
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  Rechazar
                </button>
                <button
                  type="button"
                  onClick={acceptIncomingCall}
                  style={{
                    padding: "14px",
                    borderRadius: "999px",
                    border: "none",
                    backgroundColor: "#16A34A",
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  Aceptar
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={toggleCallMute}
                    style={{
                      padding: "11px 8px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: callState.muted ? "#FFFFFF" : "rgba(255,255,255,0.12)",
                      color: callState.muted ? "#09090B" : "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    {callState.muted ? "🔇 Mic OFF" : "🎤 Mic ON"}
                  </button>
                  <button
                    type="button"
                    onClick={toggleCallCamera}
                    style={{
                      padding: "11px 8px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: !callState.cameraOff ? "#A855F7" : "rgba(255,255,255,0.12)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    {callState.cameraOff ? "📷 Cam OFF" : "📹 Cam ON"}
                  </button>
                  <button
                    type="button"
                    onClick={switchCallCameraFacing}
                    style={{
                      padding: "11px 8px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(255,255,255,0.12)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    🔄 {callState.facingMode === "user" ? "Frontal" : "Trasera"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => endOrDeclineCall()}
                  style={{
                    padding: "14px",
                    borderRadius: "999px",
                    border: "none",
                    backgroundColor: "#DC2626",
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  Colgar
                </button>
              </div>
            )}
          </div>
        )}

        {screen === "app" && isFeedHomeView ? (
          <div
            style={{
              padding: "12px 16px 6px",
              display: "grid",
              gridTemplateColumns: "36px 1fr 36px",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              onClick={() => setStoryComposerOpen(true)}
              aria-label="Subir historia"
              style={{
                border: "none",
                background: "transparent",
                color: theme.text,
                fontSize: "26px",
                lineHeight: 1,
                fontWeight: 300,
                cursor: "pointer",
                padding: 0,
                textAlign: "left",
              }}
            >
              +
            </button>

            <div style={{ textAlign: "center" }}>
              <VicetagramWordmark dark={darkMode} />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(true);
                }}
                aria-label="Centro de notificaciones"
                style={{
                  position: "relative",
                  border: "none",
                  background: "transparent",
                  color: theme.text,
                  fontSize: "22px",
                  lineHeight: 1,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                ♡
                {unreadNotifCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: "-4px",
                      right: "-6px",
                      backgroundColor: "#EF4444",
                      color: "#FFFFFF",
                      borderRadius: "999px",
                      padding: "1px 4px",
                      fontSize: "9px",
                      fontWeight: 900,
                    }}
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : screen === "app" && !isProfileView ? (
          <div
            style={{
              padding: "10px 14px",
              borderBottom: `1px solid ${theme.border}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setInspectedUser(null);
                setActiveChatHandle(null);
                setActiveSubModal(null);
                setNavTab("feed");
              }}
              style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
            >
              <VicetagramWordmark dark={darkMode} />
            </button>

            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(true);
                }}
                style={{
                  position: "relative",
                  padding: "5px 8px",
                  borderRadius: "999px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.elevated,
                  color: theme.text,
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ♡
                {unreadNotifCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: "-4px",
                      right: "-4px",
                      backgroundColor: "#EF4444",
                      color: "#FFFFFF",
                      borderRadius: "999px",
                      padding: "1px 5px",
                      fontSize: "10px",
                      fontWeight: 900,
                    }}
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveSubModal("accessibility")}
                style={{
                  padding: "5px 9px",
                  borderRadius: "999px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.elevated,
                  color: theme.text,
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {darkMode ? "Claro" : "Oscuro"}
              </button>
            </div>
          </div>
        ) : null}

        {errorMsg && (
          <div
            role="alert"
            style={{
              margin: "10px 14px 0",
              backgroundColor: "rgba(185, 28, 28, 0.24)",
              border: "1px solid #EF4444",
              color: "#FCA5A5",
              padding: "8px 10px",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 600,
              zIndex: 5,
            }}
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div
            style={{
              margin: "10px 14px 0",
              backgroundColor: "rgba(126, 34, 206, 0.28)",
              border: "1px solid #A855F7",
              color: "#F3E8FF",
              padding: "8px 10px",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 600,
              zIndex: 5,
            }}
          >
            {infoMsg}
          </div>
        )}

        {screen === "banned" && (
          <div style={{ padding: "28px 18px", textAlign: "center", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "18px", fontWeight: 900, color: "#EF4444" }}>
              CUENTA SUSPENDIDA POR REVISIÓN ADMINISTRATIVA
            </div>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <GoldStarRow count={5} size={22} />
            </div>
            <p style={{ margin: 0, fontSize: "13px", color: theme.muted }}>
              El acceso a esta cuenta está suspendido por una decisión administrativa.
            </p>
            <button
              type="button"
              onClick={() => {
                setCurrentUser(null);
                setScreen("auth");
              }}
              style={{
                padding: "10px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#DC2626",
                color: "#FFFFFF",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Volver a iniciar sesión
            </button>
          </div>
        )}

        {screen === "auth" && (
          <div
            style={{
              position: "relative",
              flex: 1,
              minHeight: "760px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "20px 18px",
              background: "linear-gradient(160deg, #F59E0B 0%, #EC4899 52%, #581C87 100%)",
              overflow: "hidden",
            }}
          >
            {!loginBgError && (
              <img
                src={LOGIN_BG_SRC}
                alt="Vice City fondo"
                onError={() => setLoginBgError(true)}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center",
                  zIndex: 0,
                }}
              />
            )}

            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(18,8,28,0.12) 0%, rgba(18,8,28,0.22) 55%, rgba(18,8,28,0.36) 100%)",
                zIndex: 1,
              }}
            />

            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <VicetagramWordmark dark={true} />
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#F5D0FE", letterSpacing: "0.04em" }}>
                VICE CITY ONLINE
              </span>
            </div>

            <div
              style={{
                position: "relative",
                zIndex: 2,
                backgroundColor: "rgba(12, 12, 14, 0.72)",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                borderRadius: "18px",
                padding: "16px",
                display: "grid",
                gap: "14px",
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: "1px solid rgba(255,255,255,0.14)" }}>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("login");
                    setErrorMsg("");
                  }}
                  style={{
                    padding: "10px",
                    border: "none",
                    borderBottom: authTab === "login" ? "2px solid #E879F9" : "2px solid transparent",
                    background: "transparent",
                    color: authTab === "login" ? "#FFFFFF" : "#D4D4D8",
                    fontWeight: 800,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab("register");
                    setErrorMsg("");
                  }}
                  style={{
                    padding: "10px",
                    border: "none",
                    borderBottom: authTab === "register" ? "2px solid #E879F9" : "2px solid transparent",
                    background: "transparent",
                    color: authTab === "register" ? "#FFFFFF" : "#D4D4D8",
                    fontWeight: 800,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Registrarse
                </button>
              </div>

              {authTab === "login" ? (
                <form onSubmit={handleLoginSubmit} style={{ display: "grid", gap: "10px" }}>
                  <input id="vicetagram-field-1"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <input id="vicetagram-field-2"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contraseña"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      padding: "11px",
                      borderRadius: "10px",
                      border: "none",
                      background: "linear-gradient(90deg, #7E22CE 0%, #DB2777 100%)",
                      color: "#FFFFFF",
                      fontWeight: 800,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    {loading ? "Entrando..." : "Entrar"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      setInfoMsg("");
                      setRecoverEmail(email);
                      setRecoverStep("request");
                      setScreen("recover");
                    }}
                    style={{
                      marginTop: "2px",
                      padding: "8px",
                      border: "none",
                      background: "transparent",
                      color: "#F0ABFC",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    ¿Olvidaste tu contraseña? Recuperar con correo
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} style={{ display: "grid", gap: "10px" }}>
                  <input id="vicetagram-field-3"
                    type="text"
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    placeholder="Usuario único (ej. NixcoxD)"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <input id="vicetagram-field-4"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Nombre visible en el perfil"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "grid", gap: "6px" }}>
                    <label htmlFor="vicetagram-psn-id" style={{ color: "#E4E4E7", fontSize: "12px", fontWeight: 700 }}>
                      ID de PlayStation Network (opcional)
                    </label>
                    <input
                      id="vicetagram-psn-id"
                      type="text"
                      value={psnOnlineId}
                      onChange={(e) => setPsnOnlineId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16))}
                      placeholder="Ej. Nixco_Neitor"
                      autoComplete="off"
                      maxLength={16}
                      style={{
                        width: "100%",
                        padding: "11px 12px",
                        borderRadius: "10px",
                        border: "1px solid rgba(255,255,255,0.18)",
                        backgroundColor: "rgba(28, 28, 30, 0.88)",
                        color: "#FFFFFF",
                        fontSize: "13px",
                        boxSizing: "border-box",
                      }}
                    />
                    <span style={{ color: "#A1A1AA", fontSize: "11px", lineHeight: 1.4 }}>
                      Guardaremos tu identificador como pendiente de verificación. La conexión oficial con Sony se habilitará cuando Vicetagram tenga acceso autorizado; nunca solicitaremos tu contraseña de PlayStation.
                    </span>
                  </div>
                  <input id="vicetagram-field-5"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <input id="vicetagram-field-6"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contraseña (8+ letras, 1 mayúscula, 1 número)"
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#E4E4E7" }}>
                    <span>{pwdChecks.minLength ? "✓ 8+ letras" : "8+ letras"}</span>
                    <span>{pwdChecks.hasUpper ? "✓ 1 mayúscula" : "1 mayúscula"}</span>
                    <span>{pwdChecks.hasNumber ? "✓ 1 número" : "1 número"}</span>
                  </div>
                  <select id="vicetagram-field-7"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.18)",
                      backgroundColor: "rgba(28, 28, 30, 0.88)",
                      color: "#FFFFFF",
                      fontSize: "13px",
                    }}
                  >
                    <option value="cuenta básica">cuenta básica</option>
                    <option value="creador de capturas">creador de capturas</option>
                  </select>
                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      padding: "11px",
                      borderRadius: "10px",
                      border: "none",
                      background: "linear-gradient(90deg, #7E22CE 0%, #DB2777 100%)",
                      color: "#FFFFFF",
                      fontWeight: 800,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    {loading ? "Creando perfil..." : "Crear perfil y enviar código 2FA"}
                  </button>
                </form>
              )}
            </div>

            <div style={{ position: "relative", zIndex: 2, textAlign: "center", fontSize: "11px", color: "#E4E4E7" }}>
              Comparte tu mundo en Vice City · Comunidad GTA VI Online
            </div>
          </div>
        )}

        {screen === "recover" && (
          <div style={{ padding: "22px 18px", display: "grid", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "15px" }}>Recuperar contraseña</strong>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg("");
                  setInfoMsg("");
                  setScreen("auth");
                }}
                style={{
                  border: "none",
                  background: "transparent",
                  color: theme.muted,
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ‹ Volver
              </button>
            </div>

            {recoverStep === "request" ? (
              <form onSubmit={handleRequestPasswordRecovery} style={{ display: "grid", gap: "10px" }}>
                <div style={{ fontSize: "12px", color: theme.muted }}>
                  Escribe tu correo electrónico para enviar el código de recuperación.
                </div>
                <input id="vicetagram-field-8"
                  type="email"
                  value={recoverEmail}
                  onChange={(e) => setRecoverEmail(e.target.value)}
                  placeholder="tu-correo@ejemplo.com"
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    padding: "11px",
                    borderRadius: "10px",
                    border: "none",
                    background: "linear-gradient(90deg, #581C87 0%, #A21CAF 55%, #DB2777 100%)",
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  {loading ? "Enviando..." : "Enviar recuperación al correo"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} style={{ display: "grid", gap: "10px" }}>
                <div style={{ fontSize: "12px", color: theme.muted }}>
                  Correo: <strong>{recoverEmail}</strong>
                </div>
                <input id="vicetagram-field-9"
                  type="text"
                  maxLength={6}
                  value={recoverCodeInput}
                  onChange={(e) => setRecoverCodeInput(e.target.value)}
                  placeholder="Código de 6 dígitos"
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: "14px",
                    letterSpacing: "3px",
                    boxSizing: "border-box",
                  }}
                />
                <input id="vicetagram-field-10"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nueva contraseña (8+ letras, 1 mayúscula, 1 número)"
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <input id="vicetagram-field-11"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmar nueva contraseña"
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    padding: "11px",
                    borderRadius: "10px",
                    border: "none",
                    background: "linear-gradient(90deg, #581C87 0%, #DB2777 100%)",
                    color: "#FFFFFF",
                    fontWeight: 800,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  {loading ? "Guardando..." : "Guardar nueva contraseña"}
                </button>
              </form>
            )}
          </div>
        )}

        {screen === "app" && viewedPost && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 40,
              backgroundColor: theme.surface,
              color: theme.text,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflowY: "auto",
            }}
          >
            <div>
              <div
                style={{
                  padding: "12px 14px",
                  borderBottom: `1px solid ${theme.border}`,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <button
                  type="button"
                  onClick={() => setViewedPost(null)}
                  style={{ border: "none", background: "transparent", color: theme.text, fontWeight: 800, fontSize: "15px", cursor: "pointer" }}
                >
                  ‹ Cerrar
                </button>
                <strong style={{ fontSize: "14px" }}>Publicación de @{viewedPost.player_id}</strong>
                {viewedPost.player_id === activeHandle ? (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(viewedPost)}
                    style={{ border: "none", background: "transparent", color: "#EF4444", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                  >
                    Eliminar
                  </button>
                ) : (
                  <span style={{ width: "44px" }} />
                )}
              </div>

              {viewedPost.media_type === "video" && viewedPost.video_url ? (
                <div style={{ backgroundColor: "#000000", display: "flex", justifyContent: "center" }}>
                  <video
                    src={viewedPost.video_url}
                    controls
                    autoPlay
                    playsInline
                    onPlay={() => { void recordPostView(viewedPost); }}
                    style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", display: "block" }}
                  />
                </div>
              ) : viewedMediaItems.length > 0 ? (
                <div
                  onDoubleClick={() => {
                    if (!isPostLiked(viewedPost.id)) {
                      toggleLikePost(viewedPost.id, viewedPost.player_id);
                      setInfoMsg("Te gustó esta foto ♥");
                    }
                  }}
                  style={{ backgroundColor: "#000000", display: "flex", justifyContent: "center", position: "relative" }}
                >
                  <img
                    src={viewedMediaItems[viewedMediaIndex] || viewedMediaItems[0]}
                    alt={"Captura " + (viewedMediaIndex + 1)}
                    style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", display: "block" }}
                  />
                  {viewedMediaItems.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Imagen anterior"
                        onClick={() => movePostCarousel(viewedPost.id, -1, viewedMediaItems.length)}
                        style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", border: "none", borderRadius: "50%", width: "36px", height: "36px", backgroundColor: "rgba(0,0,0,.6)", color: "#FFFFFF", cursor: "pointer" }}
                      >‹</button>
                      <button
                        type="button"
                        aria-label="Imagen siguiente"
                        onClick={() => movePostCarousel(viewedPost.id, 1, viewedMediaItems.length)}
                        style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", border: "none", borderRadius: "50%", width: "36px", height: "36px", backgroundColor: "rgba(0,0,0,.6)", color: "#FFFFFF", cursor: "pointer" }}
                      >›</button>
                      <div style={{ position: "absolute", bottom: "12px", left: "50%", transform: "translateX(-50%)", padding: "4px 10px", borderRadius: "20px", backgroundColor: "rgba(0,0,0,.65)", color: "#FFFFFF", fontSize: "12px" }}>
                        {viewedMediaIndex + 1}/{viewedMediaItems.length}
                      </div>
                    </>
                  )}
                </div>
              ) : null}

              <div style={{ padding: "12px 14px", display: "grid", gap: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => toggleLikePost(viewedPost.id, viewedPost.player_id)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: isPostLiked(viewedPost.id) ? "#EF4444" : theme.text,
                        fontSize: "20px",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      {isPostLiked(viewedPost.id) ? "♥" : "♡"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRepostPost(viewedPost.id)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: repostedPostIds.includes(viewedPost.id) ? "#A855F7" : theme.text,
                        fontSize: "19px",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      ⇄
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSavePost(viewedPost.id)}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: isPostSaved(viewedPost.id) ? "#F59E0B" : theme.text,
                      fontSize: "19px",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    🔖
                  </button>
                </div>

                <div style={{ fontSize: "13px" }}>
                  <strong>@{viewedPost.player_id}</strong>{" "}
                  <span style={{ color: theme.muted }}>{viewedPost.caption || "Sin descripción"}</span>
                </div>
                {viewedPost.media_type === "video" && viewedPost.player_id === activeHandle && (
                  <div style={{ fontSize: "11px", color: theme.muted }}>
                    {viewedPost.views_count || 0} visualizaciones
                  </div>
                )}

                <div style={{ display: "grid", gap: "6px", borderTop: `1px solid ${theme.border}`, paddingTop: "8px" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: theme.muted }}>Comentarios</div>
                  {(postComments[viewedPost.id] || []).length === 0 ? (
                    <div style={{ fontSize: "12px", color: theme.muted }}>Sé el primero en comentar.</div>
                  ) : (
                    (postComments[viewedPost.id] || []).map((c, idx) => (
                      <div key={c.id || idx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", fontSize: "12px" }}>
                        <span><strong>@{c.author}:</strong> {c.text}</span>
                        <button type="button" onClick={() => toggleLikeComment(c.id)} disabled={!c.id || !/^[0-9a-f-]{36}$/i.test(String(c.id))} aria-label="Me gusta al comentario" style={{ border: "none", background: "transparent", color: commentLikes.mine.includes(String(c.id)) ? "#F43F5E" : theme.muted, cursor: c.id ? "pointer" : "default", padding: "3px 5px", whiteSpace: "nowrap" }}>♥ {commentLikes.counts[String(c.id)] || 0}</button>
                      </div>
                    ))
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentDraft.trim()) return;
                      addCommentToPost(viewedPost.id, commentDraft, viewedPost.player_id);
                      setCommentDraft("");
                    }}
                    style={{ display: "flex", gap: "6px", marginTop: "4px" }}
                  >
                    <input id="vicetagram-field-13"
                      type="text"
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      placeholder="Agrega un comentario..."
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        borderRadius: "10px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        fontSize: "12px",
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: "8px 12px",
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.accentPurple,
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Publicar
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {screen === "app" && enlargedAvatar && (
          <div
            onClick={() => setEnlargedAvatar(null)}
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 42,
              backgroundColor: "rgba(0,0,0,0.92)",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>@{enlargedAvatar.handle}</strong>
              <button
                type="button"
                onClick={() => setEnlargedAvatar(null)}
                style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
            <div style={{ display: "grid", justifyItems: "center", gap: "12px" }}>
              <AvatarImage src={enlargedAvatar.url} label={enlargedAvatar.label} size={240} ring={true} />
              <div style={{ fontSize: "14px", fontWeight: 700 }}>{enlargedAvatar.label}</div>
            </div>
            <div style={{ textAlign: "center", fontSize: "12px", color: "#A1A1AA" }}>
              Toca en cualquier lugar para cerrar
            </div>
          </div>
        )}

        {screen === "app" && storyComposerOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: theme.surface,
              color: theme.text,
              padding: "16px",
              display: "grid",
              alignContent: "start",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Nueva Historia (24 horas en línea)</strong>
              <button
                type="button"
                onClick={() => setStoryComposerOpen(false)}
                style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
            <div style={{ fontSize: "12px", color: theme.muted }}>
              Tu historia estará visible durante 24 horas y después se guardará automáticamente en tus Recuerdos.
            </div>
            <form onSubmit={handlePublishStory} style={{ display: "grid", gap: "10px" }}>
              <input id="vicetagram-field-14"
                type="file"
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                onChange={(e) => setStoryImageFile(e.target.files?.[0] || null)}
                style={{ fontSize: "12px", color: theme.text }}
              />
              <input id="vicetagram-field-15"
                type="text"
                value={storyTextDraft}
                onChange={(e) => setStoryTextDraft(e.target.value.slice(0, 1000))}
                placeholder="Texto o estado de tu historia..."
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  fontSize: "13px",
                }}
              />
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                <input id="vicetagram-field-16"
                  type="checkbox"
                  checked={storyCloseFriendsOnly}
                  onChange={(e) => setStoryCloseFriendsOnly(e.target.checked)}
                />
                Solo Mejores Amigos (aro verde)
              </label>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: "11px",
                  borderRadius: "10px",
                  border: "none",
                  background: "linear-gradient(90deg, #581C87 0%, #DB2777 100%)",
                  color: "#FFFFFF",
                  fontWeight: 800,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                {loading ? "Publicando..." : "Subir historia por 24h"}
              </button>
            </form>
          </div>
        )}

        {screen === "app" && memoriesModalOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: theme.surface,
              color: theme.text,
              padding: "16px",
              display: "grid",
              alignContent: "start",
              gap: "12px",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Recuerdos y Archivo de Historias</strong>
              <button
                type="button"
                onClick={() => setMemoriesModalOpen(false)}
                style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
            {myMemoryStories.length === 0 ? (
              <div style={{ padding: "24px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                Aún no tienes historias en tus Recuerdos.
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {myMemoryStories.map((st) => {
                  const isActive = st.expires_at > Date.now();
                  return (
                    <div
                      key={st.id}
                      style={{
                        borderRadius: "12px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.card,
                        padding: "8px",
                        display: "grid",
                        gap: "6px",
                      }}
                    >
                      <div style={{ fontSize: "10px", fontWeight: 700, color: isActive ? "#10B981" : theme.muted }}>
                        {isActive ? `En línea · ${formatTimeRemaining(st.expires_at)}` : "En Recuerdos"}
                      </div>
                      {st.image_url ? (
                        <img
                          src={st.image_url}
                          alt="Recuerdo"
                          onClick={() => { void openStory(st); }}
                          style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "8px", cursor: "pointer" }}
                        />
                      ) : (
                        <div
                          onClick={() => { void openStory(st); }}
                          style={{
                            height: "120px",
                            borderRadius: "8px",
                            background: "linear-gradient(135deg, #4A235A, #EC4899)",
                            color: "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "8px",
                            textAlign: "center",
                            fontSize: "12px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {st.text || "Historia"}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePinHighlight(st)}
                        style={{
                          padding: "5px 8px",
                          borderRadius: "8px",
                          border: "none",
                          backgroundColor: theme.elevated,
                          color: theme.text,
                          fontSize: "11px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        + Destacar en perfil
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {screen === "app" && notificationsOpen && (
          <div
            className="vt-notifications-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Centro de notificaciones"
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: theme.surface,
              color: theme.text,
              padding: "16px",
              display: "grid",
              alignContent: "start",
              gap: "12px",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div className="vt-notifications-heading">
                <div>
                  <strong>Centro de notificaciones</strong>
                  <span>{unreadNotifCount > 0 ? unreadNotifCount + " sin leer" : "Estás al día"}</span>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => {
                    void markAllNotificationsRead();
                  }}
                  style={{
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.elevated,
                    color: "#C084FC",
                    borderRadius: "8px",
                    padding: "4px 8px",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Marcar leídas
                </button>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  aria-label="Cerrar notificaciones"
                  style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer", minWidth: "40px", minHeight: "40px" }}
                >
                  ✕
                </button>
                </div>
              </div>
            </div>
            <div className="vt-notification-filters" role="group" aria-label="Filtrar notificaciones">
              <button type="button" aria-pressed={notificationFilter === "all"} className={notificationFilter === "all" ? "is-active" : ""} onClick={() => setNotificationFilter("all")}>Todas</button>
              <button type="button" aria-pressed={notificationFilter === "unread"} className={notificationFilter === "unread" ? "is-active" : ""} onClick={() => setNotificationFilter("unread")}>No leídas ({unreadNotifCount})</button>
            </div>

            {friendRequests.some((request) => request.to_player === activeHandle && request.status === "pending") && (
              <section style={{ display: "grid", gap: "8px", padding: "12px", borderRadius: "12px", border: "1px solid " + theme.border, backgroundColor: theme.card }}>
                <strong style={{ fontSize: "13px" }}>Solicitudes de seguimiento</strong>
                {friendRequests
                  .filter((request) => request.to_player === activeHandle && request.status === "pending")
                  .map((request) => (
                    <div key={request.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "12px" }}>@{request.from_player} quiere seguirte</span>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button type="button" onClick={() => respondToFriendRequest(request.id, "accepted")} style={{ border: "none", borderRadius: "8px", padding: "7px 10px", background: "#7C3AED", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Aceptar</button>
                        <button type="button" onClick={() => respondToFriendRequest(request.id, "declined")} style={{ border: "1px solid " + theme.border, borderRadius: "8px", padding: "7px 10px", background: "transparent", color: theme.text, fontWeight: 700, cursor: "pointer" }}>Rechazar</button>
                      </div>
                    </div>
                  ))}
              </section>
            )}

            {notifications.filter((n) => notificationFilter === "all" || !n.read).length === 0 ? (
              <div className="vt-notifications-empty">
                <span aria-hidden="true">♡</span>
                <strong>{notificationFilter === "unread" ? "No tienes notificaciones pendientes" : "No tienes notificaciones todavía"}</strong>
                <p>Cuando haya actividad en tu cuenta, aparecerá aquí.</p>
              </div>
            ) : (
              <div className="vt-notification-list">
                {notifications.filter((n) => notificationFilter === "all" || !n.read).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className={"vt-notification-item" + (!n.read ? " is-unread" : "")}
                    onClick={() => {
                      void markNotificationRead(n.id);
                      setNotificationsOpen(false);
                      if ((n.actionType === "chat" || n.actionType === "call") && n.target) {
                        markPeerAsRead(n.target);
                        setActiveChatHandle(n.target);
                        setNavTab("messages");
                      } else if (n.actionType === "post" && n.target) {
                        const foundP = posts.find((p) => p.id === n.target);
                        if (foundP) setViewedPost(foundP);
                      }
                    }}
                    style={{
                      padding: "12px",
                      borderRadius: "14px",
                      border: `1px solid ${!n.read ? "#A855F7" : theme.border}`,
                      backgroundColor: !n.read ? theme.elevated : theme.card,
                      color: theme.text,
                      textAlign: "left",
                      cursor: "pointer",
                      display: "grid",
                      gap: "5px",
                      width: "100%",
                      minHeight: "68px",
                    }}
                  >
                    <div className="vt-notification-item-top">
                      <strong>{n.title}</strong>
                      <span style={{ color: theme.muted }}>{n.time}</span>
                    </div>
                    <div style={{ fontSize: "12px", color: theme.muted, lineHeight: 1.45 }}>{n.detail}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {screen === "app" && profileConnectionsOpen && (
          <div className="vt-profile-connections-backdrop" role="presentation" onClick={() => setProfileConnectionsOpen(false)}>
            <section className="vt-profile-connections" role="dialog" aria-modal="true" aria-label="Seguidores y seguidos" onClick={(e) => e.stopPropagation()}>
              <div className="vt-profile-connections-heading">
                <strong>{profileConnectionsTab === "followers" ? "Seguidores" : "Seguidos"}</strong>
                <button type="button" aria-label="Cerrar lista" onClick={() => setProfileConnectionsOpen(false)}>✕</button>
              </div>
              <div className="vt-profile-connections-tabs">
                <button type="button" className={profileConnectionsTab === "followers" ? "is-active" : ""} aria-pressed={profileConnectionsTab === "followers"} onClick={() => setProfileConnectionsTab("followers")}>Seguidores ({myFollowersList.length})</button>
                <button type="button" className={profileConnectionsTab === "following" ? "is-active" : ""} aria-pressed={profileConnectionsTab === "following"} onClick={() => setProfileConnectionsTab("following")}>Seguidos ({myFollowingList.length})</button>
              </div>
              <div className="vt-profile-connections-list">
                {(profileConnectionsTab === "followers" ? myFollowersList : myFollowingList).length === 0 ? (
                  <p className="vt-profile-connections-empty">Todavía no hay cuentas en esta lista.</p>
                ) : (profileConnectionsTab === "followers" ? myFollowersList : myFollowingList).map((handle) => {
                  const profile = directoryProfiles.find((item) => item.player_id === handle);
                  return (
                    <button key={handle} type="button" className="vt-profile-connection-row" onClick={() => {
                      setProfileConnectionsOpen(false);
                      if (profile) { setInspectedUser(profile); setInspectedTab("posts"); }
                      else { setSearchQuery(handle); setNavTab("search"); }
                    }}>
                      <AvatarImage src={profile?.avatar_url} label={profile?.display_name || handle} size={42} />
                      <span><strong>{profile?.display_name || handle}</strong><small>@{handle}</small></span>
                      <span aria-hidden="true">›</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {screen === "app" && quickNoteModalOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: "rgba(0,0,0,0.8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                mergeProfileCache(activeHandle, { note_bubble: noteBubble });
                try {
                  await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
                    method: "PATCH",
                    body: JSON.stringify({ note_bubble: noteBubble }),
                  });
                } catch {}
                setQuickNoteModalOpen(false);
                setInfoMsg("Nota actualizada en tu perfil.");
              }}
              style={{
                width: "100%",
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`,
                borderRadius: "16px",
                padding: "16px",
                display: "grid",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>Comparte una nota (24h)</strong>
                <button
                  type="button"
                  onClick={() => setQuickNoteModalOpen(false)}
                  style={{ border: "none", background: "transparent", color: theme.text, fontSize: "16px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
              <input id="vicetagram-field-17"
                type="text"
                maxLength={60}
                value={noteBubble}
                onChange={(e) => setNoteBubble(e.target.value)}
                placeholder="¿Qué estás haciendo o escuchando?"
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  fontSize: "13px",
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "10px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: theme.accentPurple,
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Compartir nota
              </button>
            </form>
          </div>
        )}

        {screen === "app" && shareModalOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: "rgba(0,0,0,0.85)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
            }}
          >
            <div
              style={{
                width: "100%",
                backgroundColor: theme.card,
                border: `1px solid ${theme.border}`,
                borderRadius: "18px",
                padding: "18px",
                display: "grid",
                gap: "12px",
                textAlign: "center",
                justifyItems: "center",
              }}
            >
              <AvatarImage src={avatarUrl} label={activeDisplayName} size={74} ring={true} />
              <div style={{ fontWeight: 900, fontSize: "16px" }}>@{activeHandle}</div>
              <div style={{ fontSize: "12px", color: theme.muted }}>
                {privateAccount ? "🔒 Cuenta Privada" : "🌐 Cuenta Pública"} · VICETAGRAM
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    navigator.clipboard.writeText(`@${activeHandle} en Vicetagram`).catch(() => {});
                  }
                  setShareModalOpen(false);
                  setInfoMsg(`Usuario @${activeHandle} copiado al portapapeles.`);
                }}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: theme.accentPurple,
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Copiar usuario y enlace
              </button>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                style={{ border: "none", background: "transparent", color: theme.muted, fontSize: "12px", cursor: "pointer" }}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {screen === "app" && reportModalOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 85,
              backgroundColor: "rgba(0,0,0,.72)",
              display: "grid",
              placeItems: "center",
              padding: "18px",
            }}
          >
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                await submitUserReport();
              }}
              style={{
                width: "min(100%, 420px)",
                backgroundColor: theme.card,
                color: theme.text,
                border: "1px solid " + theme.border,
                borderRadius: "18px",
                padding: "18px",
                display: "grid",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                <strong>Reportar a @{reportTargetHandle}</strong>
                <button type="button" onClick={() => setReportModalOpen(false)} style={{ border: "none", background: "transparent", color: theme.text, cursor: "pointer", fontSize: "18px" }}>✕</button>
              </div>
              <label style={{ display: "grid", gap: "6px", fontSize: "12px", color: theme.muted }}>
                Motivo del reporte
                <select
                  value={reportReason}
                  onChange={(event) => setReportReason(event.target.value)}
                  style={{ padding: "10px", borderRadius: "10px", border: "1px solid " + theme.border, backgroundColor: theme.elevated, color: theme.text }}
                >
                  <option value="spam">Spam o estafa</option>
                  <option value="harassment">Acoso o amenazas</option>
                  <option value="impersonation">Suplantación de identidad</option>
                  <option value="inappropriate_content">Contenido inapropiado</option>
                  <option value="cheating">Trampas o conducta abusiva</option>
                  <option value="other">Otro motivo</option>
                </select>
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "12px", color: theme.muted }}>
                Detalles (opcional)
                <textarea
                  value={reportDetails}
                  onChange={(event) => setReportDetails(event.target.value.slice(0, 1000))}
                  rows={4}
                  placeholder="Describe brevemente lo ocurrido..."
                  style={{ padding: "10px", borderRadius: "10px", border: "1px solid " + theme.border, backgroundColor: theme.elevated, color: theme.text, resize: "vertical" }}
                />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" onClick={() => setReportModalOpen(false)} style={{ padding: "9px 12px", borderRadius: "10px", border: "1px solid " + theme.border, backgroundColor: "transparent", color: theme.text, cursor: "pointer" }}>Cancelar</button>
                <button type="submit" disabled={!reportTargetHandle} style={{ padding: "9px 12px", borderRadius: "10px", border: "none", backgroundColor: "#4F46E5", color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}>Enviar reporte</button>
              </div>
            </form>
          </div>
        )}

        {screen === "app" && storyViewer && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 41,
              backgroundColor: "#09090B",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "14px",
            }}
          >
            <div>
              <div style={{ height: "2px", backgroundColor: "rgba(255,255,255,0.6)", borderRadius: "999px", marginBottom: "12px" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <AvatarImage src={storyViewer.avatar_url} label={storyViewer.display_name || storyViewer.player_id} size={34} />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 700 }}>{storyViewer.player_id}</div>
                    <div style={{ fontSize: "11px", color: "#A1A1AA" }}>
                      {storyViewer.expires_at ? formatTimeRemaining(storyViewer.expires_at) : "Historia activa"}
                    </div>
                    {storyViewer.player_id === activeHandle && (
                      <div style={{ fontSize: "11px", color: "#F9A8D4" }}>
                        {(storyViewer.viewers || []).length} visualizaciones
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryViewer(null)}
                  style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ textAlign: "center", display: "grid", gap: "12px", justifyItems: "center" }}>
              {storyViewer.media_type === "video" && storyViewer.video_url ? (
                <video
                  src={storyViewer.video_url}
                  controls
                  autoPlay
                  playsInline
                  style={{ width: "100%", maxHeight: "65vh", objectFit: "contain", borderRadius: "14px", backgroundColor: "#000000" }}
                />
              ) : storyViewer.image_url ? (
                <img
                  src={storyViewer.image_url}
                  alt="Historia"
                  style={{ width: "100%", maxHeight: "420px", objectFit: "contain", borderRadius: "14px" }}
                />
              ) : (
                <AvatarImage src={storyViewer.avatar_url} label={storyViewer.display_name || storyViewer.player_id} size={170} ring={true} />
              )}
              <div style={{ fontSize: "15px", fontWeight: 700 }}>
                {storyViewer.text || storyViewer.note_bubble || "Historia"}
              </div>
            </div>

            {storyViewer.player_id !== activeHandle && (
              <>
                <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
                  {["❤️", "😂", "🔥", "😍", "👏"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      aria-label={"Reaccionar " + emoji}
                      onClick={async () => {
                        await sendRemoteDirectMessage(storyViewer.player_id, "Reaccionó a tu historia " + emoji);
                        setInfoMsg("Reacción " + emoji + " enviada a @" + storyViewer.player_id + ".");
                      }}
                      style={{ border: "1px solid rgba(255,255,255,.18)", backgroundColor: "#27272A", borderRadius: "999px", padding: "8px 11px", fontSize: "18px", cursor: "pointer" }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!storyReply.trim()) return;
                    await sendRemoteDirectMessage(
                      storyViewer.player_id,
                      "Respondió a tu historia: " + storyReply.trim()
                    );
                    setInfoMsg("Respuesta enviada a @" + storyViewer.player_id + ".");
                    setStoryReply("");
                  }}
                  style={{
                    backgroundColor: "#27272A",
                    borderRadius: "14px",
                    padding: "8px 12px",
                    display: "flex",
                    gap: "8px",
                  }}
                >
                  <input id="vicetagram-field-18"
                    type="text"
                    value={storyReply}
                    onChange={(e) => setStoryReply(e.target.value)}
                    placeholder="Responde a esta historia..."
                    style={{
                      flex: 1,
                      background: "transparent",
                      border: "none",
                      color: "#FFFFFF",
                      fontSize: "13px",
                      outline: "none",
                    }}
                  />
                  <button
                    type="submit"
                    style={{ border: "none", background: "transparent", color: "#F472B6", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                  >
                    Enviar
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {screen === "app" && activeSubModal && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 44,
              backgroundColor: "#000000",
              color: "#F5F5F5",
              padding: "16px",
              display: "grid",
              alignContent: "start",
              gap: "12px",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #262626", paddingBottom: "10px" }}>
              <button
                type="button"
                onClick={() => setActiveSubModal(null)}
                style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
              >
                ‹
              </button>
              <strong style={{ fontSize: "15px" }}>
                {activeSubModal === "notifications_sound" && "Notificaciones y Sonidos"}
                {activeSubModal === "interaction_controls" && "Interacciones y palabras ocultas"}
                {activeSubModal === "accessibility" && "Accesibilidad y multimedia"}
                {activeSubModal === "time_management" && "Administración del tiempo"}
                {activeSubModal === "meta_account" && "Cuenta de Meta"}
                {activeSubModal === "activity" && "Tu actividad"}
                {activeSubModal === "close_friends" && "Mejores amigos"}
                {activeSubModal === "blocked" && "Bloqueados"}
                {activeSubModal === "favorites" && "Favoritos"}
                {activeSubModal === "muted" && "Silenciados"}
                {activeSubModal === "restricted" && "Restringidas"}
                {activeSubModal === "help_assistant" && "Centro de ayuda de Vicetagram"}
                {activeSubModal === "commands_console" && "Consola de Comandos y Moderación"}
                {activeSubModal === "info_panel" && "Ajustes y Estado"}
              </strong>
              <span style={{ width: "20px" }} />
            </div>

            
            {activeSubModal === "interaction_controls" && (
              <div className="vt-settings-panel">
                <p>Administra quién puede interactuar contigo y cómo se filtran las conversaciones.</p>
                <label className="vt-settings-toggle-row"><span><strong>Limitar interacciones</strong><small>Reduce interacciones de cuentas que no sigues.</small></span><input type="checkbox" checked={limitInteractions} onChange={(e) => setLimitInteractions(e.target.checked)} /></label>
                <label className="vt-settings-field"><strong>Palabras ocultas</strong><small>Separa varias palabras con comas.</small><textarea rows={3} value={hiddenWords} onChange={(e) => setHiddenWords(e.target.value)} placeholder="spam, insultos..." /></label>
                <div className="vt-settings-summary-row"><span>Bloqueados</span><strong>{blockedUsers.length}</strong></div>
                <div className="vt-settings-summary-row"><span>Restringidos</span><strong>{restrictedUsers.length}</strong></div>
                <div className="vt-settings-summary-row"><span>Silenciados</span><strong>{mutedUsers.length}</strong></div>
                <button type="button" className="vt-settings-primary" onClick={() => { writeLocalJson("vicetagram_settings_" + activeHandle, { ...readLocalJson("vicetagram_settings_" + activeHandle, {}), limitInteractions, hiddenWords }); setInfoMsg("Preferencias de interacción guardadas en este dispositivo."); setActiveSubModal(null); }}>Guardar preferencias</button>
              </div>
            )}
            {activeSubModal === "accessibility" && (
              <div className="vt-settings-panel">
                <p>Ajusta la apariencia y el consumo de datos de la aplicación.</p>
                <label className="vt-settings-toggle-row"><span><strong>Modo oscuro</strong><small>Usar la apariencia oscura de Vicetagram.</small></span><input type="checkbox" checked={darkMode} onChange={(e) => setDarkMode(e.target.checked)} /></label>
                <label className="vt-settings-field"><strong>Idioma</strong><select value={appLanguage} onChange={(e) => setAppLanguage(e.target.value)}><option>Español</option><option>Español (CL)</option></select></label>
                <label className="vt-settings-field"><strong>Calidad multimedia</strong><select value={mediaQuality} onChange={(e) => setMediaQuality(e.target.value)}><option>Alta</option><option>Ahorro</option></select></label>
                <button type="button" className="vt-settings-primary" onClick={() => { writeLocalJson("vicetagram_settings_" + activeHandle, { ...readLocalJson("vicetagram_settings_" + activeHandle, {}), darkMode, appLanguage, mediaQuality }); setInfoMsg("Preferencias de visualización guardadas en este dispositivo."); setActiveSubModal(null); }}>Guardar preferencias</button>
              </div>
            )}
            {activeSubModal === "time_management" && (
              <div className="vt-settings-panel"><p>Cuida tu tiempo en Vicetagram.</p><div className="vt-settings-summary-row"><span>Recordatorio de descanso</span><strong>Disponible próximamente</strong></div><p className="vt-settings-note">Esta opción todavía no programa alarmas ni notificaciones.</p></div>
            )}
{activeSubModal === "notifications_sound" && (
              <div style={{ display: "grid", gap: "12px" }}>
                <div style={{ padding: "12px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626", display: "grid", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "13px" }}>Silenciar notificaciones</strong>
                    <button
                      type="button"
                      onClick={() => setMuteNotifications(!muteNotifications)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: muteNotifications ? "#DC2626" : "#7E22CE",
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {muteNotifications ? "Silenciadas" : "Activas"}
                    </button>
                  </div>

                  <label style={{ display: "grid", gap: "6px", fontSize: "12px" }}>
                    <span>Tono de notificación (Web Audio)</span>
                    <select id="vicetagram-field-19"
                      value={soundTone}
                      onChange={(e) => {
                        setSoundTone(e.target.value);
                        playNotificationTone(e.target.value, soundVolume, true);
                      }}
                      style={{ padding: "9px", borderRadius: "8px", backgroundColor: "#1C1C1E", color: "#FFFFFF", border: "1px solid #3F3F46" }}
                    >
                      <option value="pop_ig">Pop suave estilo IG</option>
                      <option value="campanilla">Campanilla</option>
                      <option value="pulso_vice">Pulso Vice</option>
                      <option value="chime_corto">Chime corto</option>
                    </select>
                  </label>

                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span>Volumen: {Math.round(soundVolume * 100)}%</span>
                    <input id="vicetagram-field-20"
                      type="range"
                      min="0.05"
                      max="1"
                      step="0.05"
                      value={soundVolume}
                      onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                    />
                  </label>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => playNotificationTone(soundTone, soundVolume, true)}
                      style={{ flex: 1, padding: "9px", borderRadius: "8px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                    >
                      🔊 Probar sonido
                    </button>
                    {typeof window !== "undefined" && "Notification" in window && (
                      <button
                        type="button"
                        onClick={async () => {
                          const perm = await Notification.requestPermission();
                          setInfoMsg(`Permiso del sistema: ${perm}`);
                        }}
                        style={{ flex: 1, padding: "9px", borderRadius: "8px", border: "1px solid #3F3F46", backgroundColor: "#1C1C1E", color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        Permiso Push
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ padding: "12px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626", display: "grid", gap: "8px", fontSize: "12px" }}>
                  <strong>Preferencias por tipo</strong>
                  {[
                    { key: "likes", label: "Me gusta en fotos e historias" },
                    { key: "comments", label: "Comentarios" },
                    { key: "stories", label: "Historias y respuestas" },
                    { key: "messagesAndCalls", label: "Mensajes directos y llamadas" },
                  ].map((item) => (
                    <label key={item.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>{item.label}</span>
                      <input id="vicetagram-field-21"
                        type="checkbox"
                        checked={notifPrefs[item.key]}
                        onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {activeSubModal === "meta_account" && (
              <div style={{ display: "grid", gap: "10px", fontSize: "13px" }}>
                <div style={{ padding: "12px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626", display: "grid", gap: "6px" }}>
                  <strong>Cuenta de Meta · @{activeHandle}</strong>
                  <span style={{ color: "#A1A1AA", fontSize: "12px" }}>Correo: {currentUser?.email || email || "Registrado"}</span>
                  <span style={{ color: "#A1A1AA", fontSize: "12px" }}>Tipo de perfil: {accountType}</span>
                  <span style={{ color: "#A1A1AA", fontSize: "12px" }}>Estrellas de advertencia: {warningStars}/5</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubModal(null);
                    setRecoverEmail(currentUser?.email || email || "");
                    setRecoverStep("request");
                    setScreen("recover");
                  }}
                  style={{ padding: "10px", borderRadius: "10px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}
                >
                  Cambiar / recuperar contraseña
                </button>
              </div>
            )}

            {activeSubModal === "activity" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", textAlign: "center" }}>
                <div style={{ padding: "14px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626" }}>
                  <div style={{ fontSize: "18px", fontWeight: 900 }}>{myPosts.length}</div>
                  <div style={{ fontSize: "11px", color: "#A1A1AA" }}>Publicaciones</div>
                </div>
                <div style={{ padding: "14px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626" }}>
                  <div style={{ fontSize: "18px", fontWeight: 900 }}>{likedPostIds.length}</div>
                  <div style={{ fontSize: "11px", color: "#A1A1AA" }}>Me gusta dados</div>
                </div>
                <div style={{ padding: "14px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626" }}>
                  <div style={{ fontSize: "18px", fontWeight: 900 }}>{myMemoryStories.length}</div>
                  <div style={{ fontSize: "11px", color: "#A1A1AA" }}>Historias / Recuerdos</div>
                </div>
                <div style={{ padding: "14px", borderRadius: "12px", backgroundColor: "#121212", border: "1px solid #262626" }}>
                  <div style={{ fontSize: "18px", fontWeight: 900 }}>{warningStars}/5</div>
                  <div style={{ fontSize: "11px", color: "#A1A1AA" }}>Estrellas</div>
                </div>
              </div>
            )}

            {["close_friends", "blocked", "favorites", "muted", "restricted"].includes(activeSubModal) && (
              <div style={{ display: "grid", gap: "8px" }}>
                {otherRegisteredUsers.length === 0 ? (
                  <div style={{ color: "#A1A1AA", fontSize: "12px" }}>No hay otros usuarios registrados aún.</div>
                ) : (
                  otherRegisteredUsers.map((u) => {
                    const handle = u.player_id;
                    const activeList =
                      activeSubModal === "close_friends"
                        ? closeFriends
                        : activeSubModal === "blocked"
                        ? blockedUsers
                        : activeSubModal === "favorites"
                        ? favoriteUsers
                        : activeSubModal === "muted"
                        ? mutedUsers
                        : restrictedUsers;
                    const isIn = activeList.includes(handle);

                    return (
                      <div
                        key={handle}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "10px",
                          borderRadius: "12px",
                          backgroundColor: "#121212",
                          border: "1px solid #262626",
                        }}
                      >
                        <span style={{ fontSize: "13px", fontWeight: 700 }}>@{handle}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeSubModal === "close_friends") toggleCloseFriend(handle);
                            else if (activeSubModal === "blocked")
                              void toggleBlockUser(handle);
                            else if (activeSubModal === "favorites")
                              toggleListMembership(setFavoriteUsers, "vicetagram_favorites", favoriteUsers, handle, "Favoritos");
                            else if (activeSubModal === "muted")
                              toggleListMembership(setMutedUsers, "vicetagram_muted", mutedUsers, handle, "Silenciados");
                            else
                              toggleListMembership(setRestrictedUsers, "vicetagram_restricted", restrictedUsers, handle, "Restringidas");
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: "none",
                            backgroundColor: isIn ? "#A855F7" : "#27272A",
                            color: "#FFFFFF",
                            fontSize: "11px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {isIn ? "Activo ✓" : "Agregar"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeSubModal === "help_assistant" && (
              <div style={{ display: "grid", gap: "10px" }}>
                <div style={{ display: "grid", gap: "8px", maxHeight: "340px", overflowY: "auto" }}>
                  {helpMessages.map((m, i) => (
                    <div
                      key={i}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "12px",
                        backgroundColor: m.from === "support" ? "#18181B" : "#7E22CE",
                        color: "#FFFFFF",
                        fontSize: "12px",
                        lineHeight: 1.4,
                      }}
                    >
                      {m.text}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!helpInput.trim()) return;
                    const q = helpInput.trim();
                    const reply =
                      q.toLowerCase().includes("llamada") || q.toLowerCase().includes("video")
                        ? "Dentro de cualquier chat abre la sala y toca 📞 para llamada de audio o 📹 para videollamada."
                        : q.toLowerCase().includes("sonido") || q.toLowerCase().includes("notific")
                        ? "En Notificaciones y Sonidos puedes elegir tono Web Audio, volumen o silenciar alertas."
                        : "Usa /ayuda en la consola de comandos para ver /estrella, /ban, /unban, /privacidad o /dm.";
                    setHelpMessages((prev) => [...prev, { from: "user", text: q }, { from: "support", text: reply }]);
                    setHelpInput("");
                  }}
                  style={{ display: "flex", gap: "6px" }}
                >
                  <input id="vicetagram-field-22"
                    type="text"
                    value={helpInput}
                    onChange={(e) => setHelpInput(e.target.value)}
                    placeholder="Escribe tu duda sobre Vicetagram..."
                    style={{ flex: 1, padding: "9px 10px", borderRadius: "8px", backgroundColor: "#1C1C1E", color: "#FFFFFF", border: "1px solid #3F3F46", fontSize: "12px" }}
                  />
                  <button type="submit" style={{ padding: "9px 12px", borderRadius: "8px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                    Enviar
                  </button>
                </form>
              </div>
            )}

            {activeSubModal === "commands_console" && (
              <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: "#121212", border: "1px solid #262626" }}>
                <form onSubmit={handleRunCommand} style={{ display: "flex", gap: "6px" }}>
                  <input id="vicetagram-field-23"
                    type="text"
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    placeholder="/ayuda, /privacidad privada, /dm usuario msg"
                    style={{ flex: 1, padding: "9px 10px", borderRadius: "8px", border: "1px solid #3F3F46", backgroundColor: "#1C1C1E", color: "#FFFFFF", fontFamily: "monospace", fontSize: "12px" }}
                  />
                  <button type="submit" style={{ padding: "9px 12px", borderRadius: "8px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                    Ejecutar
                  </button>
                </form>

                <div style={{ padding: "8px 10px", borderRadius: "8px", backgroundColor: "#09090B", color: "#E9D5FF", fontFamily: "monospace", fontSize: "11px", display: "grid", gap: "4px", maxHeight: "130px", overflowY: "auto" }}>
                  {commandLogs.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px", borderRadius: "10px", backgroundColor: "#1C1C1E" }}>
                  <span style={{ fontSize: "13px" }}>Filtro anti-IA en capturas</span>
                  <button
                    type="button"
                    onClick={() => setAiFilterEnabled(!aiFilterEnabled)}
                    style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, fontSize: "11px", cursor: "pointer" }}
                  >
                    {aiFilterEnabled ? "ON" : "OFF"}
                  </button>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px", borderRadius: "10px", backgroundColor: "#1C1C1E" }}>
                  <div>
                    <div style={{ fontSize: "13px" }}>Estrellas ({warningStars}/5)</div>
                    <GoldStarRow count={warningStars} size={15} />
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => setStarsForHandle(activeHandle, warningStars - 1)}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "1px solid #3F3F46", backgroundColor: "#121212", color: "#FFFFFF", fontWeight: 800, fontSize: "11px", cursor: "pointer" }}
                    >
                      -1 ★
                    </button>
                    <button
                      type="button"
                      onClick={() => setStarsForHandle(activeHandle, warningStars + 1)}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: "#F59E0B", color: "#111827", fontWeight: 800, fontSize: "11px", cursor: "pointer" }}
                    >
                      +1 ★
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSubModal === "info_panel" && (
              <div style={{ display: "grid", gap: "10px", fontSize: "12px", color: "#D4D4D8", backgroundColor: "#121212", padding: "14px", borderRadius: "12px", border: "1px solid #262626" }}>
                <div><strong>Estado del perfil:</strong> {isBanned ? "Suspendido por revisión administrativa" : isModerationRestricted ? "Restringido temporalmente" : `Activo (${warningStars}/5 estrellas)`}</div>
                {isModerationRestricted && <div><strong>Funciones limitadas:</strong> comentar, publicar y enviar mensajes. Puedes seguir viendo contenido y dando Me gusta.</div>}
                {isModerationRestricted && moderationRestrictedUntil && <div><strong>Fin de la restricción:</strong> {new Date(moderationRestrictedUntil).toLocaleString()}</div>}
                {moderationReason && <div><strong>Motivo:</strong> {moderationReason}</div>}
                {isModerationRestricted && <form onSubmit={submitModerationAppeal} style={{ display: "grid", gap: "8px", marginTop: "8px" }}>
                  <label htmlFor="vicetagram-moderation-appeal" style={{ fontWeight: 700 }}>Apelar esta sanción</label>
                  <textarea id="vicetagram-moderation-appeal" value={moderationAppealText} onChange={(e) => setModerationAppealText(e.target.value)} minLength={10} maxLength={2000} placeholder="Explica por qué consideras que la sanción debe revisarse (10 a 2000 caracteres)." style={{ minHeight: "88px", padding: "9px", borderRadius: "8px", border: "1px solid #3F3F46", backgroundColor: "#1C1C1E", color: "#FFFFFF", resize: "vertical" }} />
                  <button type="submit" disabled={moderationAppealText.trim().length < 10} style={{ padding: "9px 12px", borderRadius: "8px", border: "none", backgroundColor: "#7E22CE", color: "#FFFFFF", fontWeight: 700, cursor: "pointer" }}>Enviar apelación</button>
                </form>}
                <div><strong>Privacidad:</strong> {privateAccount ? "Privada" : "Pública"}</div>
                <div><strong>Calidad multimedia:</strong> {mediaQuality}</div>
                <div><strong>Idioma:</strong> {appLanguage}</div>
              </div>
            )}
          </div>
        )}

        {screen === "app" && captureGuardOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 43,
              backgroundColor: "#000000",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "16px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => setCaptureGuardOpen(false)}
                style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "22px", cursor: "pointer" }}
              >
                ✕
              </button>
              <span style={{ fontSize: "12px", color: "#A1A1AA" }}>Modo Efímero</span>
            </div>
            <div style={{ textAlign: "center", display: "grid", gap: "10px" }}>
              <div style={{ fontSize: "38px" }}>📵</div>
              <div style={{ fontSize: "16px", fontWeight: 700 }}>
                No puedes hacer capturas de pantalla ni grabaciones
              </div>
            </div>
            <div />
          </div>
        )}

        {screen === "app" && (
          <>
            <div style={{ padding: navTab === "settings" ? "0 0 88px" : "12px 14px 88px", display: "grid", gap: "12px", flex: 1 }}>
              {inspectedUser ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setInspectedUser(null)}
                      style={{ border: "none", background: "transparent", color: theme.text, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                    >
                      ‹ Volver
                    </button>
                    <strong style={{ fontSize: "15px" }}>
                      {inspectedUser.is_private ? "🔒 " : ""}
                      {inspectedUser.player_id}
                    </strong>
                    <GoldStarRow count={inspectedUser.warning_stars || 0} size={14} />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      {inspectedUser.note_bubble && (
                        <div
                          style={{
                            position: "absolute",
                            top: "-18px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            backgroundColor: theme.elevated,
                            border: `1px solid ${theme.border}`,
                            borderRadius: "10px",
                            padding: "2px 7px",
                            fontSize: "10px",
                            color: theme.muted,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {inspectedUser.note_bubble}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (inspectedActiveStory) {
                            void openStory(inspectedActiveStory);
                          } else {
                            setEnlargedAvatar({
                              url: inspectedUser.avatar_url,
                              label: inspectedUser.display_name || inspectedUser.player_id,
                              handle: inspectedUser.player_id,
                            });
                          }
                        }}
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      >
                        <AvatarImage
                          src={inspectedUser.avatar_url}
                          label={inspectedUser.display_name || inspectedUser.player_id}
                          size={76}
                          ring={Boolean(inspectedActiveStory || inspectedUser.note_bubble)}
                        />
                      </button>
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{inspectedPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{inspectedFollowersCount}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{inspectedFollowingCount}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <span style={{ fontWeight: 700, fontSize: "14px" }}>
                      {inspectedUser.display_name || inspectedUser.player_id}
                    </span>
                    {inspectedUser.bio && (
                      <div style={{ fontSize: "13px", lineHeight: 1.35, whiteSpace: "pre-line" }}>
                        {inspectedUser.bio}
                      </div>
                    )}
                    {inspectedUser.music_track && (
                      <span
                        style={{
                          justifySelf: "start",
                          backgroundColor: theme.elevated,
                          border: `1px solid ${theme.border}`,
                          borderRadius: "10px",
                          padding: "4px 9px",
                          fontSize: "11px",
                          fontWeight: 600,
                        }}
                      >
                        ▷ {inspectedUser.music_track}
                      </span>
                    )}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 38px 38px 38px", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => handleFollowOrAddUser(inspectedUser.player_id)}
                      style={{
                        padding: "9px",
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: isFollowingInspected ? theme.elevated : "#4F46E5",
                        color: isFollowingInspected ? theme.text : "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {isFollowingInspected ? "Siguiendo ✓" : "Seguir"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const handle = inspectedUser.player_id;
                        markPeerAsRead(handle);
                        setInspectedUser(null);
                        setActiveChatHandle(handle);
                        setNavTab("messages");
                        await syncDirectMessages(activeHandle);
                      }}
                      style={{
                        padding: "9px",
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Mensaje
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCloseFriend(inspectedUser.player_id)}
                      title="Mejores Amigos"
                      style={{
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: closeFriends.includes(inspectedUser.player_id) ? "#10B981" : theme.elevated,
                        color: closeFriends.includes(inspectedUser.player_id) ? "#FFFFFF" : theme.text,
                        fontWeight: 800,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      ★
                    </button>
                    <button
                      type="button"
                      onClick={() => { void toggleBlockUser(inspectedUser.player_id); }}
                      title={blockedUsers.includes(inspectedUser.player_id) ? "Desbloquear cuenta" : "Bloquear cuenta"}
                      style={{
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: blockedUsers.includes(inspectedUser.player_id) ? "#B91C1C" : theme.elevated,
                        color: blockedUsers.includes(inspectedUser.player_id) ? "#FFFFFF" : theme.text,
                        fontWeight: 800,
                        fontSize: "15px",
                        cursor: "pointer",
                      }}
                    >
                      ⊘
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTargetHandle(inspectedUser.player_id);
                        setReportReason("spam");
                        setReportModalOpen(true);
                      }}
                      title="Reportar cuenta"
                      style={{
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontWeight: 800,
                        fontSize: "15px",
                        cursor: "pointer",
                      }}
                    >
                      ⚑
                    </button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", borderBottom: `1px solid ${theme.border}`, textAlign: "center" }}>
                    {[
                      { id: "posts", icon: "⊞" },
                      { id: "reels", icon: "▷" },
                      { id: "tagged", icon: "⚇" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setInspectedTab(t.id)}
                        style={{
                          padding: "10px",
                          border: "none",
                          borderBottom: inspectedTab === t.id ? `2px solid ${theme.text}` : "2px solid transparent",
                          background: "transparent",
                          color: inspectedTab === t.id ? theme.text : theme.muted,
                          fontSize: "15px",
                          cursor: "pointer",
                        }}
                      >
                        {t.icon}
                      </button>
                    ))}
                  </div>

                  {inspectedUser.is_private && !isFollowingInspected ? (
                    <div style={{ padding: "28px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      🔒 Esta cuenta es privada. Sigue a @{inspectedUser.player_id} para ver más.
                    </div>
                  ) : inspectedPosts.length === 0 ? (
                    <div style={{ padding: "28px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      Aún no hay publicaciones
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px" }}>
                      {inspectedPosts.map((p, idx) => (
                        <button
                          key={p.id || idx}
                          type="button"
                          onClick={() => setViewedPost(p)}
                          style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated, border: "none", padding: 0, cursor: "pointer" }}
                        >
                          {p.media_type === "video" && p.video_url ? (
                            <video src={p.video_url} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : getPostMediaItems(p).length ? (
                            <img src={getPostMediaItems(p)[0]} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : navTab === "feed" ? (
                <div className="vt-feed-list" style={{ display: "grid", gap: "14px" }}>
                  <div className="vt-story-rail" style={{ display: "flex", gap: "14px", overflowX: "auto", padding: "4px 2px 6px" }}>
                    <button
                      type="button"
                      aria-label={myActiveStories.length > 0 ? "Ver tu historia" : "Crear tu historia"}
                      onClick={() => {
                        if (myActiveStories.length > 0) {
                          void openStory(myActiveStories[0]);
                        } else {
                          setStoryComposerOpen(true);
                        }
                      }}
                      style={{
                        display: "grid",
                        justifyItems: "center",
                        gap: "5px",
                        border: "none",
                        background: "transparent",
                        color: theme.text,
                        cursor: "pointer",
                        minWidth: "74px",
                        padding: 0,
                      }}
                    >
                      <div style={{ position: "relative" }}>
                        <AvatarImage
                          src={avatarUrl}
                          label={activeDisplayName}
                          size={68}
                          ring={myActiveStories.length > 0}
                          greenRing={myActiveStories[0]?.close_friends}
                        />
                        <span
                          style={{
                            position: "absolute",
                            bottom: 0,
                            right: 0,
                            width: "22px",
                            height: "22px",
                            borderRadius: "999px",
                            backgroundColor: "#FFFFFF",
                            color: "#000000",
                            border: "2.5px solid #000000",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "15px",
                            fontWeight: 900,
                            lineHeight: 1,
                          }}
                        >
                          +
                        </span>
                      </div>
                      <span style={{ fontSize: "11.5px", color: theme.text, fontWeight: 400 }}>Tu historia</span>
                    </button>

                    {activeStoriesList
                      .filter((s) => s.player_id !== activeHandle && !blockedUsers.includes(s.player_id))
                      .map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          aria-label={`Ver historia de ${st.display_name || st.player_id}`}
                          onClick={() => { void openStory(st); }}
                          style={{
                            display: "grid",
                            justifyItems: "center",
                            gap: "5px",
                            border: "none",
                            background: "transparent",
                            color: theme.text,
                            cursor: "pointer",
                            minWidth: "74px",
                            padding: 0,
                          }}
                        >
                          <AvatarImage
                            src={st.avatar_url}
                            label={st.display_name || st.player_id}
                            size={68}
                            ring={true}
                            greenRing={st.close_friends}
                          />
                          <span style={{ fontSize: "11.5px", maxWidth: "76px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {st.player_id}
                          </span>
                        </button>
                      ))}

                    {otherRegisteredUsers
                      .filter((u) => !activeStoriesList.some((s) => s.player_id === u.player_id))
                      .slice(0, 4)
                      .map((u) => (
                        <button
                          key={u.player_id}
                          type="button"
                          aria-label={`Ver perfil de ${u.display_name || u.player_id}`}
                          onClick={() => setInspectedUser(u)}
                          style={{
                            display: "grid",
                            justifyItems: "center",
                            gap: "5px",
                            border: "none",
                            background: "transparent",
                            color: theme.text,
                            cursor: "pointer",
                            minWidth: "74px",
                            padding: 0,
                          }}
                        >
                          <AvatarImage
                            src={u.avatar_url}
                            label={u.display_name || u.player_id}
                            size={68}
                            ring={true}
                          />
                          <span style={{ fontSize: "11.5px", maxWidth: "76px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {u.player_id}
                          </span>
                        </button>
                      ))}
                  </div>

                  {posts.filter((p) => !blockedUsers.includes(p.player_id)).length === 0 ? (
                    <div
                      style={{
                        borderRadius: "16px",
                        backgroundColor: theme.card,
                        border: `1px solid ${theme.border}`,
                        padding: "28px 16px",
                        display: "grid",
                        gap: "10px",
                        textAlign: "center",
                        justifyItems: "center",
                      }}
                    >
                      <div style={{ fontSize: "15px", fontWeight: 800 }}>Bienvenido a Vicetagram</div>
                      <div style={{ fontSize: "12px", color: theme.muted }}>
                        Sube tu primera captura o sigue a otros jugadores para ver su actividad aquí.
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => setStoryComposerOpen(true)}
                          style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                        >
                          + Subir historia
                        </button>
                        <button
                          type="button"
                          onClick={() => setNavTab("search")}
                          style={{ padding: "8px 14px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.elevated, color: theme.text, fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                        >
                          Buscar usuarios
                        </button>
                      </div>
                    </div>
                  ) : (
                    posts
                      .filter((p) => !blockedUsers.includes(p.player_id))
                      .map((p, idx) => {
                        const pid = p.id || idx;
                        const mediaItems = getPostMediaItems(p);
                        const mediaIndex = getPostCarouselIndex(pid, mediaItems.length);
                        const liked = isPostLiked(pid);
                        const saved = isPostSaved(pid);
                        const reposted = repostedPostIds.includes(pid);
                        const commentsForPost = postComments[pid] || [];
                        const authorProf = directoryProfiles.find((u) => u.player_id === p.player_id);

                        return (
                          <article
                            key={pid}
                            className="vt-feed-post"
                            style={{
                              borderRadius: "16px",
                              overflow: "hidden",
                              border: `1px solid ${theme.border}`,
                              backgroundColor: theme.card,
                            }}
                          >
                            <div style={{ padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectedUser(
                                    authorProf || {
                                      player_id: p.player_id,
                                      display_name: p.player_id,
                                      bio: "",
                                      note_bubble: "",
                                      music_track: "",
                                      avatar_url: "",
                                      warning_stars: 0,
                                      is_private: false,
                                    }
                                  );
                                }}
                                style={{ display: "flex", alignItems: "center", gap: "8px", border: "none", background: "transparent", color: theme.text, fontWeight: 700, fontSize: "13px", cursor: "pointer", padding: 0 }}
                              >
                                <AvatarImage src={authorProf?.avatar_url || ""} label={p.player_id} size={30} />
                                <span>{p.player_id}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setViewedPost(p)}
                                style={{ border: "none", background: "transparent", color: theme.muted, fontSize: "14px", cursor: "pointer" }}
                              >
                                •••
                              </button>
                            </div>

                            {p.media_type === "video" && p.video_url ? (
                              <div onDoubleClick={() => { if (!liked) toggleLikePost(pid, p.player_id); }}>
                                <video
                                  src={p.video_url}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  onPlay={() => { void recordPostView(p); }}
                                  style={{ width: "100%", maxHeight: "520px", backgroundColor: "#000000", display: "block" }}
                                />
                              </div>
                            ) : mediaItems.length > 0 ? (
                              <div
                                onDoubleClick={() => {
                                  if (!liked) toggleLikePost(pid, p.player_id);
                                }}
                                onTouchStart={(event) => {
                                  event.currentTarget.dataset.touchStartX = String(event.touches[0]?.clientX ?? 0);
                                }}
                                onTouchEnd={(event) => {
                                  const startX = Number(event.currentTarget.dataset.touchStartX || 0);
                                  const endX = Number(event.changedTouches[0]?.clientX ?? startX);
                                  const deltaX = endX - startX;
                                  if (mediaItems.length > 1 && Math.abs(deltaX) > 42) {
                                    movePostCarousel(pid, deltaX < 0 ? 1 : -1, mediaItems.length);
                                  }
                                }}
                                style={{ position: "relative", touchAction: mediaItems.length > 1 ? "pan-y" : "auto" }}
                              >
                                <img
                                  src={mediaItems[mediaIndex] || mediaItems[0]}
                                  alt={"Captura " + (mediaIndex + 1)}
                                  style={{ width: "100%", maxHeight: "420px", objectFit: "cover", display: "block", cursor: "pointer" }}
                                />
                                {mediaItems.length > 1 && (
                                  <>
                                    <button
                                      type="button"
                                      className="vt-post-carousel-control"
                                      aria-label="Imagen anterior"
                                      onClick={(event) => { event.stopPropagation(); movePostCarousel(pid, -1, mediaItems.length); }}
                                      style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", border: "none", borderRadius: "50%", width: "32px", height: "32px", backgroundColor: "rgba(0,0,0,.55)", color: "#FFFFFF", cursor: "pointer" }}
                                    >‹</button>
                                    <button
                                      type="button"
                                      className="vt-post-carousel-control"
                                      aria-label="Imagen siguiente"
                                      onClick={(event) => { event.stopPropagation(); movePostCarousel(pid, 1, mediaItems.length); }}
                                      style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", border: "none", borderRadius: "50%", width: "32px", height: "32px", backgroundColor: "rgba(0,0,0,.55)", color: "#FFFFFF", cursor: "pointer" }}
                                    >›</button>
                                    <div
                                      className="vt-post-carousel-indicator"
                                      aria-live="polite"
                                      aria-atomic="true"
                                      style={{ position: "absolute", bottom: "10px", left: "50%", transform: "translateX(-50%)", padding: "3px 9px", borderRadius: "20px", backgroundColor: "rgba(0,0,0,.6)", color: "#FFFFFF", fontSize: "11px" }}>
                                      {mediaIndex + 1}/{mediaItems.length}
                                    </div>
                                  </>
                                )}
                              </div>
                            ) : null}

                            <div style={{ padding: "10px 12px", display: "grid", gap: "8px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
                                  <button
                                    type="button"
                                    onClick={() => toggleLikePost(pid, p.player_id)}
                                    aria-label={liked ? "Quitar Me gusta" : "Me gusta"}
                                    style={{ border: "none", background: "transparent", color: liked ? "#EF4444" : theme.text, fontSize: "20px", cursor: "pointer", padding: 0, minWidth: "40px", minHeight: "40px" }}
                                  >
                                    {liked ? "♥" : "♡"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setOpenCommentsPostId(openCommentsPostId === pid ? null : pid)}
                                    aria-label={`Ver comentarios: ${commentsForPost.length}`}
                                    style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer", padding: 0, minWidth: "40px", minHeight: "40px" }}
                                  >
                                    💬 <span style={{ fontSize: "11px", verticalAlign: "middle" }}>{commentsForPost.length || ""}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleRepostPost(pid);
                                      setInfoMsg(reposted ? "Repost quitado." : "Reposteado en tu perfil.");
                                    }}
                                    style={{ border: "none", background: "transparent", color: reposted ? "#A855F7" : theme.text, fontSize: "18px", cursor: "pointer", padding: 0 }}
                                  >
                                    ⇄
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Compartir publicación"
                                    onClick={() => { void sharePost(p); }}
                                    style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer", padding: 0, minWidth: "40px", minHeight: "40px" }}
                                  >
                                    ↗
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Enviar publicación por mensaje"
                                    onClick={() => {
                                      setActiveChatHandle(p.player_id !== activeHandle ? p.player_id : null);
                                      setNavTab("messages");
                                    }}
                                    style={{ border: "none", background: "transparent", color: theme.text, fontSize: "17px", cursor: "pointer", padding: 0, minWidth: "40px", minHeight: "40px" }}
                                  >
                                    ✈
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleSavePost(pid);
                                    setInfoMsg(saved ? "Quitado de guardados." : "Guardado en tu colección.");
                                  }}
                                  aria-label={saved ? "Quitar de guardados" : "Guardar publicación"}
                                  style={{ border: "none", background: "transparent", color: saved ? "#F59E0B" : theme.text, fontSize: "18px", cursor: "pointer", padding: 0, minWidth: "40px", minHeight: "40px" }}
                                >
                                  🔖
                                </button>
                              </div>

                              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: theme.muted }}>
                                <strong style={{ color: theme.text }}>{Number(p.likes) || 0}</strong> Me gusta
                              </div>
                              {p.caption && (
                                <div style={{ fontSize: "13px" }}>
                                  <strong>{p.player_id}</strong>{" "}
                                  <span style={{ color: theme.muted }}>{p.caption}</span>
                                </div>
                              )}

                              {commentsForPost.length > 0 && openCommentsPostId !== pid && (
                                <button
                                  type="button"
                                  onClick={() => setOpenCommentsPostId(pid)}
                                  style={{ border: "none", background: "transparent", color: theme.muted, fontSize: "12px", textAlign: "left", padding: 0, cursor: "pointer" }}
                                >
                                  Ver los {commentsForPost.length} comentarios
                                </button>
                              )}

                              {openCommentsPostId === pid && (
                                <div style={{ display: "grid", gap: "6px", paddingTop: "4px" }}>
                                  {commentsForPost.map((c, cIdx) => (
                                    <div key={c.id || cIdx} style={{ fontSize: "12px" }}>
                                      <strong>{c.author}:</strong> {c.text}
                                    </div>
                                  ))}
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      addCommentToPost(pid, commentDraft, p.player_id);
                                      setCommentDraft("");
                                    }}
                                    style={{ display: "flex", gap: "6px" }}
                                  >
                                    <input id="vicetagram-field-24"
                                      type="text"
                                      value={commentDraft}
                                      onChange={(e) => setCommentDraft(e.target.value)}
                                      placeholder="Agrega un comentario..."
                                      style={{ flex: 1, padding: "7px 9px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                                    />
                                    <button type="submit" style={{ padding: "7px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>
                                      Publicar
                                    </button>
                                  </form>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })
                  )}
                </div>
              ) : navTab === "messages" ? (
                activeChatHandle ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatHandle(null)}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "22px", cursor: "pointer", padding: "0 2px" }}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const found = directoryProfiles.find((p) => p.player_id === activeChatHandle);
                            setInspectedUser(
                              found || {
                                player_id: activeChatHandle,
                                display_name: activeChatHandle,
                                bio: "",
                                note_bubble: "",
                                music_track: "",
                                avatar_url: "",
                                warning_stars: 0,
                                is_private: false,
                              }
                            );
                          }}
                          style={{ display: "flex", alignItems: "center", gap: "8px", border: "none", background: "transparent", color: theme.text, textAlign: "left", cursor: "pointer", padding: 0, minWidth: 0 }}
                        >
                          <AvatarImage
                            src={directoryProfiles.find((p) => p.player_id === activeChatHandle)?.avatar_url || ""}
                            label={activeChatHandle}
                            size={34}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 800, fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {directoryProfiles.find((p) => p.player_id === activeChatHandle)?.display_name || activeChatHandle}
                            </div>
                            <div style={{ fontSize: "10px", color: theme.muted }}>@{activeChatHandle}</div>
                          </div>
                        </button>
                      </div>

                      <div style={{ display: "flex", gap: "5px", alignItems: "center", flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => startCallWithPeer(activeChatHandle, "audio")}
                          title="Llamada de voz"
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "8px",
                            padding: "5px 7px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          📞
                        </button>
                        <button
                          type="button"
                          onClick={() => startCallWithPeer(activeChatHandle, "video")}
                          title="Videollamada"
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "8px",
                            padding: "5px 7px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          📹
                        </button>
                        <button
                          type="button"
                          onClick={() => syncDirectMessages(activeHandle)}
                          title="Actualizar mensajes"
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "8px",
                            padding: "5px 7px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          ↻
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaptureGuardOpen(true)}
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "8px",
                            padding: "5px 7px",
                            fontSize: "10px",
                            cursor: "pointer",
                          }}
                        >
                          Efímero
                        </button>
                      </div>
                    </div>

                    <div
                      className="vt-dm-thread"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        minHeight: "320px",
                        maxHeight: "430px",
                        overflowY: "auto",
                        padding: "4px 2px",
                      }}
                    >
                      {(chatThreads[activeChatHandle] || []).length === 0 ? (
                        <div style={{ textAlign: "center", color: theme.muted, fontSize: "12px", paddingTop: "52px" }}>
                          Envía un mensaje o inicia una llamada con @{activeChatHandle}
                        </div>
                      ) : (
                        (chatThreads[activeChatHandle] || []).map((m, i, arr) => {
                          const isLastSent = m.fromMe && i === arr.length - 1;
                          return (
                            <div
                              key={m.id}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: m.fromMe ? "flex-end" : "flex-start",
                                gap: "2px",
                              }}
                            >
                              <div
                                onDoubleClick={() => toggleMessageLike(activeChatHandle, m.id)}
                                style={{
                                  maxWidth: "76%",
                                  padding: "10px 14px",
                                  borderRadius: m.fromMe ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                                  background: m.fromMe
                                    ? "linear-gradient(135deg, #6D28D9 0%, #A21CAF 100%)"
                                    : theme.elevated,
                                  color: m.fromMe ? "#FFFFFF" : theme.text,
                                  fontSize: "13px",
                                  lineHeight: 1.35,
                                  cursor: "pointer",
                                  wordBreak: "break-word",
                                }}
                              >
                                {m.mediaType === "image" && m.mediaUrl ? (
                                  <a href={m.mediaUrl} target="_blank" rel="noreferrer">
                                    <img src={m.mediaUrl} alt="Foto enviada en el chat"
                                      style={{ display: "block", maxWidth: "100%", maxHeight: "280px", borderRadius: "10px", objectFit: "contain" }} />
                                  </a>
                                ) : m.mediaType === "audio" && m.mediaUrl ? (
                                  <audio controls preload="none" src={m.mediaUrl} style={{ maxWidth: "240px", height: "38px" }} />
                                ) : m.text}
                              </div>
                              <div
                                style={{
                                  fontSize: "10px",
                                  color: theme.muted,
                                  padding: "0 4px",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "4px",
                                }}
                              >
                                {m.liked && <span style={{ color: "#EF4444" }}>♥</span>}
                                <span>{m.time || ""}</span>
                                {isLastSent && (
                                  <span>
                                    · {m.read ? "Visto" : m.delivered ? "Entregado" : "Enviado"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {chatPeerTyping && (
                      <div style={{ color: theme.muted, fontSize: "11px", padding: "0 4px" }}>
                        @{activeChatHandle} está escribiendo…
                      </div>
                    )}
                    <form className="vt-dm-composer" onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <input id="vicetagram-field-25" ref={chatPhotoInputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) sendChatMediaFile(file, "image");
                          e.target.value = "";
                        }}
                      />
                      <button type="button" disabled={chatMediaBusy || sendingMsg}
                        onClick={() => chatPhotoInputRef.current?.click()}
                        title="Enviar foto"
                        style={{ border: "none", background: "transparent", color: theme.text, fontSize: "20px", cursor: "pointer" }}>＋</button>
                      <button type="button" disabled={chatMediaBusy || sendingMsg}
                        onClick={() => isRecordingVoice ? stopVoiceRecording(false) : startVoiceRecording()}
                        title={isRecordingVoice ? "Detener y enviar nota de voz" : "Grabar nota de voz"}
                        style={{ border: "none", background: "transparent", color: isRecordingVoice ? "#EF4444" : theme.text, fontSize: "18px", cursor: "pointer" }}>
                        {isRecordingVoice ? "■" : "🎙"}
                      </button>
                      {isRecordingVoice && (
                        <button type="button" onClick={() => stopVoiceRecording(true)}
                          title="Cancelar grabación" style={{ border: "none", background: "transparent", color: "#EF4444", cursor: "pointer" }}>✕</button>
                      )}
                      <input id="vicetagram-field-26"
                        type="text"
                        value={chatInput}
                        onChange={(e) => {
                          const value = e.target.value;
                          setChatInput(value);
                          if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                          updateChatTyping(Boolean(value.trim()));
                          if (value.trim()) {
                            typingTimerRef.current = setTimeout(() => updateChatTyping(false), 3500);
                          }
                        }}
                        placeholder={`Mensaje para @${activeChatHandle}...`}
                        style={{
                          flex: 1,
                          padding: "10px 14px",
                          borderRadius: "999px",
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          fontSize: "13px",
                        }}
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg || !chatInput.trim()}
                        style={{
                          padding: "10px 16px",
                          borderRadius: "999px",
                          border: "none",
                          backgroundColor: chatInput.trim() ? theme.accentPurple : theme.elevated,
                          color: chatInput.trim() ? "#FFFFFF" : theme.muted,
                          fontWeight: 700,
                          fontSize: "12px",
                          cursor: chatInput.trim() && !sendingMsg ? "pointer" : "default",
                        }}
                      >
                        {sendingMsg ? "..." : "Enviar"}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => setNavTab("feed")}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "20px", cursor: "pointer", padding: 0 }}
                        >
                          ‹
                        </button>
                        <strong style={{ fontSize: "18px" }}>
                          {privateAccount ? "🔒 " : ""}
                          {activeHandle}
                        </strong>
                      </div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <button
                          type="button"
                          onClick={() => syncDirectMessages(activeHandle)}
                          title="Sincronizar mensajes"
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "999px",
                            padding: "5px 9px",
                            fontSize: "12px",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ↻
                        </button>
                        <button
                          type="button"
                          onClick={() => setNavTab("search")}
                          title="Nuevo mensaje"
                          style={{
                            border: "none",
                            background: "transparent",
                            color: theme.text,
                            fontSize: "20px",
                            cursor: "pointer",
                          }}
                        >
                          ✎
                        </button>
                      </div>
                    </div>

                    <input id="vicetagram-field-27"
                      type="text"
                      value={inboxSearch}
                      onChange={(e) => setInboxSearch(e.target.value)}
                      placeholder="Buscar conversaciones o jugadores..."
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: "12px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        fontSize: "13px",
                        boxSizing: "border-box",
                      }}
                    />

                    <div style={{ display: "flex", gap: "14px", overflowX: "auto", paddingBottom: "4px" }}>
                      <div style={{ display: "grid", justifyItems: "center", gap: "4px", minWidth: "74px" }}>
                        <button
                          type="button"
                          onClick={() => setQuickNoteModalOpen(true)}
                          style={{
                            backgroundColor: theme.elevated,
                            border: `1px solid ${theme.border}`,
                            borderRadius: "12px",
                            padding: "4px 7px",
                            fontSize: "10px",
                            color: theme.muted,
                            maxWidth: "84px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            cursor: "pointer",
                          }}
                        >
                          {noteBubble || "Deja una nota..."}
                        </button>
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={56} ring={myActiveStories.length > 0} />
                        <span style={{ fontSize: "11px", color: theme.muted }}>Tu nota</span>
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", borderBottom: `1px solid ${theme.border}` }}>
                      {[
                        { id: "primary", label: "Principal" },
                        { id: "general", label: "General" },
                        { id: "requests", label: "Solicitudes" },
                      ].map((tab) => {
                        const active = inboxTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setInboxTab(tab.id)}
                            style={{
                              padding: "8px 4px",
                              border: "none",
                              borderBottom: active ? "2px solid #A855F7" : "2px solid transparent",
                              background: "transparent",
                              color: active ? theme.text : theme.muted,
                              fontWeight: active ? 800 : 600,
                              fontSize: "12px",
                              cursor: "pointer",
                            }}
                          >
                            {tab.label}{tab.id === "primary" && unreadDmCount > 0 ? " · " + unreadDmCount : ""}
                          </button>
                        );
                      })}
                    </div>

                    {filteredInboxHandles.length === 0 ? (
                      <div style={{ padding: "28px 12px", textAlign: "center", display: "grid", gap: "8px", justifyItems: "center" }}>
                        <div style={{ fontSize: "14px", fontWeight: 700 }}>
                          {inboxTab === "requests" ? "Sin solicitudes de mensaje" : "Bandeja vacía"}
                        </div>
                        <div style={{ fontSize: "12px", color: theme.muted }}>
                          Busca una cuenta registrada y abre su chat para enviar o recibir mensajes.
                        </div>
                        <button
                          type="button"
                          onClick={() => setNavTab("search")}
                          style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                        >
                          Buscar usuarios
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: "6px" }}>
                        {filteredInboxHandles.map((handle) => {
                          const prof = directoryProfiles.find((p) => p.player_id === handle) || {
                            player_id: handle,
                            display_name: handle,
                            avatar_url: "",
                          };
                          const msgs = chatThreads[handle] || [];
                          const lastMsg = msgs.length > 0 ? msgs[msgs.length - 1] : null;
                          const unreadMessageCount = msgs.filter((message) => !message.fromMe && !message.read).length;
                          const isUnread = unreadPeers.includes(handle) || unreadMessageCount > 0;
                          const previewText = lastMsg
                            ? `${lastMsg.fromMe ? "Tú: " : ""}${lastMsg.mediaType === "image" ? "📷 Foto" : lastMsg.mediaType === "audio" ? "🎙 Nota de voz" : lastMsg.text}`
                            : "Toca para iniciar chat";

                          return (
                            <div
                              key={handle}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                padding: "9px 10px",
                                borderRadius: "14px",
                                backgroundColor: isUnread ? theme.elevated : theme.card,
                                border: `1px solid ${isUnread ? "#9333EA" : theme.border}`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setInspectedUser(prof)}
                                style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                              >
                                <AvatarImage src={prof.avatar_url} label={prof.display_name || handle} size={48} />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  markPeerAsRead(handle);
                                  setActiveChatHandle(handle);
                                  await syncDirectMessages(activeHandle);
                                }}
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  border: "none",
                                  background: "transparent",
                                  color: theme.text,
                                  textAlign: "left",
                                  cursor: "pointer",
                                  padding: 0,
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                                  <span style={{ fontWeight: isUnread ? 900 : 700, fontSize: "14px" }}>
                                    {prof.display_name || handle}
                                  </span>
                                  <span style={{ fontSize: "11px", color: isUnread ? "#C084FC" : theme.muted, fontWeight: isUnread ? 800 : 500 }}>
                                    {lastMsg?.time || ""}
                                  </span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginTop: "2px" }}>
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      color: isUnread ? theme.text : theme.muted,
                                      fontWeight: isUnread ? 700 : 400,
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                  >
                                    {previewText}
                                  </span>
                                  {isUnread && (
                                    <span aria-label={String(unreadMessageCount || 1) + " mensajes sin leer"}
                                      style={{ minWidth: "20px", height: "20px", padding: "0 5px", borderRadius: "999px", backgroundColor: "#A855F7", color: "#FFFFFF", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: 800, flexShrink: 0 }}>
                                      {unreadMessageCount || "•"}
                                    </span>
                                  )}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              ) : navTab === "reels" ? (
                <section className="vt-reels" aria-label="Reels de Vicetagram">
                  <header className="vt-reels-header">
                    <div><span className="vt-explore-eyebrow">VIDEOS DE LA COMUNIDAD</span><h1>Reels</h1><p>Momentos de Vice City en formato vertical.</p></div>
                    <button type="button" onClick={() => setNavTab("create")} className="vt-reels-create">＋ Crear</button>
                  </header>
                  {reelPosts.length === 0 ? (
                    <div className="vt-explore-empty"><span>▷</span><strong>Aún no hay Reels publicados</strong><p>Cuando la comunidad comparta vídeos, aparecerán aquí.</p><button type="button" onClick={() => setNavTab("create")}>Publicar el primer Reel</button></div>
                  ) : (
                    <div className="vt-reels-grid">
                      {reelPosts.map((p, idx) => (
                        <article className="vt-reel-card" key={p.id || idx}>
                          <video
                            src={p.video_url}
                            muted
                            loop
                            autoPlay
                            playsInline
                            controls
                            preload="metadata"
                            aria-label={`Reel publicado por @${p.player_id}`}
                            onClick={(event) => event.stopPropagation()}
                          />
                          <div className="vt-reel-caption">
                            <strong>@{p.player_id}</strong>
                            {p.caption ? <span>{p.caption}</span> : null}
                            <small>{Number(p.views_count) || 0} visualizaciones</small>
                          </div>
                          <button type="button" className="vt-reel-open" onClick={() => setViewedPost(p)} aria-label={`Abrir Reel de @${p.player_id}`}>↗</button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              ) : navTab === "create" ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <form
                    onSubmit={handlePublishCapture}
                    style={{ display: "grid", gap: "12px", padding: "14px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "14px" }}>Nueva publicación o Reel</div>
                    <label className="vt-create-upload" htmlFor="vicetagram-field-28">
                      <span aria-hidden="true">＋</span><strong>Agregar fotos o video</strong>
                      <small>Hasta 10 fotos por carrusel · 1 video por Reel</small>
                    </label>
                    <input id="vicetagram-field-28" className="vt-create-file-input" type="file" multiple accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" onChange={handleFileChange} aria-label="Seleccionar fotos o video" />
                    {selectedFiles.length > 0 && (
                      <div className="vt-create-selection" aria-live="polite">
                        <div className="vt-create-selection-heading">
                          <strong>{selectedFile?.type?.startsWith("video/") ? "Video seleccionado" : selectedFiles.length === 1 ? "Foto seleccionada" : "Carrusel seleccionado"}</strong>
                          <span>{selectedFiles.length} {selectedFiles.length === 1 ? "archivo" : "archivos"}</span>
                          <button type="button" onClick={() => { setSelectedFile(null); setSelectedFiles([]); setAiFilterApplied(false); }}>Quitar todo</button>
                        </div>
                        <div className="vt-create-file-list">
                          {selectedFiles.map((file, index) => (
                            <div className="vt-create-file-row" key={file.name + "-" + file.size + "-" + index}>
                              <span className="vt-create-file-icon" aria-hidden="true">{file.type.startsWith("video/") ? "▷" : "▧"}</span>
                              <span><strong>{file.name}</strong><small>{(file.size / (1024 * 1024)).toFixed(1)} MB</small></span>
                              <button type="button" aria-label={"Quitar " + file.name} onClick={() => {
                                const next = selectedFiles.filter((_, fileIndex) => fileIndex !== index);
                                setSelectedFiles(next); setSelectedFile(next[0] || null); setAiFilterApplied(false);
                              }}>×</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="vt-create-caption-wrap">
                      <textarea id="vicetagram-field-29" value={caption} maxLength={2200} rows={4}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder="Escribe un pie de foto para tu publicación..." aria-label="Pie de foto" />
                      <span>{caption.length}/2200</span>
                    </div>
                    {aiFilterEnabled && (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                        <input id="vicetagram-field-30"
                          type="checkbox"
                          checked={aiFilterApplied}
                          disabled={!selectedFile || selectedFile.type.startsWith("video/")}
                          onChange={(e) => setAiFilterApplied(e.target.checked)}
                        />
                        Aplicar filtro visual IA (solo en capturas del juego)
                      </label>
                    )}
                    <button
                      type="submit"
                      disabled={loading || !selectedFile}
                      style={{
                        padding: "11px",
                        borderRadius: "10px",
                        border: "none",
                        background: selectedFile ? "linear-gradient(90deg, #581C87 0%, #DB2777 100%)" : theme.elevated,
                        color: selectedFile ? "#FFFFFF" : theme.muted,
                        fontWeight: 800,
                        fontSize: "13px",
                        cursor: selectedFile && !loading ? "pointer" : "not-allowed",
                      }}
                    >
                      {loading ? "Publicando contenido..." : selectedFile?.type?.startsWith("video/") ? "Publicar Reel" : "Compartir publicación"}
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => setStoryComposerOpen(true)}
                    style={{
                      padding: "11px",
                      borderRadius: "12px",
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.card,
                      color: theme.text,
                      fontWeight: 700,
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    + Subir Historia de 24 horas (va a Recuerdos al expirar)
                  </button>
                </div>
              ) : navTab === "search" ? (
                <section className="vt-explore" aria-label="Buscar jugadores en Vicetagram">
                  <header className="vt-explore-heading">
                    <div>
                      <span className="vt-explore-eyebrow">ENCUENTRA JUGADORES</span>
                      <h1>Buscar</h1>
                      <p>Busca jugadores por identificador o nombre de perfil.</p>
                    </div>
                    <button type="button" className="vt-explore-refresh" onClick={refreshAllData} aria-label="Actualizar cuentas" title="Actualizar">↻</button>
                  </header>
                  <label className="vt-explore-search">
                    <span aria-hidden="true">⌕</span>
                    <input
                      id="vicetagram-search-players"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar jugadores..."
                      aria-label="Buscar jugadores por nombre o identificador"
                    />
                    {searchQuery && <button type="button" onClick={() => setSearchQuery("")} aria-label="Limpiar búsqueda">×</button>}
                  </label>
                  <section className="vt-explore-account-results" aria-label="Resultados de jugadores">
                    <div className="vt-explore-section-title"><strong>{searchQuery.trim() ? "Resultados" : "Jugadores de Vicetagram"}</strong><span>{filteredDirectory.length} cuentas</span></div>
                    {filteredDirectory.length === 0 ? (
                      <div className="vt-explore-empty"><span>⌕</span><strong>{searchQuery.trim() ? "No encontramos jugadores" : "Aún no hay otros jugadores"}</strong><p>Prueba otro nombre o identificador.</p></div>
                    ) : (
                      <div className="vt-explore-account-grid">
                        {filteredDirectory.map((u) => {
                          const isAdded = myFollowingList.includes(u.player_id);
                          return (
                            <article key={u.player_id} className="vt-explore-account">
                              <button type="button" className="vt-explore-account-main" onClick={() => setInspectedUser(u)}>
                                <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={54} />
                                <span className="vt-explore-account-copy">
                                  <strong>{u.display_name || u.player_id}</strong>
                                  <small>@{u.player_id}{u.is_private ? " · Privada" : ""}</small>
                                  {u.bio ? <small className="vt-explore-bio">{u.bio}</small> : null}
                                </span>
                              </button>
                              <div className="vt-explore-account-actions">
                                <button type="button" className={isAdded ? "is-following" : "is-follow"} onClick={() => handleFollowOrAddUser(u.player_id)}>{isAdded ? "Siguiendo ✓" : "Seguir"}</button>
                                <button type="button" className="is-message" onClick={async () => { markPeerAsRead(u.player_id); setActiveChatHandle(u.player_id); setNavTab("messages"); await syncDirectMessages(activeHandle); }}>Mensaje</button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </section>
              ) : navTab === "explore" ? (
                <section className="vt-explore" aria-label="Explorar publicaciones y tendencias de Vicetagram">
                  <header className="vt-explore-heading">
                    <div>
                      <span className="vt-explore-eyebrow">DESCUBRE LA COMUNIDAD</span>
                      <h1>Explorar</h1>
                      <p>Encuentra jugadores, publicaciones y momentos de Vice City.</p>
                    </div>
                    <button type="button" className="vt-explore-refresh" onClick={refreshAllData} aria-label="Actualizar resultados" title="Actualizar">↻</button>
                  </header>

                  <label className="vt-explore-search">
                    <span aria-hidden="true">⌕</span>
                    <input
                      id="vicetagram-field-31"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar personas, publicaciones o #hashtags"
                      aria-label="Buscar personas, publicaciones o hashtags"
                    />
                    {searchQuery && <button type="button" onClick={() => setSearchQuery("")} aria-label="Limpiar búsqueda">×</button>}
                  </label>

                  <div className="vt-explore-tabs" role="tablist" aria-label="Tipo de resultados">
                    <button type="button" role="tab" aria-selected={exploreTab === "accounts"} className={exploreTab === "accounts" ? "is-active" : ""} onClick={() => setExploreTab("accounts")}>Personas <span>{filteredDirectory.length}</span></button>
                    <button type="button" role="tab" aria-selected={exploreTab === "posts"} className={exploreTab === "posts" ? "is-active" : ""} onClick={() => setExploreTab("posts")}>Publicaciones <span>{filteredExplorePosts.length}</span></button>
                  </div>

                  {!normalizedExploreQuery && trendingExploreTags.length > 0 && (
                    <section className="vt-explore-trends" aria-label="Hashtags populares en publicaciones">
                      <div className="vt-explore-section-title"><strong>Temas de la comunidad</strong><span>Desde publicaciones recientes</span></div>
                      <div className="vt-explore-tag-list">
                        {trendingExploreTags.map((tag) => (
                          <button type="button" key={tag} onClick={() => { setSearchQuery(tag); setExploreTab("posts"); }}>{tag}</button>
                        ))}
                      </div>
                    </section>
                  )}

                  {exploreTab === "accounts" ? (
                    <section className="vt-explore-account-results" aria-label="Cuentas registradas">
                      <div className="vt-explore-section-title"><strong>{normalizedExploreQuery ? "Resultados de personas" : "Jugadores de Vicetagram"}</strong><span>{filteredDirectory.length} cuentas</span></div>
                      {filteredDirectory.length === 0 ? (
                        <div className="vt-explore-empty"><span>⌕</span><strong>No encontramos esa cuenta</strong><p>Prueba con otro nombre o identificador.</p></div>
                      ) : (
                        <div className="vt-explore-account-grid">
                          {filteredDirectory.map((u) => {
                            const isAdded = myFollowingList.includes(u.player_id);
                            return (
                              <article key={u.player_id} className="vt-explore-account">
                                <button type="button" className="vt-explore-account-main" onClick={() => setInspectedUser(u)}>
                                  <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={54} />
                                  <span className="vt-explore-account-copy">
                                    <strong>{u.display_name || u.player_id}</strong>
                                    <small>@{u.player_id}{u.is_private ? " · Privada" : ""}</small>
                                    {u.bio ? <small className="vt-explore-bio">{u.bio}</small> : null}
                                  </span>
                                </button>
                                <div className="vt-explore-account-actions">
                                  <button type="button" className={isAdded ? "is-following" : "is-follow"} onClick={() => handleFollowOrAddUser(u.player_id)}>{isAdded ? "Siguiendo ✓" : "Seguir"}</button>
                                  <button type="button" className="is-message" onClick={async () => { markPeerAsRead(u.player_id); setActiveChatHandle(u.player_id); setNavTab("messages"); await syncDirectMessages(activeHandle); }}>Mensaje</button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  ) : (
                    <section className="vt-explore-post-results" aria-label="Publicaciones para explorar">
                      <div className="vt-explore-section-title"><strong>{normalizedExploreQuery ? "Publicaciones encontradas" : "Descubre publicaciones"}</strong><span>{filteredExplorePosts.length} resultados</span></div>
                      {filteredExplorePosts.length === 0 ? (
                        <div className="vt-explore-empty"><span>▧</span><strong>No hay publicaciones para mostrar</strong><p>Prueba otro término o vuelve más tarde.</p></div>
                      ) : (
                        <div className="vt-explore-post-grid">
                          {filteredExplorePosts.map((post, index) => {
                            const media = getPostMediaItems(post);
                            const author = directoryProfiles.find((profile) => profile.player_id === post.player_id);
                            return (
                              <button type="button" key={post.id || index} className="vt-explore-post-tile" onClick={() => setViewedPost(post)} aria-label={`Abrir publicación de @${post.player_id}`}>
                                {post.media_type === "video" && post.video_url
                                  ? <video src={post.video_url} muted playsInline preload="metadata" />
                                  : media[0] ? <img src={media[0]} alt={post.caption || `Publicación de ${post.player_id}`} loading="lazy" /> : <span className="vt-explore-text-post">{post.caption || "Publicación de la comunidad"}</span>}
                                <span className="vt-explore-post-overlay"><strong>@{post.player_id}</strong><small>{author?.display_name || ""}</small></span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}
                </section>
              ) : navTab === "profile" ? (
                <div style={{ display: "grid", gap: "11px" }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "36px 1fr 68px",
                      alignItems: "center",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setStoryComposerOpen(true)}
                      aria-label="Nueva historia o publicación"
                      style={{
                        border: "none",
                        background: "transparent",
                        color: theme.text,
                        fontSize: "26px",
                        lineHeight: 1,
                        fontWeight: 300,
                        cursor: "pointer",
                        padding: 0,
                        textAlign: "left",
                      }}
                    >
                      +
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePrivacy()}
                      title="Cambiar entre cuenta Pública y Privada"
                      style={{
                        justifySelf: "center",
                        border: "none",
                        background: "transparent",
                        color: theme.text,
                        fontWeight: 800,
                        fontSize: "15px",
                        cursor: "pointer",
                        padding: "2px 6px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <span>{privateAccount ? "🔒" : "🌐"}</span>
                      <span>{activeHandle}</span>
                    </button>

                    <div style={{ display: "flex", gap: "12px", alignItems: "center", justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        onClick={() => setMemoriesModalOpen(true)}
                        title="Recuerdos y Archivo de Historias"
                        style={{
                          border: "none",
                          background: "transparent",
                          color: theme.text,
                          fontSize: "16px",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        ↺
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsSearch("");
                          setNavTab("settings");
                        }}
                        title="Configuración y actividad"
                        style={{
                          border: "none",
                          background: "transparent",
                          color: theme.text,
                          fontSize: "20px",
                          cursor: "pointer",
                          padding: 0,
                          lineHeight: 1,
                        }}
                      >
                        ☰
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "16px", paddingTop: "4px" }}>
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => setQuickNoteModalOpen(true)}
                        style={{
                          position: "absolute",
                          top: "-18px",
                          left: "50%",
                          transform: "translateX(-50%)",
                          backgroundColor: theme.elevated,
                          border: `1px solid ${theme.border}`,
                          borderRadius: "12px",
                          padding: "3px 8px",
                          fontSize: "10.5px",
                          color: theme.text,
                          whiteSpace: "nowrap",
                          maxWidth: "110px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          cursor: "pointer",
                          zIndex: 2,
                        }}
                      >
                        {noteBubble || "Nota..."}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (myActiveStories.length > 0) {
                            void openStory(myActiveStories[0]);
                          } else {
                            setEnlargedAvatar({
                              url: avatarUrl,
                              label: activeDisplayName,
                              handle: activeHandle,
                            });
                          }
                        }}
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", display: "block" }}
                      >
                        <AvatarImage
                          src={avatarUrl}
                          label={activeDisplayName}
                          size={78}
                          ring={myActiveStories.length > 0 || Boolean(noteBubble)}
                          greenRing={myActiveStories[0]?.close_friends}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setStoryComposerOpen(true)}
                        aria-label="Agregar historia"
                        style={{
                          position: "absolute",
                          bottom: "1px",
                          right: "1px",
                          width: "22px",
                          height: "22px",
                          borderRadius: "999px",
                          backgroundColor: "#FFFFFF",
                          color: "#000000",
                          border: `2px solid ${theme.surface}`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "15px",
                          fontWeight: 900,
                          lineHeight: 1,
                          cursor: "pointer",
                          padding: 0,
                          zIndex: 3,
                        }}
                      >
                        +
                      </button>
                    </div>

                    <div className="vt-profile-stats">
                      <div className="vt-profile-stat">
                        <strong>{myPosts.length}</strong><span>publicaciones</span>
                      </div>
                      <button type="button" className="vt-profile-stat" onClick={() => { setProfileConnectionsTab("followers"); setProfileConnectionsOpen(true); }}>
                        <strong>{myFollowersList.length}</strong><span>seguidores</span>
                      </button>
                      <button type="button" className="vt-profile-stat" onClick={() => { setProfileConnectionsTab("following"); setProfileConnectionsOpen(true); }}>
                        <strong>{myFollowingList.length}</strong><span>seguidos</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: "7px", fontWeight: 700, fontSize: "14px" }}>
                        {activeDisplayName}
                        {isOwner && <CreatorBadge />}
                      </span>
                      <GoldStarRow count={warningStars} size={15} />
                    </div>
                    {bioText && (
                      <div style={{ fontSize: "12.5px", lineHeight: 1.35, whiteSpace: "pre-line", color: theme.text }}>{bioText}</div>
                    )}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", marginTop: "2px" }}>
                      {musicTrack && (
                        <span
                          style={{
                            backgroundColor: theme.elevated,
                            border: `1px solid ${theme.border}`,
                            borderRadius: "10px",
                            padding: "4px 9px",
                            fontSize: "11px",
                            fontWeight: 600,
                          }}
                        >
                          ▷ {musicTrack}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setMemoriesModalOpen(true)}
                        style={{
                          backgroundColor: theme.elevated,
                          border: `1px solid ${theme.border}`,
                          borderRadius: "10px",
                          padding: "4px 9px",
                          fontSize: "11px",
                          color: theme.text,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Recuerdos ({myMemoryStories.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEnlargedAvatar({
                            url: avatarUrl,
                            label: activeDisplayName,
                            handle: activeHandle,
                          })
                        }
                        style={{
                          backgroundColor: theme.elevated,
                          border: `1px solid ${theme.border}`,
                          borderRadius: "10px",
                          padding: "4px 9px",
                          fontSize: "11px",
                          color: theme.muted,
                          cursor: "pointer",
                        }}
                      >
                        Ampliar foto
                      </button>
                    </div>
                  </div>

                  {editingProfile && (
                    <form
                      onSubmit={handleSaveProfileChanges}
                      style={{ display: "grid", gap: "8px", padding: "12px", borderRadius: "12px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                    >
                      <div className="vt-profile-edit-heading"><strong>Editar perfil</strong><span>Personaliza cómo te ve la comunidad</span></div>
                      <input id="vicetagram-field-32"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nombre visible"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <textarea id="vicetagram-field-33"
                        rows={2}
                        value={bioText}
                        onChange={(e) => setBioText(e.target.value)}
                        placeholder="Biografía (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input id="vicetagram-field-34"
                        type="text"
                        value={noteBubble}
                        onChange={(e) => setNoteBubble(e.target.value)}
                        placeholder="Nota / estado (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input id="vicetagram-field-35"
                        type="text"
                        value={musicTrack}
                        onChange={(e) => setMusicTrack(e.target.value)}
                        placeholder="Música del perfil (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", padding: "6px 8px", borderRadius: "8px", backgroundColor: theme.elevated }}>
                        <span>Estado de cuenta</span>
                        <select id="vicetagram-field-36"
                          value={privateAccount ? "privada" : "publica"}
                          onChange={(e) => setPrivateAccount(e.target.value === "privada")}
                          style={{ padding: "4px 8px", borderRadius: "6px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                        >
                          <option value="publica">Pública</option>
                          <option value="privada">Privada</option>
                        </select>
                      </label>
                      <label style={{ fontSize: "11px", color: theme.muted }}>
                        Foto de perfil:
                        <input id="vicetagram-field-37" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} style={{ marginTop: "4px", display: "block", fontSize: "11px" }} />
                      </label>
                      <button
                        type="submit"
                        style={{ padding: "9px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        Guardar perfil
                      </button>
                    </form>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 36px", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => setEditingProfile(!editingProfile)}
                      style={{
                        padding: "8px",
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Editar perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareModalOpen(true)}
                      style={{
                        padding: "8px",
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Compartir perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavTab("search")}
                      title="Buscar y agregar personas"
                      style={{
                        borderRadius: "10px",
                        border: "none",
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      +👤
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "12px", alignItems: "center", overflowX: "auto", padding: "2px 0" }}>
                    <button
                      type="button"
                      onClick={() => setStoryComposerOpen(true)}
                      style={{ display: "grid", justifyItems: "center", gap: "4px", border: "none", background: "transparent", color: theme.text, cursor: "pointer", padding: 0 }}
                    >
                      <div
                        style={{
                          width: "56px",
                          height: "56px",
                          borderRadius: "999px",
                          border: `1.5px solid ${theme.border}`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "24px",
                          fontWeight: 300,
                        }}
                      >
                        +
                      </div>
                      <span style={{ fontSize: "11px" }}>Nueva</span>
                    </button>

                    {highlights.map((hl) => (
                      <button
                        key={hl.id}
                        type="button"
                        onClick={() => {
                          const foundStory = myMemoryStories.find((s) => s.id === hl.story_id);
                          if (foundStory) void openStory(foundStory);
                        }}
                        style={{ display: "grid", justifyItems: "center", gap: "4px", border: "none", background: "transparent", color: theme.text, cursor: "pointer", padding: 0 }}
                      >
                        <AvatarImage src={hl.cover_url} label={hl.title} size={56} ring={true} />
                        <span style={{ fontSize: "11px" }}>{hl.title}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderBottom: `1px solid ${theme.border}`, textAlign: "center" }}>
                    {[
                      { id: "posts", icon: "⊞" },
                      { id: "reels", icon: "▷" },
                      { id: "repost", icon: "⇄" },
                      { id: "saved", icon: "🔖" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setProfileGridTab(t.id)}
                        aria-label={t.id === "posts" ? "Publicaciones" : t.id === "reels" ? "Reels" : t.id === "repost" ? "Republicaciones" : "Guardados"}
                        aria-pressed={profileGridTab === t.id}
                        className="vt-profile-grid-tab"
                        style={{
                          padding: "9px",
                          border: "none",
                          borderBottom: profileGridTab === t.id ? `2px solid ${theme.text}` : "2px solid transparent",
                          background: "transparent",
                          color: profileGridTab === t.id ? theme.text : theme.muted,
                          fontSize: "15px",
                          cursor: "pointer",
                        }}
                      >
                        {t.icon}
                      </button>
                    ))}
                  </div>

                  {displayedProfilePosts.length === 0 ? (
                    <div style={{ padding: "24px 12px", textAlign: "center", display: "grid", gap: "8px", justifyItems: "center" }}>
                      <div style={{ fontSize: "17px", fontWeight: 800 }}>Crea tu primera publicación</div>
                      <div style={{ fontSize: "12px", color: theme.muted }}>Comparte tu punto de vista.</div>
                      <button
                        type="button"
                        onClick={() => setNavTab("create")}
                        style={{
                          marginTop: "6px",
                          padding: "9px 22px",
                          borderRadius: "10px",
                          border: "none",
                          backgroundColor: "#4F46E5",
                          color: "#FFFFFF",
                          fontWeight: 700,
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        Crear
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px" }}>
                      {displayedProfilePosts.map((p, idx) => (
                        <button
                          key={p.id || idx}
                          type="button"
                          onClick={() => setViewedPost(p)}
                          style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated, border: "none", padding: 0, cursor: "pointer" }}
                        >
                          {p.media_type === "video" && p.video_url ? (
                            <video src={p.video_url} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : getPostMediaItems(p).length ? (
                            <img src={getPostMediaItems(p)[0]} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ backgroundColor: "#000000", color: "#F5F5F5", display: "grid" }}>
                  <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: "14px" }}>
                    <button
                      type="button"
                      onClick={() => setNavTab("profile")}
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "999px",
                        border: "none",
                        backgroundColor: "#18181B",
                        color: "#FFFFFF",
                        fontSize: "20px",
                        cursor: "pointer",
                      }}
                    >
                      ‹
                    </button>
                    <strong style={{ fontSize: "18px", fontWeight: 700 }}>Configuración y actividad</strong>
                  </div>

                  <div className="vt-settings-intro"><strong>Configuración y privacidad</strong><span>Controla tu cuenta, seguridad, contenido y experiencia en Vicetagram.</span></div>
                  <div className="vt-settings-search">
                    <input id="vicetagram-field-38"
                      type="text"
                      value={settingsSearch}
                      onChange={(e) => setSettingsSearch(e.target.value)}
                      placeholder="Buscar en configuración..."
                      style={{
                        width: "100%",
                        padding: "9px 14px",
                        borderRadius: "999px",
                        border: "none",
                        backgroundColor: "#262629",
                        color: "#F5F5F5",
                        fontSize: "14px",
                        boxSizing: "border-box",
                      }}
                    />
                    {settingsSearch && <button type="button" onClick={() => setSettingsSearch("")} aria-label="Limpiar búsqueda">×</button>}
                  </div>

                  {matchesSettingsFilter("Cuenta de Meta", "Contraseña, seguridad, datos personales") && (
                    <SettingsSectionBlock header="Tu cuenta">
                      <SettingsRow
                        icon="∞"
                        title="Cuenta de Meta"
                        subtitle="Contraseña, seguridad, datos personales, experiencias multiperfil, preferencias de anuncios"
                        onClick={() => setActiveSubModal("meta_account")}
                      />
                    </SettingsSectionBlock>
                  )}

                  <SettingsSectionBlock header="Cómo usas Instagram">
                    {matchesSettingsFilter("Guardado") && (
                      <SettingsRow
                        icon="🔖"
                        title="Guardado"
                        onClick={() => {
                          setProfileGridTab("saved");
                          setNavTab("profile");
                        }}
                      />
                    )}
                    {matchesSettingsFilter("Archivo", "Recuerdos e historias") && (
                      <SettingsRow
                        icon="↺"
                        title="Archivo"
                        onClick={() => setMemoriesModalOpen(true)}
                      />
                    )}
                    {matchesSettingsFilter("Tu actividad") && (
                      <SettingsRow
                        icon="📈"
                        title="Tu actividad"
                        onClick={() => setActiveSubModal("activity")}
                      />
                    )}
                    {matchesSettingsFilter("Notificaciones", "Sonidos y alertas") && (
                      <SettingsRow
                        icon="🔔"
                        title="Notificaciones"
                        valueText={muteNotifications ? "Silencio" : soundTone}
                        onClick={() => setActiveSubModal("notifications_sound")}
                      />
                    )}
                    {matchesSettingsFilter("Administración del tiempo") && (
                      <SettingsRow
                        icon="🕒"
                        title="Administración del tiempo"
                        onClick={() => setActiveSubModal("time_management")}
                      />
                    )}
                    {matchesSettingsFilter("Instagram para iPad") && (
                      <SettingsRow
                        icon="📱"
                        title="Instagram para iPad"
                        onClick={() => setInfoMsg("Diseño adaptable habilitado.")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Quién puede ver tu contenido">
                    {matchesSettingsFilter("Privacidad del perfil", privateAccount ? "Privada" : "Pública") && (
                      <SettingsRow
                        icon="🔒"
                        title="Privacidad del perfil"
                        valueText={privateAccount ? "Privada" : "Pública"}
                        onClick={() => handleTogglePrivacy()}
                      />
                    )}
                    {matchesSettingsFilter("Mejores amigos") && (
                      <SettingsRow
                        icon="✳"
                        title="Mejores amigos"
                        valueText={String(closeFriends.length)}
                        onClick={() => setActiveSubModal("close_friends")}
                      />
                    )}
                    {matchesSettingsFilter("Publicaciones cruzadas") && (
                      <SettingsRow
                        icon="⊞"
                        title="Publicaciones cruzadas"
                        onClick={() => setActiveSubModal("interaction_controls")}
                      />
                    )}
                    {matchesSettingsFilter("Bloqueados") && (
                      <SettingsRow
                        icon="⊘"
                        title="Bloqueados"
                        valueText={String(blockedUsers.length)}
                        onClick={() => setActiveSubModal("blocked")}
                      />
                    )}
                    {matchesSettingsFilter("Historia, video en vivo y ubicación") && (
                      <SettingsRow
                        icon="◌"
                        title="Historia, video en vivo y ubicación"
                        onClick={() => setStoryComposerOpen(true)}
                      />
                    )}
                    {matchesSettingsFilter("Actividad en el feed Amigos") && (
                      <SettingsRow
                        icon="👥"
                        title='Actividad en el feed "Amigos"'
                        onClick={() => setActiveSubModal("interaction_controls")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Cómo los demás pueden interactuar contigo">
                    {matchesSettingsFilter("Mensajes y respuestas a historias") && (
                      <SettingsRow
                        icon="✈"
                        title="Mensajes y respuestas a historias"
                        onClick={() => setNavTab("messages")}
                      />
                    )}
                    {matchesSettingsFilter("Etiquetas y menciones") && (
                      <SettingsRow
                        icon="@"
                        title="Etiquetas y menciones"
                        onClick={() => setActiveSubModal("interaction_controls")}
                      />
                    )}
                    {matchesSettingsFilter("Comentarios") && (
                      <SettingsRow
                        icon="💬"
                        title="Comentarios"
                        onClick={() => setActiveSubModal("interaction_controls")}
                      />
                    )}
                    {matchesSettingsFilter("Contenido compartido") && (
                      <SettingsRow
                        icon="⇄"
                        title="Contenido compartido"
                        onClick={() => setActiveSubModal("interaction_controls")}
                      />
                    )}
                    {matchesSettingsFilter("Restringidas") && (
                      <SettingsRow
                        icon="⊗"
                        title="Restringidas"
                        valueText={String(restrictedUsers.length)}
                        onClick={() => setActiveSubModal("restricted")}
                      />
                    )}
                    {matchesSettingsFilter("Limitar interacciones") && (
                      <SettingsRow
                        icon="!"
                        title="Limitar interacciones"
                        valueText={limitInteractions ? "Activar" : "Desactivar"}
                        onClick={() => {
                          setLimitInteractions(!limitInteractions);
                          setInfoMsg(!limitInteractions ? "Interacciones limitadas activadas." : "Interacciones limitadas desactivadas.");
                        }}
                      />
                    )}
                    {matchesSettingsFilter("Palabras ocultas") && (
                      <SettingsRow
                        icon="Aa"
                        title="Palabras ocultas"
                        onClick={() => {
                          const nextWord = hiddenWords ? "" : "spam";
                          setHiddenWords(nextWord);
                          setInfoMsg(nextWord ? "Filtro de palabras ocultas activo." : "Filtro de palabras ocultas vacío.");
                        }}
                      />
                    )}
                    {matchesSettingsFilter("Seguir e invitar a amigos") && (
                      <SettingsRow
                        icon="+👤"
                        title="Seguir e invitar a amigos"
                        onClick={() => setNavTab("search")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Qué ves">
                    {matchesSettingsFilter("Favoritos") && (
                      <SettingsRow
                        icon="☆"
                        title="Favoritos"
                        valueText={String(favoriteUsers.length)}
                        onClick={() => setActiveSubModal("favorites")}
                      />
                    )}
                    {matchesSettingsFilter("Silenciados") && (
                      <SettingsRow
                        icon="🔕"
                        title="Silenciados"
                        valueText={String(mutedUsers.length)}
                        onClick={() => setActiveSubModal("muted")}
                      />
                    )}
                    {matchesSettingsFilter("Preferencias de contenido") && (
                      <SettingsRow
                        icon="⊡"
                        title="Preferencias de contenido"
                        onClick={() => setActiveSubModal("commands_console")}
                      />
                    )}
                    {matchesSettingsFilter("Me gusta y veces que se compartió") && (
                      <SettingsRow
                        icon="♡"
                        title="Me gusta y veces que se compartió"
                        onClick={() => setActiveSubModal("activity")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Tu app y contenido multimedia">
                    {matchesSettingsFilter("Permisos del dispositivo") && (
                      <SettingsRow
                        icon="📱"
                        title="Permisos del dispositivo"
                        onClick={() => setActiveSubModal("notifications_sound")}
                      />
                    )}
                    {matchesSettingsFilter("Archivo y descarga") && (
                      <SettingsRow
                        icon="⬇"
                        title="Archivo y descarga"
                        onClick={() => setMemoriesModalOpen(true)}
                      />
                    )}
                    {matchesSettingsFilter("Accesibilidad") && (
                      <SettingsRow
                        icon="♿"
                        title="Accesibilidad"
                        onClick={() => setDarkMode(!darkMode)}
                      />
                    )}
                    {matchesSettingsFilter("Idioma y traducciones") && (
                      <SettingsRow
                        icon="🌐"
                        title="Idioma y traducciones"
                        valueText={appLanguage}
                        onClick={() => setActiveSubModal("accessibility")}
                      />
                    )}
                    {matchesSettingsFilter("Calidad del contenido multimedia") && (
                      <SettingsRow
                        icon="📶"
                        title="Calidad del contenido multimedia"
                        valueText={mediaQuality}
                        onClick={() => setActiveSubModal("accessibility")}
                      />
                    )}
                    {matchesSettingsFilter("Permisos de apps y sitios web") && (
                      <SettingsRow
                        icon="🔗"
                        title="Permisos de apps y sitios web"
                        onClick={() => setActiveSubModal("meta_account")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Centro para familias">
                    {matchesSettingsFilter("Supervisión de cuentas de adolescente") && (
                      <SettingsRow
                        icon="👨‍👩‍👧"
                        title="Supervisión de cuentas de adolescente"
                        onClick={() => setActiveSubModal("info_panel")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Tus estadísticas y herramientas">
                    {matchesSettingsFilter("Tipo de perfil y herramientas") && (
                      <SettingsRow
                        icon="📊"
                        title="Tipo de perfil y herramientas"
                        valueText={accountType}
                        onClick={() => setActiveSubModal("commands_console")}
                      />
                    )}
                    {matchesSettingsFilter("Meta Verified") && (
                      <SettingsRow
                        icon="✓"
                        title="Meta Verified"
                        valueText={metaVerifiedActive ? "Activo" : "No suscrito"}
                        onClick={() => {
                          setMetaVerifiedActive(!metaVerifiedActive);
                          setInfoMsg(!metaVerifiedActive ? "Insignia Meta Verified activada." : "Insignia Meta Verified desactivada.");
                        }}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="También de Meta">
                    {matchesSettingsFilter("Instagram Plus") && (
                      <SettingsRow
                        icon="∞"
                        title="Instagram Plus"
                        valueText={igPlusActive ? "Activo" : "Explorar"}
                        onClick={() => {
                          setIgPlusActive(!igPlusActive);
                          setInfoMsg(!igPlusActive ? "Instagram Plus activado." : "Instagram Plus desactivado.");
                        }}
                      />
                    )}
                  </SettingsSectionBlock>

                  <SettingsSectionBlock header="Ayuda">
                    {matchesSettingsFilter("Ayuda") && (
                      <SettingsRow
                        icon="?"
                        title="Ayuda"
                        onClick={() => setActiveSubModal("help_assistant")}
                      />
                    )}
                    {matchesSettingsFilter("Servicio de ayuda") && (
                      <SettingsRow
                        icon="🛡"
                        title="Servicio de ayuda"
                        onClick={() => setActiveSubModal("info_panel")}
                      />
                    )}
                    {matchesSettingsFilter("Consola de Comandos y Moderación") && (
                      <SettingsRow
                        icon="⌘"
                        title="Consola de Comandos y Moderación"
                        valueText={`${warningStars}/5 ★`}
                        onClick={() => setActiveSubModal("commands_console")}
                      />
                    )}
                  </SettingsSectionBlock>

                  <div style={{ padding: "14px", display: "grid", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={async () => {
                        try { await getSupabaseBrowserClient().auth.signOut(); } catch (error) { setErrorMsg(error?.message || "No se pudo cerrar la sesión."); }
                        setCurrentUser(null);
                        try {
                          window.sessionStorage.removeItem("vicetagram_access_token");
                          window.sessionStorage.removeItem("vicetagram_refresh_token");
                        } catch {}
                        setActiveChatHandle(null);
                        setInspectedUser(null);
                        setScreen("auth");
                      }}
                      style={{
                        padding: "12px 6px",
                        border: "none",
                        background: "transparent",
                        color: "#3B82F6",
                        fontWeight: 700,
                        fontSize: "14px",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!activeChatHandle && (
              <div
                style={{
                  position: "sticky",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  zIndex: 25,
                  padding: "8px 14px 12px",
                  background: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.82) 38%, rgba(0,0,0,0.96) 100%)",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <nav
                  aria-label="Navegación principal"
                  style={{
                    width: "100%",
                    height: "52px",
                    borderRadius: "999px",
                    backgroundColor: "rgba(38, 38, 42, 0.94)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    display: "grid",
                    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                    alignItems: "center",
                    padding: "0 6px",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.6)",
                  }}
                >
                  {[
                    { id: "feed", kind: "feed", label: "Inicio" },
                    { id: "search", kind: "search", label: "Buscar" },
                    { id: "explore", kind: "explore", label: "Explorar" },
                    { id: "create", kind: "create", label: "Crear publicación" },
                    { id: "reels", kind: "reels", label: "Reels" },
                    { id: "messages", kind: "messages", label: "Mensajes", badge: unreadDmCount },
                    { id: "profile", kind: "profile", label: "Perfil" },
                  ].map((item) => {
                    const active = navTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          setInspectedUser(null);
                          setNavTab(item.id);
                        }}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <PillNavIcon
                          kind={item.kind}
                          active={active}
                          badge={item.badge || 0}
                          avatarSrc={avatarUrl}
                          avatarLabel={activeDisplayName}
                        />
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
