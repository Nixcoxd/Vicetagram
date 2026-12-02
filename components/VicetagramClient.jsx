"use client";

import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const LOGIN_BG_SRC = "/login-bg.jpg";
const PRIVATE_CAPTURE_BUCKET = "captures-private";
const PRIVATE_REEL_BUCKET = "reels-private";

function storageObjectPath(reference, bucket) {
  if (typeof reference !== "string" || !reference) return null;
  const prefix = `${bucket}/`;
  if (reference.startsWith(prefix)) return reference.slice(prefix.length);
  const publicMarker = `/storage/v1/object/public/${bucket}/`;
  const privateMarker = `/storage/v1/object/${bucket}/`;
  const marker = reference.includes(publicMarker) ? publicMarker : reference.includes(privateMarker) ? privateMarker : null;
  return marker ? reference.slice(reference.indexOf(marker) + marker.length) : null;
}

async function resolvePrivateStorageUrl(reference, bucket) {
  const path = storageObjectPath(reference, bucket);
  if (!path) return reference || "";
  try {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60);
    if (error) throw error;
    return data?.signedUrl || "";
  } catch {
    return "";
  }
}

async function resolveVicetagramMedia(reference) {
  if (typeof reference !== "string" || !reference) return "";
  if (reference.startsWith(`${PRIVATE_CAPTURE_BUCKET}/`) || reference.includes(`/storage/v1/object/${PRIVATE_CAPTURE_BUCKET}/`)) {
    return resolvePrivateStorageUrl(reference, PRIVATE_CAPTURE_BUCKET);
  }
  if (reference.startsWith(`${PRIVATE_REEL_BUCKET}/`) || reference.includes(`/storage/v1/object/${PRIVATE_REEL_BUCKET}/`)) {
    return resolvePrivateStorageUrl(reference, PRIVATE_REEL_BUCKET);
  }
  return reference;
}

