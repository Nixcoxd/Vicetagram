"use client";

import React, { useState, useEffect, useRef } from "react";

const SUPABASE_URL = "https://tmqnjnkgefzgrmlxkplg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_sto_ysq5vDcZTQ9AP9tt7Q_UQd6Yu0C";
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

async function sbFetch(path, options = {}) {
  const url = `${SUPABASE_URL}${path}`;
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...(options.isUpload ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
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
          : "linear-gradient(135deg, #F59E0B, #EC4899, #8B5CF6)",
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
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2.4 14.9,8.4 21.5,9.3 16.7,14 17.9,20.6 12,17.4 6.1,20.6 7.3,14 2.5,9.3 9.1,8.4"
        fill={filled ? "#F59E0B" : "#FFFFFF"}
        stroke="#111827"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GoldStarRow({ count = 0, max = 5, size = 17 }) {
  const total = Math.max(1, max);
  const active = Math.max(0, Math.min(total, Number(count) || 0));
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
      {Array.from({ length: total }).map((_, idx) => (
        <StarRatingIcon key={idx} filled={idx < active} size={size} />
      ))}
    </div>
  );
}

function VicetagramLogo({ size = 26, dark = true }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Vicetagram">
        <defs>
          <linearGradient id="viceGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4A235A" />
            <stop offset="55%" stopColor="#A21CAF" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="58" height="58" rx="16" fill="url(#viceGrad)" />
        <rect x="14" y="14" width="36" height="36" rx="10" stroke="#FFFFFF" strokeWidth="3.5" />
        <circle cx="32" cy="32" r="9" stroke="#FFFFFF" strokeWidth="3.5" />
        <circle cx="44" cy="20" r="2.6" fill="#F9A8D4" />
      </svg>
      <span
        style={{
          fontFamily: "'Arial Narrow', 'Impact', sans-serif",
          fontWeight: 900,
          fontSize: size * 0.72,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: dark ? "#FFFFFF" : "#4A235A",
        }}
      >
        VICETAGRAM
      </span>
    </div>
  );
}

export default function VicetagramPage() {
  const [darkMode, setDarkMode] = useState(true);
  const [screen, setScreen] = useState("auth");
  const [authTab, setAuthTab] = useState("login");
  const [navTab, setNavTab] = useState("home");

  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverStep, setRecoverStep] = useState("request");
  const [recoverCodeGenerated, setRecoverCodeGenerated] = useState("");
  const [recoverCodeInput, setRecoverCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [directoryProfiles, setDirectoryProfiles] = useState([]);
  const [inspectedUser, setInspectedUser] = useState(null);
  const [viewedPost, setViewedPost] = useState(null);
  const [enlargedAvatar, setEnlargedAvatar] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);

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
  const messagesEndRef = useRef(null);

  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bioText, setBioText] = useState("");
  const [musicTrack, setMusicTrack] = useState("");
  const [noteBubble, setNoteBubble] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileGridTab, setProfileGridTab] = useState("posts");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");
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
    "Sistema listo. Escribe /ayuda para ver los comandos.",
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

  const activeHandle = currentUser?.player_id || playerId || "usuario";
  const activeDisplayName = displayName || activeHandle;

  function pushNotification(title, detail, actionType = "info", target = "") {
    const newNotif = {
      id: Date.now() + Math.random(),
      title,
      detail,
      actionType,
      target,
      read: false,
      time: formatMessageTime(new Date()),
    };
    setNotifications((prev) => {
      const updated = [newNotif, ...prev].slice(0, 40);
      writeLocalJson(`vicetagram_notifs_${activeHandle}`, updated);
      return updated;
    });
  }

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
        const fromMe = row.sender_id === forHandle;
        const peer = fromMe ? row.recipient_id : row.sender_id;
        if (!peer) continue;

        if (!grouped[peer]) grouped[peer] = [];
        grouped[peer].push({
          id: row.id,
          fromMe,
          text: row.body,
          liked: Boolean(row.liked),
          time: formatMessageTime(row.created_at),
        });

        if (!fromMe && !seenIds.includes(row.id)) {
          nextSeen.push(row.id);
          newlyReceivedPeers.add(peer);
          pushNotification(`Nuevo mensaje de @${row.sender_id}`, row.body, "chat", row.sender_id);
        }
      }

      writeLocalJson(`vicetagram_seen_dm_ids_${forHandle}`, nextSeen.slice(-150));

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

  async function refreshAllData() {
    const localMap = readLocalJson("vicetagram_profiles_map", {});
    let remoteProfiles = [];

    try {
      const rows = await sbFetch("/rest/v1/profiles?select=*&order=created_at.desc");
      if (Array.isArray(rows)) remoteProfiles = rows;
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
      if (Array.isArray(postRows)) setPosts(postRows);
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}

    await syncDirectMessages(activeHandle);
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
    let nextAvatar = cached.avatar_url ?? "";
    let nextType = cached.account_type || userObj.account_type || "cuenta básica";
    let nextPrivate = Boolean(cached.is_private ?? false);

    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(handle)}&select=*`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        stars = Number(prof.warning_stars ?? stars);
        banned = Boolean(prof.is_banned) || stars >= 6;
        nextDisplay = prof.display_name || nextDisplay;
        nextBio = prof.bio ?? nextBio;
        nextNote = prof.note_bubble ?? nextNote;
        nextMusic = prof.music_track ?? nextMusic;
        nextAvatar = prof.avatar_url ?? nextAvatar;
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
    setAccountType(nextType);
    setPrivateAccount(nextPrivate);
    setChatThreads(readLocalJson(`vicetagram_chats_${handle}`, {}));
    setUnreadPeers(readLocalJson(`vicetagram_unread_peers_${handle}`, []));
    setAllStories(readLocalJson("vicetagram_stories_global", []));
    setHighlights(readLocalJson(`vicetagram_highlights_${handle}`, []));
    setNotifications(readLocalJson(`vicetagram_notifs_${handle}`, []));
    setCloseFriends(readLocalJson(`vicetagram_closefriends_${handle}`, []));

    if (banned) {
      setScreen("banned");
      return true;
    }
    return false;
  }

  useEffect(() => {
    if (screen !== "app" || !activeHandle) return;
    refreshAllData();
    const timer = setInterval(() => {
      syncDirectMessages(activeHandle);
    }, 3000);
    return () => clearInterval(timer);
  }, [screen, activeHandle]);

  useEffect(() => {
    if (activeChatHandle && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChatHandle, chatThreads]);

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
          writeLocalJson(`vicetagram_seen_dm_ids_${activeHandle}`, [...seenIds, rowObj.id].slice(-150));
        }
      }

      await syncDirectMessages(activeHandle);
    } catch (err) {
      setChatThreads((prev) => {
        const next = {
          ...prev,
          [cleanTarget]: [
            ...(prev[cleanTarget] || []),
            {
              id: Date.now(),
              fromMe: true,
              text: cleanText,
              liked: false,
              time: formatMessageTime(new Date()),
            },
          ],
        };
        writeLocalJson(`vicetagram_chats_${activeHandle}`, next);
        return next;
      });
      setErrorMsg(
        `Ejecuta el SQL de direct_messages en Supabase para entrega entre cuentas (${err?.message || "tabla faltante"}).`
      );
    } finally {
      setSendingMsg(false);
    }
  }

  function markPeerAsRead(peerHandle) {
    setUnreadPeers((prev) => {
      const next = prev.filter((h) => h !== peerHandle);
      writeLocalJson(`vicetagram_unread_peers_${activeHandle}`, next);
      return next;
    });
  }

  async function toggleMessageLike(targetHandle, msgId) {
    const list = chatThreads[targetHandle] || [];
    const targetMsg = list.find((m) => m.id === msgId);
    const nextLiked = targetMsg ? !targetMsg.liked : true;

    const nextList = list.map((m) => (m.id === msgId ? { ...m, liked: nextLiked } : m));
    const nextThreads = { ...chatThreads, [targetHandle]: nextList };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);

    if (typeof msgId === "number") {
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

    setFriendRequests((prev) => [
      { id: Date.now(), from_player: activeHandle, to_player: targetHandle, status: "accepted" },
      ...prev,
    ]);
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

  async function setStarsForHandle(targetHandle, newStarCount) {
    const clamped = Math.max(0, Math.min(6, newStarCount));
    const bannedFlag = clamped >= 6;
    mergeProfileCache(targetHandle, { warning_stars: clamped, is_banned: bannedFlag });

    if (targetHandle === activeHandle) {
      setWarningStars(clamped);
      setIsBanned(bannedFlag);
      if (bannedFlag) setScreen("banned");
    }

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(targetHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({ warning_stars: clamped, is_banned: bannedFlag }),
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
        "Comandos: /estrella +1 | /estrella -1 | /ban [usuario] | /unban [usuario] | /agregar [usuario] | /privacidad privada|publica | /nota [texto] | /bio [texto] | /dm [usuario] [msg]";
    } else if (cmd === "/privacidad") {
      const makePrivate = arg1.toLowerCase() === "privada";
      await handleTogglePrivacy(makePrivate);
      logReply = `Cuenta: ${makePrivate ? "PRIVADA" : "PÚBLICA"}.`;
    } else if (cmd === "/estrella") {
      const delta = arg1 === "-1" ? -1 : 1;
      const { clamped } = await setStarsForHandle(activeHandle, warningStars + delta);
      logReply = `Estrellas: ${clamped}/5.`;
    } else if (cmd === "/ban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 6);
      logReply = `@${target} baneado (6★).`;
    } else if (cmd === "/unban") {
      const target = arg1 || activeHandle;
      await setStarsForHandle(target, 0);
      logReply = `@${target} desbaneado.`;
    } else if (cmd === "/agregar" && arg1) {
      await handleFollowOrAddUser(arg1);
      logReply = `Agregado @${arg1}.`;
    } else if (cmd === "/nota") {
      setNoteBubble(rest);
      mergeProfileCache(activeHandle, { note_bubble: rest });
      logReply = "Nota actualizada.";
    } else if (cmd === "/bio") {
      setBioText(rest);
      mergeProfileCache(activeHandle, { bio: rest });
      logReply = "Bio actualizada.";
    } else if (cmd === "/dm" && arg1 && restAfter2) {
      await sendRemoteDirectMessage(arg1, restAfter2);
      logReply = `Enviado a @${arg1}: "${restAfter2}"`;
    } else {
      logReply = `Comando desconocido: ${cmd}`;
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

    if (!cleanId || !cleanEmail.includes("@") || !passwordValid) {
      setErrorMsg("Completa usuario, correo y contraseña válida (8+ letras, 1 mayúscula, 1 número).");
      return;
    }

    setLoading(true);
    try {
      const authResult = await sbFetch("/auth/v1/signup", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          password,
          data: { player_id: cleanId, display_name: cleanDisplay, account_type: accountType },
        }),
      });
      const credsMap = readLocalJson("vicetagram_auth_creds", {});
      credsMap[cleanEmail] = password;
      writeLocalJson("vicetagram_auth_creds", credsMap);

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      setGeneratedCode(otpCode);
      setPendingUser({
        id: authResult?.user?.id || null,
        player_id: cleanId,
        display_name: cleanDisplay,
        email: cleanEmail,
        account_type: accountType,
      });
      setInfoMsg(`Código 2FA generado: ${otpCode}`);
      setScreen("2fa");
    } catch (err) {
      setErrorMsg(`Error al registrar: ${err?.message || "Error"}`);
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
      setErrorMsg("Completa correo y contraseña.");
      return;
    }

    setLoading(true);
    try {
      let resolvedId = playerId.trim() || cleanEmail.split("@")[0];
      let resolvedDisplay = displayName.trim() || resolvedId;
      let resolvedType = accountType;

      try {
        const sessionData = await sbFetch("/auth/v1/token?grant_type=password", {
          method: "POST",
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const meta = sessionData?.user?.user_metadata || {};
        resolvedId = meta.player_id || resolvedId;
        resolvedDisplay = meta.display_name || resolvedId;
        resolvedType = meta.account_type || resolvedType;
      } catch (authErr) {
        const credsMap = readLocalJson("vicetagram_auth_creds", {});
        const localMap = readLocalJson("vicetagram_profiles_map", {});
        const matched = Object.values(localMap).find(
          (p) => (p.email || "").toLowerCase() === cleanEmail
        );
        if (credsMap[cleanEmail] === password && matched) {
          resolvedId = matched.player_id;
          resolvedDisplay = matched.display_name || resolvedId;
          resolvedType = matched.account_type || resolvedType;
        } else {
          throw authErr;
        }
      }

      const loggedUser = {
        id: null,
        player_id: resolvedId,
        display_name: resolvedDisplay,
        email: cleanEmail,
        account_type: resolvedType,
      };
      setPlayerId(resolvedId);
      setCurrentUser(loggedUser);
      const banned = await hydrateUserProfile(loggedUser);
      if (!banned) {
        setScreen("app");
        setNavTab("home");
      }
    } catch (err) {
      setErrorMsg(`Error al iniciar sesión: ${err?.message || "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2fa(e) {
    e.preventDefault();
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
              email: cleanProfile.email,
              account_type: cleanProfile.account_type,
              warning_stars: 0,
              is_banned: false,
            }),
          });
        } catch {}

        setPlayerId(cleanProfile.player_id);
        setDisplayName(cleanProfile.display_name);
        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setScreen("app");
        setNavTab("home");
        await refreshAllData();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handlePublishCapture(e) {
    e.preventDefault();
    if (!selectedFile || isBanned) return;
    setLoading(true);
    try {
      const safeName = `${Date.now()}-${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await sbFetch(`/storage/v1/object/captures/${safeName}`, {
        method: "POST",
        isUpload: true,
        body: selectedFile,
      });
      const publicImageUrl = `${SUPABASE_URL}/storage/v1/object/public/captures/${safeName}`;
      await sbFetch("/rest/v1/posts", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          player_id: activeHandle,
          caption: caption.trim() || "",
          image_url: publicImageUrl,
          ai_filter_applied: aiFilterApplied,
        }),
      });
      await refreshAllData();
      setCaption("");
      setSelectedFile(null);
      setNavTab("profile");
    } catch (err) {
      setErrorMsg(`Error al subir: ${err?.message || "Error"}`);
    } finally {
      setLoading(false);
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

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const myPosts = posts.filter((p) => p.player_id === activeHandle);
  const myFollowersList = friendRequests.filter((r) => r.to_player === activeHandle).map((r) => r.from_player);
  const myFollowingList = friendRequests.filter((r) => r.from_player === activeHandle).map((r) => r.to_player);

  const otherRegisteredUsers = directoryProfiles.filter((p) => p.player_id && p.player_id !== activeHandle);
  const filteredDirectory = searchQuery.trim()
    ? otherRegisteredUsers.filter(
        (p) =>
          p.player_id.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          (p.display_name || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : otherRegisteredUsers;

  const allConversationHandles = Array.from(
    new Set([...Object.keys(chatThreads), ...myFollowingList, ...myFollowersList])
  ).filter((h) => h && h !== activeHandle);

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
    if (inboxTab === "requests") return !isConnected && (isPrivatePeer || hasMessages);
    if (inboxTab === "general") return isConnected && !closeFriends.includes(handle);
    return isConnected || closeFriends.includes(handle) || hasMessages;
  });

  const activeStoriesList = allStories.filter((s) => s.expires_at > Date.now());
  const myActiveStories = activeStoriesList.filter((s) => s.player_id === activeHandle);

  return (
    <main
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
        <div
          style={{
            padding: "10px 14px",
            borderBottom: `1px solid ${theme.border}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <VicetagramLogo size={24} dark={darkMode} />
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            {screen === "app" && (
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
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ♥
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
            )}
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
            {screen === "app" && (
              <button
                type="button"
                onClick={() => {
                  setInspectedUser(null);
                  setActiveChatHandle(null);
                  setNavTab(navTab === "settings" ? "home" : "settings");
                }}
                style={{
                  padding: "5px 9px",
                  borderRadius: "8px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.elevated,
                  color: theme.text,
                  fontSize: "11px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {navTab === "settings" ? "Volver" : "Comandos"}
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              margin: "10px 14px 0",
              backgroundColor: "rgba(185, 28, 28, 0.16)",
              border: "1px solid #EF4444",
              color: darkMode ? "#FCA5A5" : "#991B1B",
              padding: "8px 10px",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div
            style={{
              margin: "10px 14px 0",
              backgroundColor: "rgba(126, 34, 206, 0.16)",
              border: "1px solid #A855F7",
              color: darkMode ? "#E9D5FF" : "#581C87",
              padding: "8px 10px",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 600,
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
          <div style={{ padding: "22px 18px", display: "grid", gap: "14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: `1px solid ${theme.border}` }}>
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                style={{
                  padding: "10px",
                  border: "none",
                  borderBottom: authTab === "login" ? "2px solid #A855F7" : "2px solid transparent",
                  background: "transparent",
                  color: authTab === "login" ? theme.text : theme.muted,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                style={{
                  padding: "10px",
                  border: "none",
                  borderBottom: authTab === "register" ? "2px solid #A855F7" : "2px solid transparent",
                  background: "transparent",
                  color: authTab === "register" ? theme.text : theme.muted,
                  fontWeight: 800,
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
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                  }}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña"
                  style={{
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    cursor: "pointer",
                  }}
                >
                  {loading ? "Entrando..." : "Entrar"}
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
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                  }}
                />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nombre visible"
                  style={{
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                  }}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  style={{
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                  }}
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña (8+ letras, 1 mayúscula, 1 número)"
                  style={{
                    padding: "11px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    cursor: "pointer",
                  }}
                >
                  {loading ? "Creando..." : "Crear perfil"}
                </button>
              </form>
            )}
          </div>
        )}

        {screen === "2fa" && (
          <form onSubmit={handleVerify2fa} style={{ padding: "22px 18px", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px" }}>
              Código 2FA para <strong>{pendingUser?.player_id}</strong>:
            </div>
            <input
              type="text"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="123456"
              style={{
                padding: "11px 12px",
                borderRadius: "10px",
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.inputBg,
                color: theme.text,
                fontSize: "16px",
                letterSpacing: "4px",
              }}
            />
            <button
              type="submit"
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
              Verificar
            </button>
          </form>
        )}

        {screen === "app" && notificationsOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 38,
              backgroundColor: theme.surface,
              padding: "16px",
              display: "grid",
              alignContent: "start",
              gap: "12px",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Notificaciones</strong>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>
            {notifications.length === 0 ? (
              <div style={{ fontSize: "13px", color: theme.muted }}>Sin notificaciones aún.</div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    if (n.actionType === "chat" && n.target) {
                      markPeerAsRead(n.target);
                      setActiveChatHandle(n.target);
                      setNavTab("home");
                    }
                  }}
                  style={{
                    padding: "10px",
                    borderRadius: "12px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.card,
                    color: theme.text,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                    <strong>{n.title}</strong>
                    <span style={{ color: theme.muted }}>{n.time}</span>
                  </div>
                  <div style={{ fontSize: "12px", color: theme.muted }}>{n.detail}</div>
                </button>
              ))
            )}
          </div>
        )}

        {screen === "app" && (
          <>
            <div style={{ padding: "12px 14px 82px", display: "grid", gap: "14px", flex: 1 }}>
              {navTab === "home" ? (
                activeChatHandle ? (
                  /* VISTA DE CONVERSACIÓN ESTILO INSTAGRAM */
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingBottom: "8px",
                        borderBottom: `1px solid ${theme.border}`,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatHandle(null)}
                          style={{
                            border: "none",
                            background: "transparent",
                            color: theme.text,
                            fontSize: "22px",
                            cursor: "pointer",
                            padding: "0 4px",
                          }}
                        >
                          ‹
                        </button>
                        <AvatarImage
                          src={directoryProfiles.find((p) => p.player_id === activeChatHandle)?.avatar_url || ""}
                          label={activeChatHandle}
                          size={38}
                        />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: "14px" }}>
                            {directoryProfiles.find((p) => p.player_id === activeChatHandle)?.display_name || activeChatHandle}
                          </div>
                          <div style={{ fontSize: "11px", color: theme.muted }}>
                            @{activeChatHandle} · Doble toque para ♥
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => syncDirectMessages(activeHandle)}
                        title="Actualizar mensajes"
                        style={{
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.elevated,
                          color: theme.text,
                          borderRadius: "8px",
                          padding: "5px 9px",
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        ↻
                      </button>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        minHeight: "340px",
                        maxHeight: "440px",
                        overflowY: "auto",
                        padding: "4px 2px",
                      }}
                    >
                      {(chatThreads[activeChatHandle] || []).length === 0 ? (
                        <div style={{ textAlign: "center", color: theme.muted, fontSize: "12px", paddingTop: "60px" }}>
                          Envía el primer mensaje a @{activeChatHandle}
                        </div>
                      ) : (
                        (chatThreads[activeChatHandle] || []).map((m) => (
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
                              {m.text}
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
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Mensaje para @${activeChatHandle}...`}
                        style={{
                          flex: 1,
                          padding: "11px 14px",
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
                          padding: "11px 16px",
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
                  /* BANDEJA DE MENSAJES TIPO INSTAGRAM */
                  <div style={{ display: "grid", gap: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <strong style={{ fontSize: "18px" }}>
                          {privateAccount ? "🔒 " : ""}
                          {activeHandle}
                        </strong>
                        <span style={{ fontSize: "12px", color: theme.muted }}>⌄</span>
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

                    {/* Fila superior de Notas / Historias */}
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

                    {/* Pestañas Principal | General | Solicitudes */}
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        borderBottom: `1px solid ${theme.border}`,
                      }}
                    >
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
                          {inboxTab === "requests" ? "Sin solicitudes" : "Bandeja vacía"}
                        </div>
                        <div style={{ fontSize: "12px", color: theme.muted }}>
                          Busca una cuenta en Buscar y abre su chat para escribirle.
                        </div>
                        <button
                          type="button"
                          onClick={() => setNavTab("search")}
                          style={{
                            padding: "8px 14px",
                            borderRadius: "10px",
                            border: "none",
                            backgroundColor: theme.accentPurple,
                            color: "#FFFFFF",
                            fontWeight: 700,
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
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
                            : "Toca para chatear";

                          return (
                            <button
                              key={handle}
                              type="button"
                              onClick={async () => {
                                markPeerAsRead(handle);
                                setActiveChatHandle(handle);
                                await syncDirectMessages(activeHandle);
                              }}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                padding: "10px",
                                borderRadius: "14px",
                                backgroundColor: isUnread ? theme.elevated : theme.card,
                                border: `1px solid ${isUnread ? "#9333EA" : theme.border}`,
                                color: theme.text,
                                textAlign: "left",
                                cursor: "pointer",
                              }}
                            >
                              <AvatarImage src={prof.avatar_url} label={prof.display_name || handle} size={48} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <span style={{ fontWeight: isUnread ? 900 : 700, fontSize: "14px" }}>
                                    {prof.display_name || handle}
                                  </span>
                                  <span style={{ fontSize: "11px", color: isUnread ? "#C084FC" : theme.muted }}>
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
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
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

                  {filteredDirectory.map((u) => (
                    <div
                      key={u.player_id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "10px",
                        borderRadius: "12px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.card,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={40} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "13px" }}>{u.display_name || u.player_id}</div>
                          <div style={{ fontSize: "11px", color: theme.muted }}>@{u.player_id}</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => handleFollowOrAddUser(u.player_id)}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: "none",
                            backgroundColor: "#4F46E5",
                            color: "#FFFFFF",
                            fontWeight: 700,
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          {myFollowingList.includes(u.player_id) ? "Siguiendo" : "Seguir"}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            markPeerAsRead(u.player_id);
                            setActiveChatHandle(u.player_id);
                            setNavTab("home");
                            await syncDirectMessages(activeHandle);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            fontWeight: 700,
                            fontSize: "11px",
                            cursor: "pointer",
                          }}
                        >
                          Chat
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : navTab === "create" ? (
                <form
                  onSubmit={handlePublishCapture}
                  style={{ display: "grid", gap: "12px", padding: "14px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                >
                  <div style={{ fontWeight: 800, fontSize: "14px" }}>Subir captura</div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && aiFilterEnabled && !isInGameScreenshot(f)) {
                        setErrorMsg("Solo se permiten capturas del juego.");
                        return;
                      }
                      setSelectedFile(f);
                    }}
                    style={{ fontSize: "12px" }}
                  />
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Descripción..."
                    style={{
                      padding: "10px",
                      borderRadius: "10px",
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                    }}
                  />
                  <button
                    type="submit"
                    disabled={loading || !selectedFile}
                    style={{
                      padding: "11px",
                      borderRadius: "10px",
                      border: "none",
                      backgroundColor: theme.accentPurple,
                      color: "#FFFFFF",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Publicar
                  </button>
                </form>
              ) : navTab === "profile" ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>@{activeHandle}</strong>
                    <GoldStarRow count={warningStars} max={5} size={16} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <AvatarImage src={avatarUrl} label={activeDisplayName} size={74} ring={true} />
                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800 }}>{myPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>posts</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800 }}>{myFollowersList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800 }}>{myFollowingList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px" }}>
                    {myPosts.map((p, idx) => (
                      <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                        {p.image_url && <img src={p.image_url} alt="Post" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                  <div style={{ fontWeight: 800, fontSize: "15px" }}>Consola de Comandos</div>
                  <form onSubmit={handleRunCommand} style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="text"
                      value={commandInput}
                      onChange={(e) => setCommandInput(e.target.value)}
                      placeholder="/ayuda, /dm usuario hola"
                      style={{
                        flex: 1,
                        padding: "9px",
                        borderRadius: "8px",
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.inputBg,
                        color: theme.text,
                        fontFamily: "monospace",
                        fontSize: "12px",
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: theme.accentPurple,
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Ejecutar
                    </button>
                  </form>
                  <div style={{ padding: "8px", borderRadius: "8px", backgroundColor: "#09090B", color: "#E9D5FF", fontFamily: "monospace", fontSize: "11px" }}>
                    {commandLogs.map((l, i) => (
                      <div key={i}>{l}</div>
                    ))}
                  </div>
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
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>

            <nav
              style={{
                position: "sticky",
                bottom: 0,
                backgroundColor: theme.surface,
                borderTop: `1px solid ${theme.border}`,
                display: "grid",
                gridTemplateColumns: "repeat(5, 1fr)",
                padding: "10px 6px",
                textAlign: "center",
              }}
            >
              {[
                { id: "home", label: "Inicio" },
                { id: "search", label: "Buscar" },
                { id: "create", label: "+ Subir" },
                { id: "profile", label: "Perfil" },
                { id: "settings", label: "Comandos" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveChatHandle(null);
                    setNavTab(item.id);
                  }}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: navTab === item.id ? theme.text : theme.muted,
                    fontWeight: navTab === item.id ? 900 : 600,
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </>
        )}
      </div>
    </main>
  );
}