async function sbFetch(path, options = {}) {
  const url = `${SUPABASE_URL}${path}`;
  const { data: { session } } = await supabase.auth.getSession();
  const accessToken = session?.access_token || SUPABASE_PUBLISHABLE_KEY;
  const headers = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${accessToken}`,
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

function StarRatingIcon({ filled = false, size = 18 }) {
  return (
    <svg className="vt-gta-star" data-active={filled ? "true" : "false"} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,1.6 14.8,8.5 22.2,8.9 16.5,13.8 18.2,21.3 12,17.2 5.8,21.3 7.5,13.8 1.8,8.9 9.2,8.5"
        fill={filled ? "#F8FAFC" : "#30343B"}
        stroke="#08090D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GoldStarRow({ count = 0, max = 5, size = 16 }) {
  const total = Math.max(1, max);
  const active = Math.max(0, Math.min(total, Number(count) || 0));
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
      {Array.from({ length: total }).map((_, idx) => (
        <StarRatingIcon key={idx} filled={idx < active} size={size} />
      ))}
    </div>
  );
}

function VicetagramWordmark({ dark = true }) {
  return (
    <span
      style={{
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
      Vicetagram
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
      onClick={onClick}
      style={{
        width: "100%",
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

export default function VicetagramPage() {
  const [darkMode, setDarkMode] = useState(true);
  const [screen, setScreen] = useState("app");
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
  const [reelViewer, setReelViewer] = useState(null);
  const [reelMuted, setReelMuted] = useState(true);
  const [enlargedAvatar, setEnlargedAvatar] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);

  const [toastBanner, setToastBanner] = useState(null);
  const [soundTone, setSoundTone] = useState("gta_alert");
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
    status:"idle", type:"audio", peer:"", signalId:null, role:null, seconds:0,
    muted:false, speakerOn:true, cameraOff:false, facingMode:"user",
    mediaMode:"real", connection:"new", audioNeedsTap:false,
  });
  const localVideoRef=useRef(null);
  const remoteVideoRef=useRef(null);
  const remoteAudioRef=useRef(null);
  const localStreamRef=useRef(null);
  const peerConnRef=useRef(null);
  const audioCtxRef = useRef(null);
  const seenNotificationIdsRef = useRef(new Set());
  const notificationsPrimedRef = useRef(false);
  const seenCallSignalIdsRef = useRef(new Set());
  const appliedRemoteOfferRef = useRef(false);
  const appliedRemoteAnswerRef = useRef(false);
  const addedRemoteIceCountRef = useRef(0);
  const iceWriteQueueRef = useRef(Promise.resolve());
  const callSyncInFlightRef = useRef(false);
  const callNegotiationInFlightRef = useRef("");
  const callNegotiationErrorRef = useRef("");
  const acceptingCallRef = useRef("");
  const startingCallRef = useRef(false);

  const [allStories, setAllStories] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [storyTextDraft, setStoryTextDraft] = useState("");
  const [storyImageFile, setStoryImageFile] = useState(null);
  const [storyCloseFriendsOnly, setStoryCloseFriendsOnly] = useState(false);
  const [storyViewer, setStoryViewer] = useState(null);
  const [storyReply, setStoryReply] = useState("");

  const [notifications, setNotifications] = useState([]);
  const [closeFriends, setCloseFriends] = useState([]);

  const [inboxTab, setInboxTab] = useState("primary");
  const [activeChatHandle, setActiveChatHandle] = useState(null);
  const [chatThreads, setChatThreads] = useState({});
  const [unreadPeers, setUnreadPeers] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const messagesEndRef = useRef(null);
  const chatMediaInputRef = useRef(null);
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const voiceStartedAtRef = useRef(0);

  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bioText, setBioText] = useState("");
  const [musicTrack, setMusicTrack] = useState("");
  const [noteBubble, setNoteBubble] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarStorageRef, setAvatarStorageRef] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileGridTab, setProfileGridTab] = useState("posts");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("comunidad");
  const [generatedCode, setGeneratedCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [pendingUser, setPendingUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const [warningStars, setWarningStars] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [aiFilterEnabled, setAiFilterEnabled] = useState(true);

  const [posts, setPosts] = useState([]);
  const [likedPostIds, setLikedPostIds] = useState([]);
  const [savedPostIds, setSavedPostIds] = useState([]);
  const [repostedPostIds, setRepostedPostIds] = useState([]);
  const [postComments, setPostComments] = useState({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null);
  const [commentDraft, setCommentDraft] = useState("");

  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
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

  const activeHandle = currentUser?.player_id || playerId || "";
  const activeDisplayName = displayName || activeHandle;

  useEffect(() => {
    let mounted = true;
    const bootstrapAuth = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!mounted) return;
      if (error || !user) {
        window.location.replace("/login");
        return;
      }
      const metadata = user.user_metadata || {};
      const handle = metadata.player_id || user.email?.split("@")[0] || "";
      if (!handle) {
        setErrorMsg("Tu cuenta no tiene un nombre de usuario asociado. Contacta al soporte.");
        return;
      }
      const loggedUser = {
        id: user.id,
        player_id: handle,
        display_name: metadata.display_name || handle,
        email: user.email || "",
        account_type: metadata.account_type || "cuenta básica",
      };
      setPlayerId(handle);
      setCurrentUser(loggedUser);
      setScreen("app");
      await hydrateUserProfile(loggedUser);
    };
    bootstrapAuth();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.replace("/login");
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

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
    const handleFirstGesture = () => {
      unlockAudioContext();
      window.removeEventListener("pointerdown", handleFirstGesture);
    };
    window.addEventListener("pointerdown", handleFirstGesture, { once: true });
    return () => window.removeEventListener("pointerdown", handleFirstGesture);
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

    const isPostInteraction = actionType === "post" && actorHandle && actorHandle !== activeHandle;
    if (!isPostInteraction && category && notifPrefs[category] === false) return;

    const recipientPlayer = isPostInteraction ? actorHandle : activeHandle;
    const actorPlayer = isPostInteraction ? activeHandle : (actorHandle || activeHandle);
    const notificationPayload = {
      recipient_player: recipientPlayer,
      actor_player: actorPlayer,
      category: category || "messagesAndCalls",
      action_type: actionType,
      target_id: target ? String(target) : null,
      title,
      detail: detail || null,
      is_read: false,
    };

    sbFetch("/rest/v1/notifications", {
      method: "POST",
      body: JSON.stringify(notificationPayload),
    }).catch(() => {});

    // Likes and comments notify the post owner, not the player who performed the action.
    if (recipientPlayer !== activeHandle) return;

    const newNotif = {
      id: Date.now() + Math.random(),
      title,
      detail,
      actionType,
      target,
      category,
      actorHandle: actorPlayer,
      read: false,
      createdAt: Date.now(),
      time: formatMessageTime(new Date()),
    };

    setNotifications((prev) => {
      const updated = [newNotif, ...prev].slice(0, 60);
      writeLocalJson(`vicetagram_notifs_${activeHandle}`, updated);
      return updated;
    });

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

  async function syncNotifications(forHandle = activeHandle) {
    if (!forHandle) return;
    try {
      const rows = await sbFetch(
        `/rest/v1/notifications?recipient_player=eq.${encodeURIComponent(forHandle)}&order=created_at.desc&limit=60`
      );
      if (!Array.isArray(rows)) return;

      const remote = rows.map((row) => ({
        id: row.id,
        title: row.title,
        detail: row.detail || "",
        actionType: row.action_type || "info",
        target: row.target_id || "",
        category: row.category || "messagesAndCalls",
        actorHandle: row.actor_player || "",
        read: Boolean(row.is_read),
        createdAt: Date.parse(row.created_at) || Date.now(),
        time: formatMessageTime(new Date(row.created_at)),
      }));
      const local = readLocalJson(`vicetagram_notifs_${forHandle}`, []);
      const legacy = local.filter((item) =>
        !remote.some((row) =>
          row.actionType === item.actionType &&
          String(row.target || "") === String(item.target || "") &&
          row.title === item.title &&
          Math.abs(row.createdAt - (Number(item.createdAt) || 0)) < 60000
        )
      );
      // Prime the ID set on first load so old notifications never sound.
      if (!notificationsPrimedRef.current) {
        remote.forEach((row) => seenNotificationIdsRef.current.add(String(row.id)));
        notificationsPrimedRef.current = true;
      } else {
        const fresh = remote.filter((row) => {
          const id = String(row.id);
          if (seenNotificationIdsRef.current.has(id)) return false;
          seenNotificationIdsRef.current.add(id);
          const localEcho = legacy.some((item) =>
            item.actionType === row.actionType &&
            String(item.target || "") === String(row.target || "") &&
            item.title === row.title &&
            Math.abs(row.createdAt - (Number(item.createdAt) || 0)) < 60000
          );
          return !localEcho && row.actorHandle !== forHandle;
        });
        if (fresh.length && !muteNotifications) {
          const latest = fresh[0];
          playNotificationTone("gta_alert", soundVolume, false);
          setToastBanner(latest);
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" && document.hidden) {
            try { new Notification(latest.title, { body: latest.detail }); } catch {}
          }
        }
      }
      const merged = [...remote, ...legacy].slice(0, 60);
      setNotifications(merged);
      writeLocalJson(`vicetagram_notifs_${forHandle}`, merged);
    } catch {}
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
    if (!forHandle) return;
    try {
      const encoded = encodeURIComponent(forHandle);
      const rows = await sbFetch(
        `/rest/v1/direct_messages?or=(sender_id.eq.${encoded},recipient_id.eq.${encoded})&order=created_at.asc`
      );
      if (!Array.isArray(rows)) return;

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
        grouped[peer].push({
          id: row.id,
          fromMe,
          text: textBody,
          liked: Boolean(row.liked),
          delivered: Boolean(row.delivered_at),
          read: Boolean(row.read_at),
          mediaType: row.media_type || "text",
          mediaUrl: row.media_path ? await resolvePrivateStorageUrl(row.media_path, "dm-media") : "",
          mediaMimeType: row.media_mime_type || "",
          durationSeconds: Number(row.duration_seconds) || 0,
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

      const undeliveredIds = rows
        .filter((row) => row.recipient_id === forHandle && !row.delivered_at && row.id)
        .map((row) => row.id);
      if (undeliveredIds.length) {
        try {
          await sbFetch(
            `/rest/v1/direct_messages?id=in.(${undeliveredIds.map(encodeURIComponent).join(",")})&recipient_id=eq.${encodeURIComponent(forHandle)}`,
            { method: "PATCH", body: JSON.stringify({ delivered_at: new Date().toISOString() }) }
          );
        } catch {}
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
    } catch {}
  }

  async function syncStoriesAndComments(profileRows = directoryProfiles) {
    try {
      const storyRows = await sbFetch("/rest/v1/stories?select=*&order=created_at.desc");
      if (Array.isArray(storyRows) && storyRows.length > 0) {
        const normalized = await Promise.all(storyRows.map(async (s) => {
          const owner = profileRows.find((profile) => profile.player_id === s.player_id);
          return {
            ...s,
            text: s.story_text || s.text || "",
            display_name: s.display_name || s.username || owner?.display_name || s.player_id,
            avatar_url: await resolvePrivateStorageUrl(s.avatar_url || owner?.avatar_url || "", PRIVATE_CAPTURE_BUCKET),
            close_friends: Boolean(s.close_friends_only ?? s.close_friends),
            image_url: await resolveVicetagramMedia(s.image_url),
            video_url: await resolveVicetagramMedia(s.video_url),
            created_at: typeof s.created_at === "number" ? s.created_at : Date.parse(s.created_at) || Date.now(),
            expires_at:
              typeof s.expires_at === "number"
                ? s.expires_at
                : Date.parse(s.expires_at) || Date.now() + TWENTY_FOUR_HOURS_MS,
          };
        }));
        setAllStories(normalized);
        writeLocalJson("vicetagram_stories_global", normalized);
      }
    } catch {}

    try {
      const commentRows = await sbFetch("/rest/v1/post_comments?select=*&order=created_at.asc");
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
              author: c.author_id || "usuario",
              text: c.body,
            });
          }
        }
        setPostComments(groupedComments);
        writeLocalJson("vicetagram_comments_global", groupedComments);
      }
    } catch {}
  }

  async function appendIceCandidateToSignal(signalId, role, candidateObj) {
    if (!signalId || !candidateObj) return;
    iceWriteQueueRef.current = iceWriteQueueRef.current.then(async () => {
      const rows = await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}&select=id,caller_candidates,callee_candidates`);
      const current = Array.isArray(rows) ? rows[0] : null;
      if (!current) return;
      const field = role === "caller" ? "caller_candidates" : "callee_candidates";
      const existing = Array.isArray(current[field]) ? current[field] : [];
      if (existing.some((item) => item?.candidate === candidateObj.candidate)) return;
      await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: [...existing, candidateObj], updated_at: new Date().toISOString() }),
      });
    }).catch((error) => console.error("Vicetagram ICE candidate:", error));
    return iceWriteQueueRef.current;
  }

  async function pollActiveCallNegotiation(signalId, role) {
    const pc = peerConnRef.current;
    if (!pc || !signalId) return;
    const lockKey = `${signalId}:${role}`;
    if (callNegotiationInFlightRef.current === lockKey) return;
    callNegotiationInFlightRef.current = lockKey;
    try {
      const rows = await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}&select=*`);
      const sig = Array.isArray(rows) ? rows[0] : null;
      if (!sig || callState.signalId !== signalId) return;

      if (["ended", "declined", "missed", "cancelled", "failed"].includes(sig.status)) {
        stopLocalMediaTracks();
        setCallState((prev) => prev.signalId === signalId
          ? { status:"idle", type:"audio", peer:"", signalId:null, role:null, seconds:0, muted:false, speakerOn:true, cameraOff:false, facingMode:"user", mediaMode:"real", connection:"closed", audioNeedsTap:false, startedAt:null }
          : prev);
        setToastBanner({ title:"Llamada finalizada", detail:sig.status === "missed" ? "Llamada perdida." : sig.status === "declined" ? "La llamada fue rechazada." : "La otra persona finalizó la llamada." });
        return;
      }

      if (role === "caller" && sig.answer_sdp && !appliedRemoteAnswerRef.current) {
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.answer_sdp));
          appliedRemoteAnswerRef.current = true;
        }
      }

      if (role === "callee" && sig.offer_sdp && !appliedRemoteOfferRef.current) {
        if (!pc.remoteDescription && pc.signalingState === "stable") {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.offer_sdp));
        }
        if (pc.remoteDescription?.type === "offer") {
          if (pc.localDescription?.type !== "answer") {
            if (pc.signalingState !== "have-remote-offer") return;
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
          }
          const localAnswer = pc.localDescription?.toJSON?.() || { type:pc.localDescription?.type, sdp:pc.localDescription?.sdp };
          if (!localAnswer?.sdp) throw new Error("WebRTC no generó una respuesta SDP válida.");
          const savedAnswer = await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(signalId)}&callee_id=eq.${encodeURIComponent(activeHandle)}&status=eq.accepted`, {
            method:"PATCH",
            headers:{ Prefer:"return=representation" },
            body:JSON.stringify({ answer_sdp:localAnswer, updated_at:new Date().toISOString() }),
          });
          if (!Array.isArray(savedAnswer) || savedAnswer.length !== 1) {
            throw new Error("La respuesta de llamada no se pudo guardar en Supabase.");
          }
          appliedRemoteOfferRef.current = true;
        }
      }

      const remoteCandidates = role === "caller"
        ? (Array.isArray(sig.callee_candidates) ? sig.callee_candidates : [])
        : (Array.isArray(sig.caller_candidates) ? sig.caller_candidates : []);

      if (pc.remoteDescription && remoteCandidates.length > addedRemoteIceCountRef.current) {
        const sliceToAdd = remoteCandidates.slice(addedRemoteIceCountRef.current);
        for (const candidate of sliceToAdd) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (error) {
            console.warn("Vicetagram: candidato ICE remoto pendiente/rechazado", error);
          }
        }
        addedRemoteIceCountRef.current = remoteCandidates.length;
      }
      callNegotiationErrorRef.current = "";
    } catch (error) {
      console.error("Vicetagram: error negociando llamada", error);
      if (callNegotiationErrorRef.current !== `${signalId}:${error?.message}`) {
        callNegotiationErrorRef.current = `${signalId}:${error?.message}`;
        setToastBanner({ title:"No se pudo establecer la llamada", detail:error?.message || "Error durante la negociación WebRTC." });
      }
    } finally {
      if (callNegotiationInFlightRef.current === lockKey) callNegotiationInFlightRef.current = "";
    }
  }

  async function syncCallSignals(forHandle = activeHandle) {
    if (!forHandle || callSyncInFlightRef.current) return;
    callSyncInFlightRef.current = true;
    try {
      const current = callState;
      if (current.signalId && current.status === "ringing_in") {
        const rows = await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(current.signalId)}&select=id,status`);
        const remote = Array.isArray(rows) ? rows[0] : null;
        if (remote && ["declined", "missed", "cancelled", "ended", "failed"].includes(remote.status)) {
          stopLocalMediaTracks();
          setCallState((prev) => prev.signalId === current.signalId && prev.status === "ringing_in"
            ? { status:"idle", type:"audio", peer:"", signalId:null, role:null, seconds:0, muted:false, speakerOn:true, cameraOff:false, facingMode:"user", mediaMode:"real", connection:"closed", audioNeedsTap:false, startedAt:null }
            : prev);
          if (remote.status === "missed" || remote.status === "cancelled") {
            setToastBanner({ title:"Llamada no disponible", detail:remote.status === "missed" ? "La llamada expiró sin respuesta." : "La persona que llamaba canceló la llamada." });
          }
          return;
        }
        if (remote?.status === "accepted") {
          setCallState((prev) => prev.signalId === current.signalId && prev.status === "ringing_in"
            ? { ...prev, status:"connecting", role:"callee", connection:"checking" }
            : prev);
          await pollActiveCallNegotiation(current.signalId, "callee");
          return;
        }
        return;
      }

      if (current.signalId && ["ringing_out", "connecting", "connected"].includes(current.status)) {
        const role = current.role || (current.status === "ringing_out" ? "caller" : "callee");
        if (role === "caller" && current.status === "ringing_out" && current.startedAt && Date.now() - current.startedAt > 45000) {
          try {
            await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(current.signalId)}&status=eq.ringing`, {
              method:"PATCH", body:JSON.stringify({ status:"missed", updated_at:new Date().toISOString() })
            });
          } catch (error) { console.error("Vicetagram: no se pudo registrar llamada perdida", error); }
          return;
        }
        await pollActiveCallNegotiation(current.signalId, role);
        return;
      }

      if (current.status !== "idle") return;
      const encoded = encodeURIComponent(forHandle);
      const rows = await sbFetch(`/rest/v1/call_signals?callee_id=eq.${encoded}&status=eq.ringing&order=created_at.desc&limit=5`);
      if (!Array.isArray(rows) || rows.length === 0) return;
      const incoming = rows[0];
      if (!incoming?.id || seenCallSignalIdsRef.current.has(incoming.id)) return;
      if (blockedUsers.includes(incoming.caller_id)) return;

      seenCallSignalIdsRef.current.add(incoming.id);
      appliedRemoteOfferRef.current = false;
      appliedRemoteAnswerRef.current = false;
      addedRemoteIceCountRef.current = 0;
      callNegotiationErrorRef.current = "";

      const isVideo = incoming.call_type === "video";
      setCallState({
        status:"ringing_in", type:isVideo ? "video" : "audio", peer:incoming.caller_id,
        signalId:incoming.id, role:"callee", startedAt:Date.now(), seconds:0,
        muted:false, cameraOff:!isVideo, facingMode:"user", mediaMode:"real",
        speakerOn:true, connection:"new", audioNeedsTap:false,
      });
      pushNotification(
        isVideo ? `Videollamada entrante de @${incoming.caller_id}` : `Llamada entrante de @${incoming.caller_id}`,
        "Toca para responder o rechazar", "call", incoming.caller_id, "messagesAndCalls", incoming.caller_id
      );
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          const notice = new Notification(isVideo ? "Videollamada entrante" : "Llamada entrante", {
            body:`@ ${incoming.caller_id} te está llamando. Abre Vicetagram para responder.`.replace("@ ", "@"),
            tag:`vicetagram-call-${incoming.id}`,
            renotify:false,
          });
          notice.onclick = () => { window.focus(); notice.close(); };
        } catch (error) { console.warn("Vicetagram: notificación del navegador no disponible", error); }
      }
    } catch (error) {
      console.error("Vicetagram: error sincronizando llamadas", error);
    } finally {
      callSyncInFlightRef.current = false;
    }
  }

  async function refreshAllData() {
    const localMap = readLocalJson("vicetagram_profiles_map", {});
    let remoteProfiles = [];

    try {
      const profileFields = "player_id,display_name,bio,note_bubble,music_track,avatar_url,is_private,warning_stars,is_banned,account_type,created_at,followers_count,following_count,account_tier,stars,website";
      const rows = await sbFetch(`/rest/v1/profiles?select=${profileFields}&order=created_at.desc`);
      if (Array.isArray(rows)) {
        remoteProfiles = await Promise.all(rows.map(async (profile) => ({
          ...profile,
          avatar_url: await resolvePrivateStorageUrl(profile.avatar_url, PRIVATE_CAPTURE_BUCKET),
        })));
      }
    } catch {}

    const combinedByHandle = new Map();
    Object.values(localMap).forEach((p) => {
      if (p?.player_id) combinedByHandle.set(p.player_id, p);
    });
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
        });
      }
    });

    setDirectoryProfiles(Array.from(combinedByHandle.values()));

    try {
      const postRows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(postRows)) {
        setPosts(await Promise.all(postRows.map(async (post) => ({
          ...post,
          image_url: await resolveVicetagramMedia(post.image_url),
          video_url: await resolveVicetagramMedia(post.video_url),
        }))));
      }
    } catch {}

    try {
      const likeRows = await sbFetch(`/rest/v1/post_likes?player_id=eq.${encodeURIComponent(activeHandle)}&select=post_id`);
      if (Array.isArray(likeRows)) {
        const likedIds = likeRows.map((row) => String(row.post_id));
        setLikedPostIds(likedIds);
        writeLocalJson(`vicetagram_likes_${activeHandle}`, likedIds);
      }
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}

    await syncStoriesAndComments(remoteProfiles);
    await syncNotifications(activeHandle);
    await syncDirectMessages(activeHandle);
    await syncCallSignals(activeHandle);
  }

  async function hydrateUserProfile(userObj) {
    if (!userObj?.player_id) return false;
    const handle = userObj.player_id;
    const localMap = readLocalJson("vicetagram_profiles_map", {});
    const cached = localMap[handle] || {};

    let stars = cached.warning_stars ?? 0;
    let banned = cached.is_banned ?? stars >= 6;
    let nextDisplay = cached.display_name || userObj.display_name || handle;
    let nextBio = cached.bio ?? "";
    let nextNote = cached.note_bubble ?? "";
    let nextMusic = cached.music_track ?? "";
    let nextAvatarRef = cached.avatar_url ?? "";
    let nextAvatar = await resolvePrivateStorageUrl(nextAvatarRef, PRIVATE_CAPTURE_BUCKET);
    let nextType = cached.account_type || userObj.account_type || "cuenta básica";
    let nextPrivate = Boolean(cached.is_private ?? false);

    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(handle)}&select=player_id,display_name,bio,note_bubble,music_track,avatar_url,is_private,warning_stars,is_banned,account_type,created_at,followers_count,following_count,account_tier,stars,website`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        stars = Number(prof.warning_stars ?? stars);
        banned = Boolean(prof.is_banned) || stars >= 6;
        nextDisplay = prof.display_name || nextDisplay;
        nextBio = prof.bio ?? nextBio;
        nextNote = prof.note_bubble ?? nextNote;
        nextMusic = prof.music_track ?? nextMusic;
        nextAvatarRef = prof.avatar_url ?? nextAvatarRef;
        nextAvatar = await resolvePrivateStorageUrl(nextAvatarRef, PRIVATE_CAPTURE_BUCKET);
        nextType = prof.account_type || nextType;
        if (typeof prof.is_private === "boolean") nextPrivate = prof.is_private;
      }
    } catch {}

    setWarningStars(stars);
    setIsBanned(banned);
    setDisplayName(nextDisplay);
    setBioText(nextBio);
    setNoteBubble(nextNote);
    setMusicTrack(nextMusic);
    setAvatarUrl(nextAvatar);
    setAvatarStorageRef(nextAvatarRef);
    setAccountType(nextType);
    setPrivateAccount(nextPrivate);
    setChatThreads(readLocalJson(`vicetagram_chats_${handle}`, {}));
    setUnreadPeers(readLocalJson(`vicetagram_unread_peers_${handle}`, []));
    setAllStories(readLocalJson("vicetagram_stories_global", []));
    setHighlights(readLocalJson(`vicetagram_highlights_${handle}`, []));
    setNotifications(readLocalJson(`vicetagram_notifs_${handle}`, []));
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
      if (soundCfg.tone) setSoundTone(soundCfg.tone === "pop_ig" ? "gta_alert" : soundCfg.tone);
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
    writeLocalJson(`vicetagram_sound_cfg_${activeHandle}`, {
      tone: soundTone,
      volume: soundVolume,
      muted: muteNotifications,
      prefs: notifPrefs,
    });
  }, [activeHandle, soundTone, soundVolume, muteNotifications, notifPrefs]);

  useEffect(() => {
    if (screen !== "app" || !activeHandle) return;
    refreshAllData();

    const refreshMessages = () => syncDirectMessages(activeHandle);
    const refreshSocial = () => refreshAllData();
    const refreshNotifications = () => syncNotifications(activeHandle);
    const channel = supabase
      .channel(`vicetagram-live-${activeHandle}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: `sender_id=eq.${activeHandle}` }, refreshMessages)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${activeHandle}` }, refreshMessages)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `recipient_player=eq.${activeHandle}` }, refreshNotifications)
      .on("postgres_changes", { event: "*", schema: "public", table: "call_signals", filter: `caller_id=eq.${activeHandle}` }, () => syncCallSignals(activeHandle))
      .on("postgres_changes", { event: "*", schema: "public", table: "call_signals", filter: `callee_id=eq.${activeHandle}` }, () => syncCallSignals(activeHandle))
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, refreshSocial)
      .on("postgres_changes", { event: "*", schema: "public", table: "post_likes" }, refreshSocial)
      .on("postgres_changes", { event: "*", schema: "public", table: "stories" }, refreshSocial)
      .on("postgres_changes", { event: "*", schema: "public", table: "post_comments" }, refreshSocial)
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" }, refreshSocial)
      .subscribe();

    // Realtime is primary; slower polling remains as a recovery path for missed events.
    const fallbackTimer = setInterval(() => {
      syncDirectMessages(activeHandle);
      syncStoriesAndComments();
      syncNotifications(activeHandle);
    }, 15000);
    const callTimer = setInterval(() => syncCallSignals(activeHandle), 2500);

    return () => {
      clearInterval(fallbackTimer);
      clearInterval(callTimer);
      supabase.removeChannel(channel);
    };
  }, [screen, activeHandle, callState.status, callState.signalId, blockedUsers]);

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
    if (remoteAudioRef.current) { remoteAudioRef.current.pause(); remoteAudioRef.current.srcObject = null; }
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    appliedRemoteOfferRef.current = false;
    appliedRemoteAnswerRef.current = false;
    addedRemoteIceCountRef.current = 0;
  }

  async function getCallIceServers() {
    const fallback = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
    try {
      const response = await fetch("/api/calls/turn-credentials", { method: "POST", cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.iceServers) && data.iceServers.length) return [...fallback, ...data.iceServers];
      }
    } catch {}
    return fallback;
  }

  async function startCallWithPeer(targetHandle, type = "audio") {
    if (!targetHandle || targetHandle === activeHandle || isBanned) return;
    if (callState.status !== "idle" || startingCallRef.current) {
      setToastBanner({ title:"Llamada en curso", detail:"Finaliza la llamada actual antes de iniciar otra." });
      return;
    }
    startingCallRef.current = true;
    stopLocalMediaTracks();
    unlockAudioContext();

    let mediaMode = "simulated";
    let videoOff = type !== "video";
    let pc = null;

    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: type === "video" ? { facingMode: callState.facingMode || "user" } : false,
        });
        localStreamRef.current = stream;
        mediaMode = "real";
        videoOff = type !== "video";
        if (localVideoRef.current && type === "video") {
          localVideoRef.current.srcObject = stream;
        }
        if (typeof RTCPeerConnection === "undefined") throw new Error("Este navegador no admite llamadas WebRTC.");
        if (typeof RTCPeerConnection !== "undefined") {
          pc = new RTCPeerConnection({
            iceServers: await getCallIceServers(),
          });
          stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
          pc.ontrack = async (ev) => {
            const remote = ev.streams?.[0] || new MediaStream([ev.track]);
            if (remoteAudioRef.current && (ev.track.kind === "audio" || remote.getAudioTracks().length)) {
              remoteAudioRef.current.srcObject = remote;
              try { await remoteAudioRef.current.play(); setCallState((p) => p.signalId === createdSignalId ? { ...p, audioNeedsTap:false } : p); }
              catch { setCallState((p) => p.signalId === createdSignalId ? { ...p, audioNeedsTap:true } : p); }
            }
            if (remoteVideoRef.current && (ev.track.kind === "video" || remote.getVideoTracks().length)) remoteVideoRef.current.srcObject = remote;
          };
          pc.onconnectionstatechange = () => {
            const state = pc.connectionState;
            setCallState((p) => p.signalId === createdSignalId ? { ...p, connection:state, ...(state === "connected" ? { status:"connected" } : {}) } : p);
          };
          peerConnRef.current = pc;
        }
        if (!pc) throw new Error("No se pudo crear la conexión WebRTC.");
      } catch (error) {
        setToastBanner({ title: "No se pudo activar el micrófono", detail: error?.name === "NotAllowedError" ? "Permite el acceso al micrófono para llamar." : "Comprueba que el micrófono esté conectado y disponible." });
        startingCallRef.current = false;
        return;
      }
    } else {
      setToastBanner({ title: "Llamadas no disponibles", detail: "Este navegador no permite acceder al micrófono." });
      startingCallRef.current = false;
      return;
    }

    let createdSignalId = null;
    try {
      const created = await sbFetch("/rest/v1/call_signals", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          caller_id: activeHandle,
          callee_id: targetHandle,
          call_type: type,
          status: "ringing",
          caller_candidates: [],
          callee_candidates: [],
        }),
      });
      const row = Array.isArray(created) ? created[0] : created;
      createdSignalId = row?.id || null;
      if (!createdSignalId) throw new Error("Supabase no devolvió el identificador de la llamada.");
      if (createdSignalId) {
        seenCallSignalIdsRef.current.add(createdSignalId);
        if (pc) {
          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              appendIceCandidateToSignal(createdSignalId, "caller", ev.candidate.toJSON());
            }
          };
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(createdSignalId)}`, {
            method: "PATCH",
            body: JSON.stringify({ offer_sdp: offer, updated_at: new Date().toISOString() }),
          });
        }
      }
    } catch (error) {
      stopLocalMediaTracks();
      if (createdSignalId) {
        try {
          await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(createdSignalId)}&status=eq.ringing`, {
            method:"PATCH",
            body:JSON.stringify({ status:"failed", updated_at:new Date().toISOString() }),
          });
        } catch (signalError) { console.error("Vicetagram: no se pudo cerrar la señal fallida", signalError); }
      }
      setToastBanner({ title: "No se pudo iniciar la llamada", detail: error?.message || "No se pudo crear la señal de llamada." });
      startingCallRef.current = false;
      return;
    }

    setCallState({
      status: "ringing_out",
      type,
      peer: targetHandle,
      signalId: createdSignalId,
      role: "caller",
      startedAt: Date.now(),
      seconds: 0,
      muted: false,
      cameraOff: videoOff,
      facingMode: "user",
      mediaMode,
      speakerOn: true,
      connection: "checking",
      audioNeedsTap: false,
    });
    startingCallRef.current = false;

  }

  async function acceptIncomingCall() {
    const snapshot = callState;
    const peer = snapshot.peer;
    const type = snapshot.type;
    const sigId = snapshot.signalId;
    if (!sigId || snapshot.status !== "ringing_in" || acceptingCallRef.current === sigId) return;
    acceptingCallRef.current = sigId;
    let acceptedByThisDevice = false;
    unlockAudioContext();

    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
        throw new Error("Este navegador no permite llamadas WebRTC o acceso al micrófono.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation:true, noiseSuppression:true, autoGainControl:true },
        video: type === "video" ? { facingMode:{ ideal:"user" } } : false,
      });
      localStreamRef.current = stream;
      const pc = new RTCPeerConnection({ iceServers: await getCallIceServers() });
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = async (event) => {
        const remote = event.streams?.[0] || new MediaStream([event.track]);
        if (remoteAudioRef.current && (event.track.kind === "audio" || remote.getAudioTracks().length)) {
          remoteAudioRef.current.srcObject = remote;
          try {
            await remoteAudioRef.current.play();
            setCallState((prev) => prev.signalId === sigId ? { ...prev, audioNeedsTap:false } : prev);
          } catch {
            setCallState((prev) => prev.signalId === sigId ? { ...prev, audioNeedsTap:true } : prev);
          }
        }
        if (remoteVideoRef.current && (event.track.kind === "video" || remote.getVideoTracks().length)) remoteVideoRef.current.srcObject = remote;
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setCallState((prev) => prev.signalId === sigId
          ? { ...prev, connection:state, ...(state === "connected" ? { status:"connected" } : {}) }
          : prev);
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === "failed") {
          setCallState((prev) => prev.signalId === sigId ? { ...prev, connection:"failed" } : prev);
        }
      };
      pc.onicecandidate = (event) => {
        if (event.candidate) appendIceCandidateToSignal(sigId, "callee", event.candidate.toJSON());
      };
      peerConnRef.current = pc;
      if (localVideoRef.current && type === "video") localVideoRef.current.srcObject = stream;

      const accepted = await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(sigId)}&callee_id=eq.${encodeURIComponent(activeHandle)}&status=eq.ringing`, {
        method:"PATCH",
        headers:{ Prefer:"return=representation" },
        body:JSON.stringify({ status:"accepted", updated_at:new Date().toISOString() }),
      });
      if (!Array.isArray(accepted) || accepted.length !== 1) {
        throw new Error("La llamada ya fue cancelada, rechazada o contestada desde otro dispositivo.");
      }
      acceptedByThisDevice = true;
      setCallState((prev) => prev.signalId === sigId
        ? { ...prev, status:"connecting", mediaMode:"real", role:"callee", connection:"checking", seconds:0 }
        : prev);

      await pollActiveCallNegotiation(sigId, "callee");
      if (peer) {
        setActiveChatHandle(peer);
        setNavTab("messages");
      }
    } catch (error) {
      console.error("Vicetagram: no se pudo aceptar la llamada", error);
      stopLocalMediaTracks();
      if (acceptedByThisDevice) {
        try {
          await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(sigId)}&callee_id=eq.${encodeURIComponent(activeHandle)}&status=eq.accepted`, {
            method:"PATCH",
            body:JSON.stringify({ status:"failed", updated_at:new Date().toISOString() }),
          });
        } catch {}
      }
      setCallState((prev) => prev.signalId === sigId
        ? acceptedByThisDevice
          ? { status:"idle", type:"audio", peer:"", signalId:null, role:null, seconds:0, muted:false, speakerOn:true, cameraOff:false, facingMode:"user", mediaMode:"real", connection:"failed", audioNeedsTap:false, startedAt:null }
          : { ...prev, status:"ringing_in", connection:"new", mediaMode:"real" }
        : prev);
      setToastBanner({ title:"No se pudo contestar la llamada", detail:error?.message || "Comprueba los permisos y vuelve a intentarlo." });
    } finally {
      if (acceptingCallRef.current === sigId) acceptingCallRef.current = "";
    }
  }

  async function endOrDeclineCall(reasonText = "") {
    const prev = callState;
    stopLocalMediaTracks();

    if (prev.signalId) {
      try {
        await sbFetch(`/rest/v1/call_signals?id=eq.${encodeURIComponent(prev.signalId)}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: prev.status === "connected" || prev.status === "connecting" ? "ended" : prev.status === "ringing_out" ? "cancelled" : "declined",
            duration_seconds: prev.seconds,
            updated_at: new Date().toISOString(),
          }),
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
      type: "audio",
      peer: "",
      signalId: null,
      seconds: 0,
      muted: false,
      cameraOff: false,
      facingMode: "user",
      mediaMode: "simulated",
    });
  }

  async function toggleCallSpeaker() {
    const speakerOn = !callState.speakerOn;
    try {
      if (typeof navigator !== "undefined" && navigator.audioSession && "type" in navigator.audioSession) {
        navigator.audioSession.type = speakerOn ? "play-and-record" : "playback";
      }
      if (remoteAudioRef.current) {
        if (typeof remoteAudioRef.current.setSinkId === "function") {
          await remoteAudioRef.current.setSinkId("default");
        }
        await remoteAudioRef.current.play().catch(() => {});
      }
      if (!navigator.audioSession && typeof remoteAudioRef.current?.setSinkId !== "function") {
        setToastBanner({ title: "Salida administrada por el teléfono", detail: "Este navegador no permite cambiar físicamente entre auricular y altavoz. El audio continúa por la salida predeterminada del dispositivo." });
      }
      setCallState((prev) => ({ ...prev, speakerOn }));
    } catch {
      setToastBanner({ title: "Salida de audio", detail: "El navegador administra el altavoz automáticamente. Utiliza los controles físicos del teléfono." });
    }
  }

  async function activateRemoteCallAudio() {
    try {
      await remoteAudioRef.current?.play();
      setCallState((prev) => ({ ...prev, audioNeedsTap: false }));
    } catch {
      setToastBanner({ title: "Audio bloqueado", detail: "Toca de nuevo para permitir la reproducción de audio." });
    }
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
    const track = localStreamRef.current?.getVideoTracks()?.[0];
    if (track) {
      track.enabled = callState.cameraOff;
      setCallState((prev) => ({ ...prev, cameraOff: !prev.cameraOff }));
      return;
    }
    setToastBanner({ title: "Videollamada", detail: "Para activar video, inicia una videollamada. No se puede añadir cámara a una llamada de voz sin renegociar la conexión." });
  }

  async function switchCallCameraFacing() {
    const nextFacing = callState.facingMode === "user" ? "environment" : "user";
    try {
      const cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: nextFacing } } });
      const nextTrack = cameraStream.getVideoTracks()[0];
      const sender = peerConnRef.current?.getSenders().find((item) => item.track?.kind === "video");
      if (!sender) {
        nextTrack.stop();
        setToastBanner({ title: "Cámara no disponible", detail: "Esta llamada no tiene un canal de video. Inicia una videollamada para cambiar la cámara." });
        return;
      }
      await sender.replaceTrack(nextTrack);
      const oldTrack = localStreamRef.current?.getVideoTracks()?.[0];
      if (oldTrack) { localStreamRef.current.removeTrack(oldTrack); oldTrack.stop(); }
      localStreamRef.current?.addTrack(nextTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setCallState((prev) => ({ ...prev, facingMode: nextFacing, cameraOff: false }));
    } catch {
      setToastBanner({ title: "No se pudo cambiar la cámara", detail: "El dispositivo no tiene disponible esa cámara." });
    }
  }

  const nowTs = Date.now();
  const activeStoriesList = allStories.filter((s) => s.expires_at > nowTs);
  const myActiveStories = activeStoriesList.filter((s) => s.player_id === activeHandle);
  const myMemoryStories = allStories.filter((s) => s.player_id === activeHandle);

  async function handlePublishStory(e) {
    e.preventDefault();
    if (isBanned) return;
    setErrorMsg("");

    if (!storyTextDraft.trim() && !storyImageFile) {
      setErrorMsg("Agrega una foto o escribe un texto para tu historia de 24 horas.");
      return;
    }

    setLoading(true);
    let uploadedStoryRef = "";
    let storyBucket = PRIVATE_CAPTURE_BUCKET;
    let storyObjectPath = "";
    const isVideoStory = Boolean(storyImageFile?.type?.startsWith("video/"));
    try {
      if (storyImageFile) {
        const allowed = isVideoStory
          ? ["video/mp4", "video/webm"]
          : ["image/jpeg", "image/png", "image/webp"];
        const maxBytes = isVideoStory ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
        if (!allowed.includes(storyImageFile.type) || storyImageFile.size > maxBytes) {
          throw new Error(isVideoStory ? "Usa un video MP4/WEBM de hasta 100 MB." : "Usa una imagen JPG/PNG/WEBP de hasta 20 MB.");
        }
        storyBucket = isVideoStory ? PRIVATE_REEL_BUCKET : PRIVATE_CAPTURE_BUCKET;
        storyObjectPath = `${activeHandle}/stories/${Date.now()}-${storyImageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: uploadError } = await supabase.storage
          .from(storyBucket)
          .upload(storyObjectPath, storyImageFile, { contentType: storyImageFile.type, upsert: false });
        if (uploadError) throw uploadError;
        uploadedStoryRef = `${storyBucket}/${storyObjectPath}`;
      }
      const uploadedStoryUrl = uploadedStoryRef
        ? await resolvePrivateStorageUrl(uploadedStoryRef, storyBucket)
        : "";
      if (uploadedStoryRef && !uploadedStoryUrl) throw new Error("No se pudo generar el enlace privado de la historia.");

      const createdAt = Date.now();
      // Leave a small margin for the database's <= 24 hour RLS check.
      const expiresAt = Date.now() + TWENTY_FOUR_HOURS_MS - 5000;
      const newStory = {
        id: createdAt,
        player_id: activeHandle,
        display_name: activeDisplayName,
        avatar_url: avatarUrl,
        text: storyTextDraft.trim(),
        image_url: storyBucket === PRIVATE_CAPTURE_BUCKET ? uploadedStoryUrl : "",
        video_url: storyBucket === PRIVATE_REEL_BUCKET ? uploadedStoryUrl : "",
        media_type: storyImageFile ? (isVideoStory ? "video" : "image") : "text",
        close_friends: storyCloseFriendsOnly,
        close_friends_only: storyCloseFriendsOnly,
        created_at: createdAt,
        expires_at: expiresAt,
        viewers: [],
      };

      try {
        await sbFetch("/rest/v1/stories", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            player_id: activeHandle,
            story_text: storyTextDraft.trim(),
            image_url: storyBucket === PRIVATE_CAPTURE_BUCKET ? uploadedStoryRef || null : null,
            video_url: storyBucket === PRIVATE_REEL_BUCKET ? uploadedStoryRef || null : null,
            close_friends_only: storyCloseFriendsOnly,
            media_type: newStory.media_type,
            expires_at: new Date(expiresAt).toISOString(),
          }),
        });
      } catch (insertError) {
        if (storyObjectPath) {
          try { await supabase.storage.from(storyBucket).remove([storyObjectPath]); } catch {}
        }
        throw insertError;
      }

      const nextStories = [newStory, ...allStories];
      setAllStories(nextStories);
      writeLocalJson("vicetagram_stories_global", nextStories);

      setStoryTextDraft("");
      setStoryImageFile(null);
      setStoryCloseFriendsOnly(false);
      setStoryComposerOpen(false);
      setInfoMsg("Historia publicada por 24 horas. Luego quedará en tus Recuerdos.");
    } catch (err) {
      if (storyObjectPath) {
        try { await supabase.storage.from(storyBucket).remove([storyObjectPath]); } catch {}
      }
      setErrorMsg(`No se pudo subir la historia: ${err?.message || "Error"}`);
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

  function toggleCloseFriend(targetHandle) {
    const isCf = closeFriends.includes(targetHandle);
    const nextCf = isCf
      ? closeFriends.filter((h) => h !== targetHandle)
      : [...closeFriends, targetHandle];
    setCloseFriends(nextCf);
    writeLocalJson(`vicetagram_closefriends_${activeHandle}`, nextCf);
    setInfoMsg(
      isCf
        ? `@${targetHandle} quitado de Mejores Amigos.`
        : `@${targetHandle} agregado a Mejores Amigos.`
    );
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

  async function markPeerAsRead(peerHandle) {
    setUnreadPeers((prev) => {
      const next = prev.filter((h) => h !== peerHandle);
      writeLocalJson(`vicetagram_unread_peers_${activeHandle}`, next);
      return next;
    });
    if (!peerHandle || !activeHandle) return;
    try {
      await sbFetch(
        `/rest/v1/direct_messages?sender_id=eq.${encodeURIComponent(peerHandle)}&recipient_id=eq.${encodeURIComponent(activeHandle)}&read_at=is.null`,
        { method: "PATCH", body: JSON.stringify({ read_at: new Date().toISOString() }) }
      );
      setChatThreads((prev) => {
        const next = {
          ...prev,
          [peerHandle]: (prev[peerHandle] || []).map((message) => ({ ...message, read: true })),
        };
        writeLocalJson(`vicetagram_chats_${activeHandle}`, next);
        return next;
      });
    } catch {}
  }

  async function toggleMessageLike(targetHandle, msgId) {
    const list = chatThreads[targetHandle] || [];
    const targetMsg = list.find((m) => m.id === msgId);
    const nextLiked = targetMsg ? !targetMsg.liked : true;

    const nextList = list.map((m) => (m.id === msgId ? { ...m, liked: nextLiked } : m));
    const nextThreads = { ...chatThreads, [targetHandle]: nextList };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);

    if (msgId) {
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
    const alreadyFollowing = friendRequests.some(
      (r) => r.from_player === activeHandle && r.to_player === targetHandle
    );

    if (alreadyFollowing) {
      setInfoMsg(`Ya sigues a @${targetHandle}.`);
      return;
    }

    const newRel = {
      id: Date.now(),
      from_player: activeHandle,
      to_player: targetHandle,
      status: "accepted",
    };

    setFriendRequests((prev) => [newRel, ...prev]);
    setInfoMsg(`Ahora sigues a @${targetHandle}.`);

    try {
      await sbFetch("/rest/v1/friend_requests", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          from_player: activeHandle,
          to_player: targetHandle,
          status: "accepted",
        }),
      });
      await refreshAllData();
    } catch {}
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
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) throw error;
      setInfoMsg("Si el correo está registrado, recibirás un enlace seguro para restablecer la contraseña.");
    } catch (err) {
      setErrorMsg(err?.message || "No se pudo enviar el correo de recuperación.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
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
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      setInfoMsg("Contraseña actualizada correctamente.");
      setScreen("app");
    } catch (err) {
      setErrorMsg(err?.message || "No se pudo actualizar la contraseña.");
    } finally {
      setLoading(false);
    }
  }

  async function setStarsForHandle(targetHandle, newStarCount) {
    const clamped = Math.max(0, Math.min(6, newStarCount));
    const bannedFlag = clamped >= 6;

    mergeProfileCache(targetHandle, {
      warning_stars: clamped,
      is_banned: bannedFlag,
    });

    if (targetHandle === activeHandle) {
      setWarningStars(clamped);
      setIsBanned(bannedFlag);
      if (bannedFlag) {
        setErrorMsg("6 estrellas alcanzadas: cuenta baneada.");
        setScreen("banned");
      }
    }

    setDirectoryProfiles((prev) =>
      prev.map((p) =>
        p.player_id === targetHandle
          ? { ...p, warning_stars: clamped, is_banned: bannedFlag }
          : p
      )
    );

    if (inspectedUser?.player_id === targetHandle) {
      setInspectedUser((prev) =>
        prev ? { ...prev, warning_stars: clamped, is_banned: bannedFlag } : prev
      );
    }

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(targetHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({
          warning_stars: clamped,
          is_banned: bannedFlag,
        }),
      });
    } catch {}

    return { clamped, bannedFlag };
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
        "Comandos: /estrella +1 | /estrella -1 | /ban [usuario] | /unban [usuario] | /agregar [usuario] | /ver [usuario] | /privacidad privada|publica | /nota [texto] | /bio [texto] | /ia on|off | /tema oscuro|claro | /dm [usuario] [msg] | /llamada [usuario] | /video [usuario] | /limpiar";
    } else if (cmd === "/privacidad") {
      const makePrivate = arg1.toLowerCase() === "privada";
      await handleTogglePrivacy(makePrivate);
      logReply = `Cuenta configurada como ${makePrivate ? "PRIVADA" : "PÚBLICA"}.`;
    } else if (cmd === "/estrella") {
      const delta = arg1 === "-1" ? -1 : 1;
      const { clamped } = await setStarsForHandle(activeHandle, warningStars + delta);
      logReply = `Estrellas de @${activeHandle}: ${clamped}/5 (6 ★ = baneo).`;
    } else if (cmd === "/ban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 6);
      logReply = `Usuario @${target} baneado (6 estrellas).`;
    } else if (cmd === "/unban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 0);
      logReply = `Usuario @${target} desbaneado (0 estrellas).`;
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
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { player_id: cleanId, display_name: cleanDisplay },
        },
      });
      if (error) throw error;
      if (data.session && data.user) {
        const loggedUser = { id: data.user.id, player_id: cleanId, display_name: cleanDisplay, email: cleanEmail, account_type: "comunidad" };
        setCurrentUser(loggedUser);
        setScreen("app");
        window.location.assign("/");
      } else {
        throw new Error("Supabase todavía exige confirmación de correo. Desactiva Confirm email en Authentication → Providers → Email para permitir el acceso inmediato.");
      }
    } catch (err) {
      setErrorMsg(`No se pudo crear la cuenta: ${err?.message || "Error de autenticación"}`);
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
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) throw error;
      const metadata = data.user?.user_metadata || {};
      const resolvedId = metadata.player_id || cleanEmail.split("@")[0];
      const loggedUser = {
        id: data.user.id,
        player_id: resolvedId,
        display_name: metadata.display_name || resolvedId,
        email: cleanEmail,
        account_type: metadata.account_type || "cuenta básica",
      };
      setPlayerId(resolvedId);
      setCurrentUser(loggedUser);
      await hydrateUserProfile(loggedUser);
      window.location.assign("/");
    } catch (err) {
      setErrorMsg(`Error al iniciar sesión: ${err?.message || "Credenciales inválidas"}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2fa(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (codeInput.trim() !== generatedCode) {
      setErrorMsg("El código 2FA no coincide.");
      return;
    }

    setLoading(true);
    try {
      if (pendingUser) {
        const cleanProfile = {
          player_id: pendingUser.player_id,
          display_name: pendingUser.display_name || pendingUser.player_id,
          email: pendingUser.email,
          account_type: pendingUser.account_type,
          bio: "",
          note_bubble: "",
          music_track: "",
          avatar_url: "",
          warning_stars: 0,
          is_banned: false,
          is_private: false,
          created_at: new Date().toISOString(),
        };

        mergeProfileCache(pendingUser.player_id, cleanProfile);

        try {
          await sbFetch("/rest/v1/profiles", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              player_id: cleanProfile.player_id,
              display_name: cleanProfile.display_name,
              email: cleanProfile.email,
              account_type: cleanProfile.account_type,
              warning_stars: 0,
              is_banned: false,
              is_private: false,
            }),
          });
        } catch {}

        setPlayerId(cleanProfile.player_id);
        setDisplayName(cleanProfile.display_name);
        setBioText("");
        setNoteBubble("");
        setMusicTrack("");
        setAvatarUrl("");
        setPrivateAccount(false);
        setWarningStars(0);
        setIsBanned(false);
        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setScreen("app");
        setNavTab("feed");
        await refreshAllData();
        setInfoMsg(`Perfil creado para @${cleanProfile.player_id}.`);
      }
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
      avatar_url: avatarStorageRef || avatarUrl,
      account_type: accountType || "comunidad",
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
    setLoading(true);
    setErrorMsg("");
    try {
      const safeName = `${activeHandle}/avatars/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from(PRIVATE_CAPTURE_BUCKET)
        .upload(safeName, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const storageRef = `${PRIVATE_CAPTURE_BUCKET}/${safeName}`;
      const signedUrl = await resolvePrivateStorageUrl(storageRef, PRIVATE_CAPTURE_BUCKET);
      if (!signedUrl) throw new Error("No se pudo generar el enlace privado de la imagen.");
      setAvatarUrl(signedUrl);
      setAvatarStorageRef(storageRef);
      mergeProfileCache(activeHandle, { avatar_url: storageRef });
      try {
        await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
          method: "PATCH",
          body: JSON.stringify({ avatar_url: storageRef }),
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
    const file = e.target.files?.[0] || null;

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isVideo = file.type === "video/mp4" || file.type === "video/webm";
    const maxBytes = isVideo ? 100 * 1024 * 1024 : 20 * 1024 * 1024;
    if (file.size > maxBytes) {
      setSelectedFile(null);
      setErrorMsg(isVideo ? "El video supera el límite de 100 MB." : "La imagen supera el límite de 20 MB.");
      return;
    }
    if (!isVideo && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setSelectedFile(null);
      setErrorMsg("Formato de imagen no compatible. Usa PNG, JPG o WEBP.");
      return;
    }
    if (!isVideo && aiFilterEnabled && !isInGameScreenshot(file)) {
      setSelectedFile(null);
      setErrorMsg("Filtro anti-IA: solo se admiten capturas del juego (PNG, JPG o WEBP).");
      return;
    }

    setSelectedFile(file);
    setAiFilterApplied(false);
    setInfoMsg(isVideo ? `Video listo para publicar como Reel: ${file.name}` : `Captura validada: ${file.name}`);
  }

  async function handlePublishCapture(e) {
    e.preventDefault();
    if (isBanned) return;
    setErrorMsg("");
    setInfoMsg("");

    if (!selectedFile) {
      setErrorMsg("Selecciona una captura de pantalla del juego.");
      return;
    }

    setLoading(true);
    try {
      const isVideo = selectedFile.type === "video/mp4" || selectedFile.type === "video/webm";
      const fileToUpload = !isVideo && aiFilterEnabled && aiFilterApplied
        ? await applyVisualAiFilterToFile(selectedFile)
        : selectedFile;
      const bucket = isVideo ? PRIVATE_REEL_BUCKET : PRIVATE_CAPTURE_BUCKET;
      const folder = isVideo ? "reels" : "posts";
      const safeName = `${activeHandle}/${folder}/${Date.now()}-${fileToUpload.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(safeName, fileToUpload, { contentType: fileToUpload.type, upsert: false });
      if (uploadError) throw uploadError;

      const storageRef = `${bucket}/${safeName}`;
      const signedUrl = await resolvePrivateStorageUrl(storageRef, bucket);
      if (!signedUrl) throw new Error("No se pudo generar el enlace privado del contenido.");

      const postPayload = {
        player_id: activeHandle,
        caption: caption.trim() || "",
        media_type: isVideo ? "video" : "image",
        image_url: isVideo ? null : storageRef,
        video_url: isVideo ? storageRef : null,
        ai_filter_applied: Boolean(!isVideo && aiFilterEnabled && aiFilterApplied),
      };

      try {
        await sbFetch("/rest/v1/posts", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(postPayload),
        });
        await refreshAllData();
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            ...postPayload,
            image_url: isVideo ? null : signedUrl,
            video_url: isVideo ? signedUrl : null,
          },
          ...prev,
        ]);
      }

      setCaption("");
      setSelectedFile(null);
      setAiFilterApplied(false);
      setInfoMsg("Publicación compartida en tu perfil y en el inicio.");
      setNavTab("feed");
    } catch (err) {
      setErrorMsg(`Error al subir captura: ${err?.message || "TypeError: Failed to fetch"}`);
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
      await sbFetch(`/rest/v1/posts?id=eq.${encodeURIComponent(pid)}`, {
        method: "DELETE",
      });
    } catch {}
  }

  async function sendRemoteMediaMessage(targetHandle, file, durationSeconds = 0) {
    if (isBanned || sendingMsg || !targetHandle || !file) return;
    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg("El archivo supera el límite de 20 MB para mensajes.");
      return;
    }
    const mimeType = file.type || "application/octet-stream";
    const allowedMediaTypes = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"];
    if (!allowedMediaTypes.includes(mimeType)) {
      setErrorMsg("Formato no compatible. Usa JPG, PNG, WEBP, MP4, WEBM o audio WEBM/OGG/MP4/MP3/WAV.");
      return;
    }
    const mediaType = mimeType.startsWith("image/")
      ? "image"
      : mimeType.startsWith("video/")
        ? "video"
        : mimeType.startsWith("audio/")
          ? "audio"
          : "file";
    const extension = (file.name?.split(".").pop() || (mediaType === "audio" ? "webm" : "bin"))
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "bin";
    const objectPath = `${activeHandle}/${targetHandle}/messages/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

    setSendingMsg(true);
    setErrorMsg("");
    try {
      const { error: uploadError } = await supabase.storage
        .from("dm-media")
        .upload(objectPath, file, { contentType: mimeType, upsert: false });
      if (uploadError) throw uploadError;

      const mediaPath = `dm-media/${objectPath}`;
      const bodyText = mediaType === "audio" ? "Nota de voz" : mediaType === "video" ? "Video" : mediaType === "image" ? "Imagen" : "Archivo";
      await sbFetch("/rest/v1/direct_messages", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          sender_id: activeHandle,
          recipient_id: targetHandle,
          body: bodyText,
          media_type: mediaType,
          media_path: mediaPath,
          media_mime_type: mimeType,
          media_size_bytes: file.size,
          duration_seconds: durationSeconds || null,
          liked: false,
        }),
      });
      await syncDirectMessages(activeHandle);
    } catch (err) {
      setErrorMsg(`No se pudo enviar el archivo: ${err?.message || "Error de almacenamiento"}`);
    } finally {
      setSendingMsg(false);
    }
  }

  async function toggleVoiceRecording() {
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== "inactive") {
      voiceRecorderRef.current.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMsg("Este navegador no admite grabación de notas de voz.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
      const supportedType = candidates.find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream, supportedType ? { mimeType: supportedType } : undefined);
      voiceStreamRef.current = stream;
      voiceRecorderRef.current = recorder;
      voiceChunksRef.current = [];
      voiceStartedAtRef.current = Date.now();
      recorder.ondataavailable = (event) => {
        if (event.data?.size) voiceChunksRef.current.push(event.data);
      };
      recorder.onerror = () => setErrorMsg("La grabación de voz se interrumpió.");
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        voiceRecorderRef.current = null;
        setIsRecordingVoice(false);
        const duration = Math.max(1, Math.round((Date.now() - voiceStartedAtRef.current) / 1000));
        const recordedType = recorder.mimeType || "audio/webm";
        const type = recordedType.split(";")[0].trim();
        const extension = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        const voiceBlob = new Blob(voiceChunksRef.current, { type: recordedType });
        if (voiceBlob.size) {
          const voiceFile = new File([voiceBlob], `nota-de-voz-${Date.now()}.${extension}`, { type });
          await sendRemoteMediaMessage(activeChatHandle, voiceFile, duration);
        }
      };
      recorder.start(250);
      setIsRecordingVoice(true);
    } catch (err) {
      setErrorMsg(`No se pudo iniciar el micrófono: ${err?.message || "permiso denegado"}`);
    }
  }

  async function handleSendChatMessage(e) {
    e.preventDefault();
    if (isBanned || sendingMsg || !activeChatHandle || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput("");
    setErrorMsg("");
    await sendRemoteDirectMessage(activeChatHandle, text);
  }

  function isPostLiked(pid) {
    return likedPostIds.some((id) => String(id) === String(pid));
  }

  async function toggleLikePost(pid, postAuthor = "") {
    if (isBanned || !activeHandle || !pid) return;
    const isAlreadyLiked = isPostLiked(pid);
    const previous = likedPostIds;
    const next = isAlreadyLiked
      ? previous.filter((id) => String(id) !== String(pid))
      : [...previous, String(pid)];
    setLikedPostIds(next);
    writeLocalJson(`vicetagram_likes_${activeHandle}`, next);

    try {
      if (isAlreadyLiked) {
        await sbFetch(
          `/rest/v1/post_likes?post_id=eq.${encodeURIComponent(pid)}&player_id=eq.${encodeURIComponent(activeHandle)}`,
          { method: "DELETE" }
        );
      } else {
        await sbFetch("/rest/v1/post_likes", {
          method: "POST",
          body: JSON.stringify({ post_id: String(pid), player_id: activeHandle }),
        });
      }
    } catch (err) {
      setLikedPostIds(previous);
      writeLocalJson(`vicetagram_likes_${activeHandle}`, previous);
      setErrorMsg(`No se pudo actualizar el Me gusta: ${err?.message || "Error"}`);
      return;
    }

    if (!isAlreadyLiked && postAuthor && postAuthor !== activeHandle) {
      pushNotification(
        `A @${activeHandle} le gustó tu publicación`,
        `Interacción en publicación de @${postAuthor}`,
        "post",
        pid,
        "likes",
        postAuthor
      );
    }
  }

  function toggleSavePost(pid) {
    setSavedPostIds((prev) => {
      const next = prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid];
      writeLocalJson(`vicetagram_saved_${activeHandle}`, next);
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
    if (!text.trim() || isBanned || !activeHandle) return;
    const cleanComment = text.trim();
    const commentObj = { id: `local-${Date.now()}`, author: activeHandle, text: cleanComment };

    setPostComments((prev) => {
      const next = { ...prev, [pid]: [...(prev[pid] || []), commentObj] };
      writeLocalJson("vicetagram_comments_global", next);
      return next;
    });

    try {
      const inserted = await sbFetch("/rest/v1/post_comments", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          post_id: String(pid),
          author_id: activeHandle,
          body: cleanComment,
        }),
      });
      const saved = Array.isArray(inserted) ? inserted[0] : inserted;
      if (saved?.id) {
        setPostComments((prev) => {
          const next = {
            ...prev,
            [pid]: (prev[pid] || []).map((item) => item.id === commentObj.id ? { ...item, id: saved.id } : item),
          };
          writeLocalJson("vicetagram_comments_global", next);
          return next;
        });
      }
    } catch (err) {
      setPostComments((prev) => {
        const next = { ...prev, [pid]: (prev[pid] || []).filter((item) => item.id !== commentObj.id) };
        writeLocalJson("vicetagram_comments_global", next);
        return next;
      });
      setErrorMsg(`No se pudo guardar el comentario: ${err?.message || "Error"}`);
      return;
    }

    if (postAuthor && postAuthor !== activeHandle) {
      pushNotification(
        `@${activeHandle} comentó en tu publicación`,
        cleanComment,
        "post",
        pid,
        "comments",
        postAuthor
      );
    }
  }

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadDmCount = unreadPeers.length;

  const myPosts = posts.filter((p) => p.player_id === activeHandle);
  const videoReels = posts.filter((p) => Boolean(p.video_url));
  const reelFeed = (() => {
    if (!reelViewer) return [];
    const startIndex = videoReels.findIndex((p) => String(p.id) === String(reelViewer.id));
    return startIndex < 0 ? videoReels : [...videoReels.slice(startIndex), ...videoReels.slice(0, startIndex)];
  })();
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

  const allConversationHandles = Array.from(
    new Set([...Object.keys(chatThreads), ...myFollowingList, ...myFollowersList])
  ).filter((h) => h && h !== activeHandle && !blockedUsers.includes(h));

  const filteredInboxHandles = allConversationHandles.filter((handle) => {
    const prof = directoryProfiles.find((p) => p.player_id === handle);
    const isConnected = myFollowingList.includes(handle) || myFollowersList.includes(handle);
    const isPrivatePeer = Boolean(prof?.is_private);
    const hasMessages = (chatThreads[handle] || []).length > 0;

    const matchesSearch =
      !searchQuery.trim() ||
      handle.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      (prof?.display_name || "").toLowerCase().includes(searchQuery.trim().toLowerCase());

    if (!matchesSearch) return false;

    if (inboxTab === "requests") {
      return !isConnected && (isPrivatePeer || hasMessages);
    }
    if (inboxTab === "general") {
      return isConnected && !closeFriends.includes(handle);
    }
    return isConnected || closeFriends.includes(handle) || hasMessages;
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
      ? posts.filter((p) => savedPostIds.includes(p.id))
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
      className="vt-shell"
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
      <style>{`
        .vt-shell {
          min-height: 100svh !important;
          padding: 0 !important;
          align-items: stretch;
          overscroll-behavior-y: contain;
        }
        .vt-device {
          width: min(100%, 520px) !important;
          max-width: 520px !important;
          min-height: 100svh !important;
          border-radius: 0 !important;
          border-left: 0 !important;
          border-right: 0 !important;
          padding-bottom: env(safe-area-inset-bottom);
        }
        .vt-device button, .vt-device a {
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }
        .vt-device nav[aria-label="Navegación principal"] {
          min-height: 56px;
          padding-bottom: env(safe-area-inset-bottom);
        }
        @media (min-width: 700px) {
          .vt-shell {
            min-height: 100svh !important;
            padding: 24px 16px !important;
            align-items: flex-start;
          }
          .vt-device {
            min-height: calc(100svh - 48px) !important;
            border-radius: 28px !important;
            border: 1px solid rgba(255,255,255,.12) !important;
            box-shadow: 0 24px 80px rgba(0,0,0,.38);
          }
        }
        @media (max-width: 360px) {
          .vt-device nav[aria-label="Navegación principal"] {
            height: 50px;
          }
        }
      `}</style>
      <div
        className="vt-device"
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
            role="dialog"
            aria-modal="true"
            aria-label={callState.status === "ringing_in" ? "Llamada entrante" : "Llamada Vicetagram"}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 60,
              background: "linear-gradient(180deg, #1E1B4B 0%, #09090B 65%, #000000 100%)",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "max(28px, env(safe-area-inset-top)) 18px max(28px, env(safe-area-inset-bottom))",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#D4D4D8" }}>
              <span>{callState.status === "ringing_in" ? "📲 LLAMADA ENTRANTE" : callState.type === "video" ? "📹 Videollamada Vicetagram" : "📞 Llamada de voz Vicetagram"}</span>
              <span>
                {callState.status === "connected"
                  ? formatDuration(callState.seconds)
                  : callState.status === "ringing_in"
                  ? "Llamada entrante..."
                  : callState.status === "connecting"
                  ? "Conectando..."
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
              <video ref={remoteVideoRef} autoPlay playsInline style={{ width: callState.type === "video" ? "100%" : "0px", maxHeight: "min(48vh, 360px)", borderRadius: "14px", objectFit: "cover", display: callState.type === "video" ? "block" : "none" }} />
              <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: "none" }} />

              {(callState.type !== "video" || callState.cameraOff || callState.mediaMode !== "real") && (
                <AvatarImage
                  src={directoryProfiles.find((p) => p.player_id === callState.peer)?.avatar_url || ""}
                  label={callState.peer}
                  size={112}
                  ring={true}
                />
              )}

              <div>
                <div style={{ fontSize: "20px", fontWeight: 900 }}>{directoryProfiles.find((p) => p.player_id === callState.peer)?.display_name || callState.peer}</div>
                <div style={{ fontSize: "13px", color: "#D4D4D8", marginTop: "3px" }}>@{callState.peer}</div>
                <div style={{ fontSize: "12px", color: "#A1A1AA", marginTop: "4px" }}>
                  {callState.status === "connected"
                    ? `En línea · ${callState.mediaMode === "real" ? "Audio/Video WebRTC" : "Sala activa"}`
                    : callState.status === "ringing_in"
                    ? "Te está llamando. Acepta para responder."
                    : callState.status === "connecting"
                    ? "Estableciendo conexión segura..."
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
                {callState.audioNeedsTap && <button type="button" onClick={activateRemoteCallAudio} style={{padding:"12px",borderRadius:"12px",border:"1px solid #F59E0B",background:"rgba(245,158,11,.14)",color:"#FDE68A",fontWeight:800}}>🔊 Activar audio de la llamada</button>}
                <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"10px"}}>
                  <button type="button" onClick={toggleCallSpeaker} style={{padding:"12px 8px",borderRadius:"14px",border:"1px solid rgba(255,255,255,.18)",background:callState.speakerOn?"rgba(34,197,94,.22)":"rgba(255,255,255,.12)",color:"#FFF",fontWeight:800}}>{callState.speakerOn?"🔊 Altavoz ON":"🔈 Altavoz OFF"}</button>
                  <button type="button" onClick={toggleCallMute} style={{padding:"12px 8px",borderRadius:"14px",border:"1px solid rgba(255,255,255,.18)",background:callState.muted?"#FFF":"rgba(255,255,255,.12)",color:callState.muted?"#09090B":"#FFF",fontWeight:800}}>{callState.muted?"🔇 Micrófono OFF":"🎤 Micrófono ON"}</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px" }}>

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
                  setNotifications((prev) => {
                    const marked = prev.map((n) => ({ ...n, read: true }));
                    writeLocalJson(`vicetagram_notifs_${activeHandle}`, marked);
                    return marked;
                  });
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
                  setNotifications((prev) => {
                    const marked = prev.map((n) => ({ ...n, read: true }));
                    writeLocalJson(`vicetagram_notifs_${activeHandle}`, marked);
                    return marked;
                  });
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
                onClick={() => setDarkMode(!darkMode)}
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
              6 ESTRELLAS — CUENTA BANEADA
            </div>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <GoldStarRow count={5} max={5} size={22} />
            </div>
            <p style={{ margin: 0, fontSize: "13px", color: theme.muted }}>
              El perfil <strong>{activeHandle}</strong> alcanzó 6 estrellas y el acceso está bloqueado.
            </p>
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                window.location.assign("/login");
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
                  "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.62) 55%, rgba(0,0,0,0.78) 100%)",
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
                  <input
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
                  <input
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
                  <input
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
                  <input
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
                  <input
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
                  <input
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
              Vicetagram · Capturas del juego y comunidad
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
                <input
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
                <input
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
                <input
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
                <input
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

        {screen === "2fa" && (
          <form onSubmit={handleVerify2fa} style={{ padding: "22px 18px", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px", color: theme.text }}>
              Ingresa el código de 6 dígitos para crear el perfil de <strong>{pendingUser?.player_id}</strong>:
            </div>
            <input
              type="text"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="123456"
              style={{
                width: "100%",
                padding: "11px 12px",
                borderRadius: "10px",
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.inputBg,
                color: theme.text,
                fontSize: "16px",
                letterSpacing: "4px",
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
                cursor: "pointer",
              }}
            >
              {loading ? "Verificando..." : "Verificar y abrir perfil"}
            </button>
          </form>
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

              {(viewedPost.image_url || viewedPost.video_url) && (
                <div
                  onDoubleClick={() => {
                    if (!isPostLiked(viewedPost.id)) {
                      toggleLikePost(viewedPost.id, viewedPost.player_id);
                      setInfoMsg("Te gustó esta publicación ♥");
                    }
                  }}
                  style={{ backgroundColor: "#000000", display: "flex", justifyContent: "center" }}
                >
                  {viewedPost.video_url ? (
                    <video src={viewedPost.video_url} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: "430px", objectFit: "contain", display: "block" }} />
                  ) : (
                    <img src={viewedPost.image_url} alt="Captura completa" style={{ width: "100%", maxHeight: "430px", objectFit: "contain", display: "block" }} />
                  )}
                </div>
              )}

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
                      color: savedPostIds.includes(viewedPost.id) ? "#F59E0B" : theme.text,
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

                <div style={{ display: "grid", gap: "6px", borderTop: `1px solid ${theme.border}`, paddingTop: "8px" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: theme.muted }}>Comentarios</div>
                  {(postComments[viewedPost.id] || []).length === 0 ? (
                    <div style={{ fontSize: "12px", color: theme.muted }}>Sé el primero en comentar.</div>
                  ) : (
                    (postComments[viewedPost.id] || []).map((c, idx) => (
                      <div key={c.id || idx} style={{ fontSize: "12px" }}>
                        <strong>@{c.author}:</strong> {c.text}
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
                    <input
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
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                onChange={(e) => setStoryImageFile(e.target.files?.[0] || null)}
                style={{ fontSize: "12px", color: theme.text }}
              />
              <input
                type="text"
                value={storyTextDraft}
                onChange={(e) => setStoryTextDraft(e.target.value)}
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
                <input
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
                          onClick={() => setStoryViewer(st)}
                          style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "8px", cursor: "pointer" }}
                        />
                      ) : (
                        <div
                          onClick={() => setStoryViewer(st)}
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

        {screen === "app" && reelViewer && (
          <div
            role="dialog"
            aria-label="Reels"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 120,
              background: "#000000",
              color: "#FFFFFF",
              height: "100dvh",
              overflowY: "auto",
              overscrollBehavior: "contain",
              scrollSnapType: "y mandatory",
            }}
          >
            <button
              type="button"
              onClick={() => setReelViewer(null)}
              aria-label="Cerrar Reels"
              style={{ position: "fixed", top: "max(14px, env(safe-area-inset-top))", left: "14px", zIndex: 5, width: "40px", height: "40px", border: "1px solid rgba(255,255,255,0.25)", borderRadius: "999px", background: "rgba(0,0,0,0.55)", color: "#FFFFFF", fontSize: "22px" }}
            >
              ×
            </button>
            {reelFeed.map((reel, index) => (
              <section
                key={reel.id}
                onDoubleClick={() => toggleLikePost(reel.id, reel.player_id)}
                style={{ position: "relative", width: "100%", maxWidth: "560px", height: "100dvh", minHeight: "100dvh", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", background: "#000000", scrollSnapAlign: "start", overflow: "hidden" }}
              >
                <video
                  src={reel.video_url}
                  controls
                  autoPlay={index === 0}
                  muted={reelMuted}
                  loop
                  playsInline
                  preload={index === 0 ? "auto" : "metadata"}
                  style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000000" }}
                />
                <div style={{ position: "absolute", left: "16px", right: "84px", bottom: "max(28px, env(safe-area-inset-bottom))", display: "grid", gap: "8px", pointerEvents: "none", textShadow: "0 1px 5px rgba(0,0,0,0.9)" }}>
                  <strong>@{reel.player_id}</strong>
                  {reel.caption && <span style={{ fontSize: "13px", lineHeight: 1.4 }}>{reel.caption}</span>}
                </div>
                <div style={{ position: "absolute", right: "12px", bottom: "max(34px, env(safe-area-inset-bottom))", display: "grid", gap: "18px", justifyItems: "center" }}>
                  <button type="button" onClick={() => toggleLikePost(reel.id, reel.player_id)} aria-label="Me gusta" style={{ border: "none", background: "rgba(0,0,0,0.45)", color: isPostLiked(reel.id) ? "#F43F5E" : "#FFFFFF", borderRadius: "999px", width: "46px", height: "46px", fontSize: "23px" }}>{isPostLiked(reel.id) ? "♥" : "♡"}</button>
                  <button type="button" onClick={() => { setReelViewer(null); setViewedPost(reel); }} aria-label="Ver comentarios" style={{ border: "none", background: "rgba(0,0,0,0.45)", color: "#FFFFFF", borderRadius: "999px", width: "46px", height: "46px", fontSize: "21px" }}>▢</button>
                  <button type="button" onClick={() => { setViewedPost(reel); setShareModalOpen(true); }} aria-label="Compartir Reel" style={{ border: "none", background: "rgba(0,0,0,0.45)", color: "#FFFFFF", borderRadius: "999px", width: "46px", height: "46px", fontSize: "21px" }}>↗</button>
                  <button type="button" onClick={() => setReelMuted((value) => !value)} aria-label={reelMuted ? "Activar sonido" : "Silenciar"} style={{ border: "none", background: "rgba(0,0,0,0.45)", color: "#FFFFFF", borderRadius: "999px", width: "46px", height: "46px", fontSize: "19px" }}>{reelMuted ? "🔇" : "🔊"}</button>
                  <button type="button" onClick={() => { const creator = directoryProfiles.find((p) => p.player_id === reel.player_id) || { player_id: reel.player_id, display_name: reel.player_id }; setReelViewer(null); setInspectedUser(creator); setNavTab("profile"); }} aria-label="Ver perfil del creador" style={{ border: "2px solid #FFFFFF", background: "rgba(0,0,0,0.45)", color: "#FFFFFF", borderRadius: "999px", width: "46px", height: "46px", fontSize: "13px", fontWeight: 800 }}>@</button>
                </div>
              </section>
            ))}
          </div>
        )}

        {screen === "app" && notificationsOpen && (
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
              <strong>Centro de notificaciones</strong>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => {
                    const marked = notifications.map((n) => ({ ...n, read: true }));
                    setNotifications(marked);
                    writeLocalJson(`vicetagram_notifs_${activeHandle}`, marked);
                    sbFetch(
                      `/rest/v1/notifications?recipient_player=eq.${encodeURIComponent(activeHandle)}&is_read=eq.false`,
                      { method: "PATCH", body: JSON.stringify({ is_read: true }) }
                    ).catch(() => {});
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
                  style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>

            {notifications.length === 0 ? (
              <div style={{ padding: "24px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                No tienes notificaciones todavía.
              </div>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      if (!n.read) {
                        setNotifications((prev) => {
                          const updated = prev.map((item) => item.id === n.id ? { ...item, read: true } : item);
                          writeLocalJson(`vicetagram_notifs_${activeHandle}`, updated);
                          return updated;
                        });
                        if (typeof n.id === "string") {
                          sbFetch(
                            `/rest/v1/notifications?id=eq.${encodeURIComponent(n.id)}&recipient_player=eq.${encodeURIComponent(activeHandle)}`,
                            { method: "PATCH", body: JSON.stringify({ is_read: true }) }
                          ).catch(() => {});
                        }
                      }
                      if ((n.actionType === "chat" || n.actionType === "call") && n.target) {
                        markPeerAsRead(n.target);
                        setActiveChatHandle(n.target);
                        setNavTab("messages");
                      } else if (n.actionType === "post" && n.target) {
                        const foundP = posts.find((p) => String(p.id) === String(n.target));
                        if (foundP) setViewedPost(foundP);
                      }
                    }}
                    style={{
                      padding: "10px 12px",
                      borderRadius: "14px",
                      border: `1px solid ${!n.read ? "#A855F7" : theme.border}`,
                      backgroundColor: !n.read ? theme.elevated : theme.card,
                      color: theme.text,
                      textAlign: "left",
                      cursor: "pointer",
                      display: "grid",
                      gap: "2px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                      <strong>{n.title}</strong>
                      <span style={{ color: theme.muted }}>{n.time}</span>
                    </div>
                    <div style={{ fontSize: "12px", color: theme.muted }}>{n.detail}</div>
                  </button>
                ))}
              </div>
            )}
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
              <input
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
              {storyViewer.video_url ? (
                <video
                  src={storyViewer.video_url}
                  controls
                  autoPlay
                  playsInline
                  style={{ width: "100%", maxHeight: "420px", objectFit: "contain", borderRadius: "14px" }}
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

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!storyReply.trim()) return;
                await sendRemoteDirectMessage(
                  storyViewer.player_id,
                  `Respondió a tu historia: ${storyReply.trim()}`
                );
                if (storyViewer.player_id !== activeHandle) {
                  // The story owner receives the direct-message notification when their inbox syncs.
                }
                setInfoMsg(`Respuesta enviada a @${storyViewer.player_id}.`);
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
              <input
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
                    <select
                      value={soundTone}
                      onChange={(e) => {
                        setSoundTone(e.target.value);
                        playNotificationTone(e.target.value, soundVolume, true);
                      }}
                      style={{ padding: "9px", borderRadius: "8px", backgroundColor: "#1C1C1E", color: "#FFFFFF", border: "1px solid #3F3F46" }}
                    >
                      <option value="gta_alert">Alerta GTA · Vicetagram</option>
                      <option value="pop_ig">Pop suave</option>
                      <option value="campanilla">Campanilla</option>
                      <option value="pulso_vice">Pulso Vice</option>
                      <option value="chime_corto">Chime corto</option>
                    </select>
                  </label>

                  <label style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
                    <span>Volumen: {Math.round(soundVolume * 100)}%</span>
                    <input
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
                        Permiso navegador
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize:"11px", color:"#A1A1AA", lineHeight:1.5 }}>
                    Las alertas del navegador funcionan cuando Vicetagram sigue abierto en el navegador. Para recibir llamadas con la aplicación cerrada se necesita Web Push configurado en el servidor.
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
                      <input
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
                  <span style={{ color: "#A1A1AA", fontSize: "12px" }}>Estrellas de advertencia: {warningStars}/5 (6 ★ = baneo)</span>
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
                              toggleListMembership(setBlockedUsers, "vicetagram_blocked", blockedUsers, handle, "Bloqueados");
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
                  <input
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
                  <input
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
                    <GoldStarRow count={warningStars} max={5} size={15} />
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
                <div><strong>Estado del perfil:</strong> {isBanned ? "Baneado (6 ★)" : `Activo (${warningStars}/5 estrellas)`}</div>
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
                    <GoldStarRow count={inspectedUser.warning_stars || 0} max={5} size={14} />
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
                            setStoryViewer(inspectedActiveStory);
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

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 38px", gap: "6px" }}>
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
                          {p.video_url ? (
                            <video src={p.video_url} muted loop playsInline autoPlay preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : p.image_url ? (
                            <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : navTab === "feed" ? (
                <div className="vt-feed" style={{ display: "grid", gap: "18px" }}>
                  <header className="vt-feed-heading"><div><span className="vt-eyebrow">TU COMUNIDAD · GTA ONLINE</span><h1>Tu mundo, <em>tu crew.</em></h1><p>Lo último de tus jugadores favoritos.</p></div><div className="vt-feed-heading-actions"><button type="button" aria-label="Crear historia" onClick={() => setStoryComposerOpen(true)}>＋</button><button type="button" aria-label="Ver notificaciones" onClick={() => setNotificationsOpen(true)}>♡</button></div></header>
                  <div className="vt-stories" style={{ display: "flex", gap: "14px", overflowX: "auto", padding: "4px 2px 8px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (myActiveStories.length > 0) {
                          setStoryViewer(myActiveStories[0]);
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
                          onClick={() => setStoryViewer(st)}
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
                        const liked = isPostLiked(pid);
                        const saved = savedPostIds.includes(pid);
                        const reposted = repostedPostIds.includes(pid);
                        const commentsForPost = postComments[pid] || [];
                        const authorProf = directoryProfiles.find((u) => u.player_id === p.player_id);

                        return (
                          <article
                            key={pid}
                            className="vt-post"
                            style={{
                              borderRadius: "16px",
                              overflow: "hidden",
                              border: `1px solid ${theme.border}`,
                              backgroundColor: theme.card,
                            }}
                          >
                            <div className="vt-post-header" style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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

                            {(p.image_url || p.video_url) && (
                              <div onDoubleClick={() => { if (!liked) toggleLikePost(pid, p.player_id); }}>
                                {p.video_url ? (
                                  <video src={p.video_url} controls playsInline preload="metadata" className="vt-post-image" style={{ width: "100%", maxHeight: "560px", objectFit: "cover", display: "block" }} />
                                ) : (
                                  <img src={p.image_url} className="vt-post-image" alt="Captura de la comunidad" style={{ width: "100%", maxHeight: "560px", objectFit: "cover", display: "block", cursor: "pointer" }} />
                                )}
                              </div>
                            )}

                            <div className="vt-post-content" style={{ padding: "12px 14px 14px", display: "grid", gap: "10px" }}>
                              <div className="vt-post-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
                                  <button
                                    type="button"
                                    onClick={() => toggleLikePost(pid, p.player_id)}
                                    style={{ border: "none", background: "transparent", color: liked ? "#EF4444" : theme.text, fontSize: "20px", cursor: "pointer", padding: 0 }}
                                  >
                                    {liked ? "♥" : "♡"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setOpenCommentsPostId(openCommentsPostId === pid ? null : pid)}
                                    style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer", padding: 0 }}
                                  >
                                    💬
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
                                    onClick={() => {
                                      setActiveChatHandle(p.player_id !== activeHandle ? p.player_id : null);
                                      setNavTab("messages");
                                    }}
                                    style={{ border: "none", background: "transparent", color: theme.text, fontSize: "17px", cursor: "pointer", padding: 0 }}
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
                                  style={{ border: "none", background: "transparent", color: saved ? "#F59E0B" : theme.text, fontSize: "18px", cursor: "pointer", padding: 0 }}
                                >
                                  🔖
                                </button>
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
                                    <input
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
                                {m.mediaUrl && m.mediaType === "image" && (
                                  <img src={m.mediaUrl} alt="Imagen adjunta" style={{ display: "block", maxWidth: "100%", maxHeight: "260px", borderRadius: "10px", objectFit: "contain" }} />
                                )}
                                {m.mediaUrl && m.mediaType === "video" && (
                                  <video src={m.mediaUrl} controls playsInline preload="metadata" style={{ display: "block", maxWidth: "100%", maxHeight: "260px", borderRadius: "10px" }} />
                                )}
                                {m.mediaUrl && m.mediaType === "audio" && (
                                  <audio src={m.mediaUrl} controls preload="metadata" style={{ display: "block", maxWidth: "100%", minWidth: "210px" }} />
                                )}
                                {m.text && <div>{m.text}</div>}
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

                    <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      <input
                        ref={chatMediaInputRef}
                        type="file"
                        accept="image/*,video/mp4,video/webm,audio/*"
                        style={{ display: "none" }}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) sendRemoteMediaMessage(activeChatHandle, file);
                          event.target.value = "";
                        }}
                      />
                      <button type="button" disabled={sendingMsg} onClick={() => chatMediaInputRef.current?.click()} aria-label="Adjuntar foto, video o audio" title="Adjuntar multimedia" style={{ border: `1px solid ${theme.border}`, background: theme.elevated, color: theme.text, borderRadius: "999px", width: "38px", height: "38px", fontSize: "20px", cursor: "pointer" }}>＋</button>
                      <button type="button" disabled={sendingMsg} onClick={toggleVoiceRecording} aria-label={isRecordingVoice ? "Detener nota de voz" : "Grabar nota de voz"} title={isRecordingVoice ? "Detener grabación" : "Nota de voz"} style={{ border: "none", background: isRecordingVoice ? "#DC2626" : theme.elevated, color: theme.text, borderRadius: "999px", width: "38px", height: "38px", fontSize: "15px", cursor: "pointer" }}>{isRecordingVoice ? "■" : "🎙"}</button>
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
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

                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar en mensajes..."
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
                            {tab.label}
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
                          const isUnread = unreadPeers.includes(handle);
                          const previewText = lastMsg
                            ? `${lastMsg.fromMe ? "Tú: " : ""}${lastMsg.text}`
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
                                    <span
                                      style={{
                                        width: "8px",
                                        height: "8px",
                                        borderRadius: "999px",
                                        backgroundColor: "#A855F7",
                                        flexShrink: 0,
                                      }}
                                    />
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
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "16px" }}>Reels</strong>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
                      style={{ border: "none", background: "transparent", color: "#C084FC", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                    >
                      + Nuevo
                    </button>
                  </div>

                  {videoReels.length === 0 ? (
                    <div style={{ padding: "28px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      Aún no hay Reels publicados. Comparte un video MP4 o WEBM para comenzar.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "6px" }}>
                      {videoReels.map((p, idx) => (
                        <button
                          key={p.id || idx}
                          type="button"
                          onClick={() => { setReelMuted(true); setReelViewer(p); }}
                          style={{
                            position: "relative",
                            aspectRatio: "9 / 14",
                            borderRadius: "12px",
                            overflow: "hidden",
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            padding: 0,
                            cursor: "pointer",
                          }}
                        >
                          <video src={p.video_url} muted loop playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          <div
                            style={{
                              position: "absolute",
                              bottom: 0,
                              left: 0,
                              right: 0,
                              padding: "8px",
                              background: "linear-gradient(transparent, rgba(0,0,0,0.85))",
                              color: "#FFFFFF",
                              textAlign: "left",
                              fontSize: "11px",
                              fontWeight: 700,
                            }}
                          >
                            @{p.player_id}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : navTab === "create" ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <form
                    onSubmit={handlePublishCapture}
                    style={{ display: "grid", gap: "12px", padding: "14px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "14px" }}>Nueva publicación en tu cuadrícula</div>
                    <input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" onChange={handleFileChange} style={{ fontSize: "12px", color: theme.text }} />
                    <input
                      type="text"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Escribe un pie de foto..."
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        fontSize: "13px",
                      }}
                    />
                    {aiFilterEnabled && (
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                        <input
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
                      {loading ? "Subiendo..." : "Compartir publicación"}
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
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar persona registrada..."
                      style={{
                        flex: 1,
                        padding: "10px 12px",
                        borderRadius: "12px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        fontSize: "13px",
                        boxSizing: "border-box",
                      }}
                    />
                    <button
                      type="button"
                      onClick={refreshAllData}
                      style={{
                        padding: "0 12px",
                        borderRadius: "12px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Actualizar
                    </button>
                  </div>

                  <div style={{ fontSize: "12px", fontWeight: 700, color: theme.muted }}>
                    Cuentas registradas ({filteredDirectory.length})
                  </div>

                  {filteredDirectory.length === 0 ? (
                    <div style={{ padding: "24px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      No se encontraron otras cuentas registradas aún.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: "8px" }}>
                      {filteredDirectory.map((u) => {
                        const isAdded = myFollowingList.includes(u.player_id);
                        return (
                          <div
                            key={u.player_id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              padding: "10px",
                              borderRadius: "12px",
                              border: `1px solid ${theme.border}`,
                              backgroundColor: theme.card,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setInspectedUser(u)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                border: "none",
                                background: "transparent",
                                color: theme.text,
                                textAlign: "left",
                                cursor: "pointer",
                                padding: 0,
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={40} />
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {u.is_private ? "🔒 " : ""}
                                  {u.display_name || u.player_id}
                                </div>
                                <div style={{ fontSize: "11px", color: theme.muted }}>@{u.player_id}</div>
                              </div>
                            </button>

                            <div style={{ display: "flex", gap: "5px" }}>
                              <button
                                type="button"
                                onClick={() => handleFollowOrAddUser(u.player_id)}
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "8px",
                                  border: "none",
                                  backgroundColor: isAdded ? theme.elevated : "#4F46E5",
                                  color: isAdded ? theme.text : "#FFFFFF",
                                  fontWeight: 700,
                                  fontSize: "11px",
                                  cursor: "pointer",
                                }}
                              >
                                {isAdded ? "Siguiendo ✓" : "Seguir"}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  markPeerAsRead(u.player_id);
                                  setActiveChatHandle(u.player_id);
                                  setNavTab("messages");
                                  await syncDirectMessages(activeHandle);
                                }}
                                style={{
                                  padding: "6px 8px",
                                  borderRadius: "8px",
                                  border: `1px solid ${theme.border}`,
                                  backgroundColor: theme.elevated,
                                  color: theme.text,
                                  fontWeight: 700,
                                  fontSize: "11px",
                                  cursor: "pointer",
                                }}
                              >
                                Mensaje
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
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
                            setStoryViewer(myActiveStories[0]);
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

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center", gap: "4px" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px", lineHeight: 1.2 }}>{myPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.text }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px", lineHeight: 1.2 }}>{myFollowersList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.text }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px", lineHeight: 1.2 }}>{myFollowingList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.text }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{activeDisplayName}</span>
                      <GoldStarRow count={warningStars} max={5} size={15} />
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
                      <div style={{ fontWeight: 800, fontSize: "13px" }}>Editar perfil</div>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nombre visible"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <textarea
                        rows={2}
                        value={bioText}
                        onChange={(e) => setBioText(e.target.value)}
                        placeholder="Biografía (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={noteBubble}
                        onChange={(e) => setNoteBubble(e.target.value)}
                        placeholder="Nota / estado (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={musicTrack}
                        onChange={(e) => setMusicTrack(e.target.value)}
                        placeholder="Música del perfil (opcional)"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", padding: "6px 8px", borderRadius: "8px", backgroundColor: theme.elevated }}>
                        <span>Estado de cuenta</span>
                        <select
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
                        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} style={{ marginTop: "4px", display: "block", fontSize: "11px" }} />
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
                          if (foundStory) setStoryViewer(foundStory);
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
                          {p.video_url ? (
                            <video src={p.video_url} muted loop playsInline autoPlay preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          ) : p.image_url ? (
                            <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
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

                  <div style={{ padding: "0 14px 10px" }}>
                    <input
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
                        onClick={() => setInfoMsg("Recordatorio diario de sesión activo.")}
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
                        onClick={() => setInfoMsg("Publicaciones cruzadas sincronizadas.")}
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
                        onClick={() => setInfoMsg("Actividad social visible para tus seguidos.")}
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
                        onClick={() => setInfoMsg("Todos pueden mencionarte en publicaciones.")}
                      />
                    )}
                    {matchesSettingsFilter("Comentarios") && (
                      <SettingsRow
                        icon="💬"
                        title="Comentarios"
                        onClick={() => setInfoMsg("Comentarios habilitados en tus publicaciones.")}
                      />
                    )}
                    {matchesSettingsFilter("Contenido compartido") && (
                      <SettingsRow
                        icon="⇄"
                        title="Contenido compartido"
                        onClick={() => setInfoMsg("Reposts habilitados.")}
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
                        onClick={() => setAppLanguage(appLanguage === "Español" ? "Español (CL)" : "Español")}
                      />
                    )}
                    {matchesSettingsFilter("Calidad del contenido multimedia") && (
                      <SettingsRow
                        icon="📶"
                        title="Calidad del contenido multimedia"
                        valueText={mediaQuality}
                        onClick={() => setMediaQuality(mediaQuality === "Alta" ? "Ahorro" : "Alta")}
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
                        await supabase.auth.signOut();
                        window.location.assign("/login");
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
                    gridTemplateColumns: "repeat(5, 1fr)",
                    alignItems: "center",
                    padding: "0 6px",
                    boxShadow: "0 10px 25px rgba(0,0,0,0.6)",
                  }}
                >
                  {[
                    { id: "feed", kind: "feed", label: "Inicio" },
                    { id: "reels", kind: "reels", label: "Reels" },
                    { id: "messages", kind: "messages", label: "Mensajes", badge: unreadDmCount },
                    { id: "search", kind: "search", label: "Buscar" },
                    { id: "profile", kind: "profile", label: "Perfil" },
                  ].map((item) => {
                    const active = navTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.label}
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
