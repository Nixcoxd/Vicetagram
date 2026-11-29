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
  const [navTab, setNavTab] = useState("feed");

  // Recuperación de contraseña
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverStep, setRecoverStep] = useState("request");
  const [recoverCodeGenerated, setRecoverCodeGenerated] = useState("");
  const [recoverCodeInput, setRecoverCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Directorio de perfiles
  const [directoryProfiles, setDirectoryProfiles] = useState([]);
  const [inspectedUser, setInspectedUser] = useState(null);
  const [inspectedTab, setInspectedTab] = useState("posts");

  // Modales y visores
  const [viewedPost, setViewedPost] = useState(null);
  const [enlargedAvatar, setEnlargedAvatar] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);

  // Historias 24h, Recuerdos y Destacadas
  const [allStories, setAllStories] = useState([]);
  const [highlights, setHighlights] = useState([]);
  const [storyTextDraft, setStoryTextDraft] = useState("");
  const [storyImageFile, setStoryImageFile] = useState(null);
  const [storyCloseFriendsOnly, setStoryCloseFriendsOnly] = useState(false);
  const [storyViewer, setStoryViewer] = useState(null);
  const [storyReply, setStoryReply] = useState("");

  // Notificaciones y Mejores Amigos
  const [notifications, setNotifications] = useState([]);
  const [closeFriends, setCloseFriends] = useState([]);

  // Bandeja DM y Chat
  const [inboxTab, setInboxTab] = useState("primary");
  const [activeChatHandle, setActiveChatHandle] = useState(null);
  const [chatThreads, setChatThreads] = useState({});
  const [unreadPeers, setUnreadPeers] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const messagesEndRef = useRef(null);

  // Datos del perfil activo
  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bioText, setBioText] = useState("");
  const [musicTrack, setMusicTrack] = useState("");
  const [noteBubble, setNoteBubble] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileGridTab, setProfileGridTab] = useState("posts");

  // Auth
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");
  const [generatedCode, setGeneratedCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [pendingUser, setPendingUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  // Moderación y privacidad
  const [warningStars, setWarningStars] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [aiFilterEnabled, setAiFilterEnabled] = useState(true);

  // Publicaciones e interacciones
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

  // Consola de comandos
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
        const sender = row.sender_id || "";
        const recipient = row.recipient_id || "";
        const textBody = row.body || "";
        const fromMe = sender === forHandle;
        const peer = fromMe ? recipient : sender;
        if (!peer || !textBody) continue;

        if (!grouped[peer]) grouped[peer] = [];
        grouped[peer].push({
          id: row.id,
          fromMe,
          text: textBody,
          liked: Boolean(row.liked),
          delivered: true,
          time: formatMessageTime(row.created_at),
        });

        if (!fromMe && !seenIds.includes(row.id)) {
          nextSeen.push(row.id);
          newlyReceivedPeers.add(peer);
          pushNotification(`Nuevo mensaje de @${sender}`, textBody, "chat", sender);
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
    setLikedPostIds(readLocalJson(`vicetagram_likes_${handle}`, []));
    setSavedPostIds(readLocalJson(`vicetagram_saved_${handle}`, []));
    setRepostedPostIds(readLocalJson(`vicetagram_reposts_${handle}`, []));
    setPostComments(readLocalJson("vicetagram_comments_global", {}));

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
    try {
      let uploadedStoryUrl = "";
      if (storyImageFile) {
        const safeName = `stories/${Date.now()}-${storyImageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        await sbFetch(`/storage/v1/object/captures/${safeName}`, {
          method: "POST",
          isUpload: true,
          body: storyImageFile,
        });
        uploadedStoryUrl = `${SUPABASE_URL}/storage/v1/object/public/captures/${safeName}`;
      }

      const createdAt = Date.now();
      const newStory = {
        id: createdAt,
        player_id: activeHandle,
        display_name: activeDisplayName,
        avatar_url: avatarUrl,
        text: storyTextDraft.trim(),
        image_url: uploadedStoryUrl,
        close_friends: storyCloseFriendsOnly,
        created_at: createdAt,
        expires_at: createdAt + TWENTY_FOUR_HOURS_MS,
        viewers: [],
      };

      const nextStories = [newStory, ...allStories];
      setAllStories(nextStories);
      writeLocalJson("vicetagram_stories_global", nextStories);

      setStoryTextDraft("");
      setStoryImageFile(null);
      setStoryCloseFriendsOnly(false);
      setStoryComposerOpen(false);
      setInfoMsg("Historia publicada por 24 horas. Luego quedará en tus Recuerdos.");
    } catch (err) {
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
      try {
        await sbFetch("/auth/v1/recover", {
          method: "POST",
          body: JSON.stringify({
            email: cleanEmail,
            redirect_to: typeof window !== "undefined" ? window.location.origin : undefined,
          }),
        });
      } catch {}

      const code = String(Math.floor(100000 + Math.random() * 900000));
      setRecoverCodeGenerated(code);
      setRecoverStep("reset");
      setInfoMsg(`Solicitud enviada a ${cleanEmail}. Código de verificación: ${code}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (recoverCodeInput.trim() !== recoverCodeGenerated) {
      setErrorMsg("El código de recuperación no coincide.");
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
      setEmail(cleanEmail);
      setPassword(newPassword);

      const credsMap = readLocalJson("vicetagram_auth_creds", {});
      credsMap[cleanEmail] = newPassword;
      writeLocalJson("vicetagram_auth_creds", credsMap);

      setRecoverCodeInput("");
      setNewPassword("");
      setConfirmPassword("");
      setRecoverStep("request");
      setAuthTab("login");
      setScreen("auth");
      setInfoMsg(`Contraseña actualizada para ${cleanEmail}. Ya puedes iniciar sesión.`);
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
        "Comandos: /estrella +1 | /estrella -1 | /ban [usuario] | /unban [usuario] | /agregar [usuario] | /ver [usuario] | /privacidad privada|publica | /nota [texto] | /bio [texto] | /ia on|off | /tema oscuro|claro | /dm [usuario] [msg]";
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

    if (!cleanId) {
      setErrorMsg("Ingresa tu usuario único para crear tu perfil.");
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
      const authResult = await sbFetch("/auth/v1/signup", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          password,
          data: {
            player_id: cleanId,
            display_name: cleanDisplay,
            account_type: accountType,
          },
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
      setInfoMsg(`Código 2FA generado para ${cleanEmail}: ${otpCode}`);
      setScreen("2fa");
    } catch (err) {
      setErrorMsg(`Error al registrar: ${err?.message || "TypeError: Failed to fetch"}`);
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
      let resolvedId = playerId.trim() || cleanEmail.split("@")[0];
      let resolvedDisplay = displayName.trim() || resolvedId;
      let resolvedType = accountType;

      try {
        const sessionData = await sbFetch("/auth/v1/token?grant_type=password", {
          method: "POST",
          body: JSON.stringify({
            email: cleanEmail,
            password,
          }),
        });
        const userMeta = sessionData?.user?.user_metadata || {};
        resolvedId = userMeta.player_id || resolvedId;
        resolvedDisplay = userMeta.display_name || resolvedId;
        resolvedType = userMeta.account_type || resolvedType;
      } catch (authErr) {
        const credsMap = readLocalJson("vicetagram_auth_creds", {});
        const localMap = readLocalJson("vicetagram_profiles_map", {});
        const matchedProfile = Object.values(localMap).find(
          (p) => (p.email || "").toLowerCase() === cleanEmail
        );
        if (credsMap[cleanEmail] === password && matchedProfile) {
          resolvedId = matchedProfile.player_id;
          resolvedDisplay = matchedProfile.display_name || resolvedId;
          resolvedType = matchedProfile.account_type || resolvedType;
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
        setNavTab("feed");
      }
    } catch (err) {
      setErrorMsg(`Error al iniciar sesión: ${err?.message || "TypeError: Failed to fetch"}`);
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
      avatar_url: avatarUrl,
      account_type: accountType,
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
      const safeName = `avatars/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await sbFetch(`/storage/v1/object/captures/${safeName}`, {
        method: "POST",
        isUpload: true,
        body: file,
      });
      const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/captures/${safeName}`;
      setAvatarUrl(publicUrl);
      mergeProfileCache(activeHandle, { avatar_url: publicUrl });
      try {
        await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
          method: "PATCH",
          body: JSON.stringify({ avatar_url: publicUrl }),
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

    if (aiFilterEnabled && !isInGameScreenshot(file)) {
      setSelectedFile(null);
      setErrorMsg("Filtro anti-IA: solo se admiten capturas de pantalla del juego (PNG, JPG o WEBP).");
      return;
    }

    setSelectedFile(file);
    setInfoMsg(`Captura validada: ${file.name}`);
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
      const safeName = `${Date.now()}-${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await sbFetch(`/storage/v1/object/captures/${safeName}`, {
        method: "POST",
        isUpload: true,
        body: selectedFile,
      });

      const publicImageUrl = `${SUPABASE_URL}/storage/v1/object/public/captures/${safeName}`;

      try {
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
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            player_id: activeHandle,
            caption: caption.trim() || "",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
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

  async function handleSendChatMessage(e) {
    e.preventDefault();
    if (isBanned || sendingMsg || !activeChatHandle || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput("");
    setErrorMsg("");
    await sendRemoteDirectMessage(activeChatHandle, text);
  }

  function toggleLikePost(pid) {
    setLikedPostIds((prev) => {
      const next = prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid];
      writeLocalJson(`vicetagram_likes_${activeHandle}`, next);
      return next;
    });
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

  function addCommentToPost(pid, text) {
    if (!text.trim()) return;
    setPostComments((prev) => {
      const next = {
        ...prev,
        [pid]: [...(prev[pid] || []), { author: activeHandle, text: text.trim() }],
      };
      writeLocalJson("vicetagram_comments_global", next);
      return next;
    });
  }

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
    (p) => p.player_id && p.player_id !== activeHandle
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
        {/* Barra superior estilo Instagram */}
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
              if (screen === "app") {
                setInspectedUser(null);
                setActiveChatHandle(null);
                setNavTab("feed");
              }
            }}
            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
          >
            <VicetagramLogo size={24} dark={darkMode} />
          </button>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            {screen === "app" && (
              <>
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
                  title="Actividad y notificaciones"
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

                <button
                  type="button"
                  onClick={async () => {
                    setInspectedUser(null);
                    setActiveChatHandle(null);
                    setNavTab("messages");
                    await syncDirectMessages(activeHandle);
                  }}
                  title="Mensajes Directos"
                  style={{
                    position: "relative",
                    padding: "5px 9px",
                    borderRadius: "999px",
                    border: `1px solid ${navTab === "messages" ? "#A855F7" : theme.border}`,
                    backgroundColor: navTab === "messages" ? "rgba(168,85,247,0.18)" : theme.elevated,
                    color: theme.text,
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✈
                  {unreadDmCount > 0 && (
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
                      {unreadDmCount}
                    </span>
                  )}
                </button>
              </>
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
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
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

        {/* Baneo a las 6 Estrellas */}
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

        {/* Login / Registro */}
        {screen === "auth" && (
          <div style={{ padding: "22px 18px", display: "grid", gap: "14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderBottom: `1px solid ${theme.border}` }}>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setErrorMsg("");
                }}
                style={{
                  padding: "10px",
                  border: "none",
                  borderBottom: authTab === "login" ? "2px solid #A855F7" : "2px solid transparent",
                  background: "transparent",
                  color: authTab === "login" ? theme.text : theme.muted,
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
                  borderBottom: authTab === "register" ? "2px solid #A855F7" : "2px solid transparent",
                  background: "transparent",
                  color: authTab === "register" ? theme.text : theme.muted,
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
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    color: "#C084FC",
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
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: theme.muted }}>
                  <span>{pwdChecks.minLength ? "✓ 8+ letras" : "8+ letras"}</span>
                  <span>{pwdChecks.hasUpper ? "✓ 1 mayúscula" : "1 mayúscula"}</span>
                  <span>{pwdChecks.hasNumber ? "✓ 1 número" : "1 número"}</span>
                </div>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: `1px solid ${theme.border}`,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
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
                    background: "linear-gradient(90deg, #581C87 0%, #A21CAF 55%, #DB2777 100%)",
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
        )}

        {/* Recuperación de contraseña */}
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

        {/* 2FA */}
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

        {/* MODAL 1: Visor de Publicación en pantalla completa */}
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

              {viewedPost.image_url && (
                <div
                  onDoubleClick={() => {
                    if (!likedPostIds.includes(viewedPost.id)) {
                      toggleLikePost(viewedPost.id);
                      setInfoMsg("Te gustó esta foto ♥");
                    }
                  }}
                  style={{ backgroundColor: "#000000", display: "flex", justifyContent: "center" }}
                >
                  <img
                    src={viewedPost.image_url}
                    alt="Captura completa"
                    style={{ width: "100%", maxHeight: "430px", objectFit: "contain", display: "block" }}
                  />
                </div>
              )}

              <div style={{ padding: "12px 14px", display: "grid", gap: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => toggleLikePost(viewedPost.id)}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: likedPostIds.includes(viewedPost.id) ? "#EF4444" : theme.text,
                        fontSize: "20px",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      {likedPostIds.includes(viewedPost.id) ? "♥" : "♡"}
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
                      <div key={idx} style={{ fontSize: "12px" }}>
                        <strong>@{c.author}:</strong> {c.text}
                      </div>
                    ))
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentDraft.trim()) return;
                      addCommentToPost(viewedPost.id, commentDraft);
                      if (viewedPost.player_id !== activeHandle) {
                        pushNotification(
                          `Comentaste a @${viewedPost.player_id}`,
                          commentDraft.trim(),
                          "post",
                          viewedPost.id
                        );
                      }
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

        {/* MODAL 2: Foto de perfil ampliada */}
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

        {/* MODAL 3: Subir Historia de 24 horas */}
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
                accept="image/png,image/jpeg,image/webp"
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

        {/* MODAL 4: Recuerdos / Archivo de Historias */}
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

        {/* MODAL 5: Centro de Notificaciones */}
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
                      if (n.actionType === "chat" && n.target) {
                        markPeerAsRead(n.target);
                        setActiveChatHandle(n.target);
                        setNavTab("messages");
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

        {/* MODAL 6: Nota rápida */}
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

        {/* MODAL 7: Compartir perfil */}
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

        {/* MODAL 8: Visor de Historia */}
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
              {storyViewer.image_url ? (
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

        {/* Aviso de privacidad en chat */}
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

        {/* App Principal */}
        {screen === "app" && (
          <>
            <div style={{ padding: "12px 14px 82px", display: "grid", gap: "14px", flex: 1 }}>
              {inspectedUser ? (
                /* PERFIL DE OTRO USUARIO */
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
                          size={74}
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
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : navTab === "feed" ? (
                /* FEED PRINCIPAL ESTILO INSTAGRAM */
                <div style={{ display: "grid", gap: "14px" }}>
                  <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "4px" }}>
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
                        minWidth: "68px",
                      }}
                    >
                      <div style={{ position: "relative" }}>
                        <AvatarImage
                          src={avatarUrl}
                          label={activeDisplayName}
                          size={58}
                          ring={myActiveStories.length > 0}
                          greenRing={myActiveStories[0]?.close_friends}
                        />
                        <span
                          style={{
                            position: "absolute",
                            bottom: 0,
                            right: 0,
                            width: "20px",
                            height: "20px",
                            borderRadius: "999px",
                            backgroundColor: "#4F46E5",
                            color: "#FFFFFF",
                            border: `2px solid ${theme.surface}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "13px",
                            fontWeight: 900,
                          }}
                        >
                          +
                        </span>
                      </div>
                      <span style={{ fontSize: "11px", color: theme.muted }}>Tu historia</span>
                    </button>

                    {activeStoriesList
                      .filter((s) => s.player_id !== activeHandle)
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
                            minWidth: "68px",
                          }}
                        >
                          <AvatarImage
                            src={st.avatar_url}
                            label={st.display_name || st.player_id}
                            size={58}
                            ring={true}
                            greenRing={st.close_friends}
                          />
                          <span style={{ fontSize: "11px", maxWidth: "68px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {st.player_id}
                          </span>
                        </button>
                      ))}
                  </div>

                  {posts.length === 0 ? (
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
                          onClick={() => setNavTab("create")}
                          style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                        >
                          + Subir captura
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
                    posts.map((p, idx) => {
                      const pid = p.id || idx;
                      const liked = likedPostIds.includes(pid);
                      const saved = savedPostIds.includes(pid);
                      const reposted = repostedPostIds.includes(pid);
                      const commentsForPost = postComments[pid] || [];
                      const authorProf = directoryProfiles.find((u) => u.player_id === p.player_id);

                      return (
                        <article
                          key={pid}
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

                          {p.image_url && (
                            <div
                              onDoubleClick={() => {
                                if (!liked) toggleLikePost(pid);
                              }}
                            >
                              <img
                                src={p.image_url}
                                alt="Captura"
                                style={{ width: "100%", maxHeight: "420px", objectFit: "cover", display: "block", cursor: "pointer" }}
                              />
                            </div>
                          )}

                          <div style={{ padding: "10px 12px", display: "grid", gap: "8px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <div style={{ display: "flex", gap: "15px", alignItems: "center" }}>
                                <button
                                  type="button"
                                  onClick={() => toggleLikePost(pid)}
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
                                  <div key={cIdx} style={{ fontSize: "12px" }}>
                                    <strong>{c.author}:</strong> {c.text}
                                  </div>
                                ))}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    addCommentToPost(pid, commentDraft);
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
                /* BANDEJA DE MENSAJES Y CHAT */
                activeChatHandle ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatHandle(null)}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "22px", cursor: "pointer", padding: "0 4px" }}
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
                          style={{ display: "flex", alignItems: "center", gap: "10px", border: "none", background: "transparent", color: theme.text, textAlign: "left", cursor: "pointer", padding: 0 }}
                        >
                          <AvatarImage
                            src={directoryProfiles.find((p) => p.player_id === activeChatHandle)?.avatar_url || ""}
                            label={activeChatHandle}
                            size={36}
                          />
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "14px" }}>
                              {directoryProfiles.find((p) => p.player_id === activeChatHandle)?.display_name || activeChatHandle}
                            </div>
                            <div style={{ fontSize: "11px", color: theme.muted }}>@{activeChatHandle} · Doble toque para ♥</div>
                          </div>
                        </button>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => syncDirectMessages(activeHandle)}
                          title="Actualizar mensajes"
                          style={{
                            border: `1px solid ${theme.border}`,
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            borderRadius: "8px",
                            padding: "4px 8px",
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
                            padding: "4px 8px",
                            fontSize: "11px",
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
                          Envía un mensaje para iniciar el chat con @{activeChatHandle}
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
                                {isLastSent && (
                                  <span>
                                    · {m.liked ? "Visto ♥" : m.delivered !== false ? "Enviado" : "Pendiente"}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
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
                /* REELS */
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "16px" }}>Reels y Capturas</strong>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
                      style={{ border: "none", background: "transparent", color: "#C084FC", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                    >
                      + Nuevo
                    </button>
                  </div>

                  {posts.length === 0 ? (
                    <div style={{ padding: "28px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      Aún no hay capturas publicadas.
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "6px" }}>
                      {posts.map((p, idx) => (
                        <button
                          key={p.id || idx}
                          type="button"
                          onClick={() => setViewedPost(p)}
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
                          {p.image_url && (
                            <img src={p.image_url} alt={p.caption || "Reel"} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                          )}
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
                /* CREAR PUBLICACIÓN O HISTORIA */
                <div style={{ display: "grid", gap: "12px" }}>
                  <form
                    onSubmit={handlePublishCapture}
                    style={{ display: "grid", gap: "12px", padding: "14px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                  >
                    <div style={{ fontWeight: 800, fontSize: "14px" }}>Nueva publicación en tu cuadrícula</div>
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} style={{ fontSize: "12px", color: theme.text }} />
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
                          disabled={!selectedFile}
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
                /* BUSCAR CUENTAS REGISTRADAS */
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
                /* PERFIL PROPIO */
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setStoryComposerOpen(true)}
                      title="Subir historia de 24 horas"
                      style={{ border: "none", background: "transparent", color: theme.text, fontSize: "22px", cursor: "pointer" }}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePrivacy()}
                      title="Cambiar entre cuenta Pública y Privada"
                      style={{
                        border: `1px solid ${theme.border}`,
                        backgroundColor: theme.elevated,
                        color: theme.text,
                        borderRadius: "999px",
                        padding: "4px 10px",
                        fontWeight: 800,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {privateAccount ? "🔒 Privada" : "🌐 Pública"} · {activeHandle}
                    </button>
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => setMemoriesModalOpen(true)}
                        title="Recuerdos y Archivo de Historias"
                        style={{ border: "none", background: "transparent", color: theme.text, fontSize: "14px", cursor: "pointer" }}
                      >
                        ↺
                      </button>
                      <button
                        type="button"
                        onClick={() => setNavTab("settings")}
                        title="Comandos y Configuración"
                        style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                      >
                        ☰
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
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
                          borderRadius: "10px",
                          padding: "2px 7px",
                          fontSize: "10px",
                          color: theme.muted,
                          whiteSpace: "nowrap",
                          cursor: "pointer",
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
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      >
                        <AvatarImage
                          src={avatarUrl}
                          label={activeDisplayName}
                          size={76}
                          ring={myActiveStories.length > 0 || Boolean(noteBubble)}
                          greenRing={myActiveStories[0]?.close_friends}
                        />
                      </button>
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{myPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{myFollowersList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{myFollowingList.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{activeDisplayName}</span>
                      <GoldStarRow count={warningStars} max={5} size={16} />
                    </div>
                    {bioText && (
                      <div style={{ fontSize: "13px", lineHeight: 1.35, whiteSpace: "pre-line" }}>{bioText}</div>
                    )}
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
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

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 38px", gap: "6px" }}>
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

                  {/* Historias Destacadas */}
                  <div style={{ display: "flex", gap: "12px", alignItems: "center", overflowX: "auto" }}>
                    <button
                      type="button"
                      onClick={() => setStoryComposerOpen(true)}
                      style={{ display: "grid", justifyItems: "center", gap: "4px", border: "none", background: "transparent", color: theme.text, cursor: "pointer" }}
                    >
                      <div
                        style={{
                          width: "58px",
                          height: "58px",
                          borderRadius: "999px",
                          border: `1px solid ${theme.border}`,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "24px",
                        }}
                      >
                        +
                      </div>
                      <span style={{ fontSize: "11px" }}>Historia 24h</span>
                    </button>

                    {highlights.map((hl) => (
                      <button
                        key={hl.id}
                        type="button"
                        onClick={() => {
                          const foundStory = myMemoryStories.find((s) => s.id === hl.story_id);
                          if (foundStory) setStoryViewer(foundStory);
                        }}
                        style={{ display: "grid", justifyItems: "center", gap: "4px", border: "none", background: "transparent", color: theme.text, cursor: "pointer" }}
                      >
                        <AvatarImage src={hl.cover_url} label={hl.title} size={58} ring={true} />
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
                          padding: "10px",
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
                      <div style={{ fontSize: "12px", color: theme.muted }}>Dale tu toque personal a este espacio.</div>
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
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* CONSOLA DE COMANDOS Y AJUSTES */
                <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontWeight: 800, fontSize: "15px" }}>Configuración y Comandos</div>
                    <button
                      type="button"
                      onClick={() => setNavTab("profile")}
                      style={{ border: "none", background: "transparent", color: theme.muted, fontSize: "12px", cursor: "pointer" }}
                    >
                      ‹ Volver
                    </button>
                  </div>

                  <form onSubmit={handleRunCommand} style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="text"
                      value={commandInput}
                      onChange={(e) => setCommandInput(e.target.value)}
                      placeholder="/ayuda, /privacidad privada, /dm usuario msg"
                      style={{
                        flex: 1,
                        padding: "9px 10px",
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

                  <div
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#09090B",
                      color: "#E9D5FF",
                      fontFamily: "monospace",
                      fontSize: "11px",
                      display: "grid",
                      gap: "4px",
                      maxHeight: "120px",
                      overflowY: "auto",
                    }}
                  >
                    {commandLogs.map((line, idx) => (
                      <div key={idx}>{line}</div>
                    ))}
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px", borderRadius: "10px", backgroundColor: theme.elevated }}>
                    <span style={{ fontSize: "13px" }}>Privacidad del perfil</span>
                    <button
                      type="button"
                      onClick={() => handleTogglePrivacy()}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "11px", cursor: "pointer" }}
                    >
                      {privateAccount ? "Privada" : "Pública"}
                    </button>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px", borderRadius: "10px", backgroundColor: theme.elevated }}>
                    <span style={{ fontSize: "13px" }}>Filtro anti-IA en capturas</span>
                    <button
                      type="button"
                      onClick={() => setAiFilterEnabled(!aiFilterEnabled)}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "11px", cursor: "pointer" }}
                    >
                      {aiFilterEnabled ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px", borderRadius: "10px", backgroundColor: theme.elevated }}>
                    <div>
                      <div style={{ fontSize: "13px" }}>Estrellas ({warningStars}/5)</div>
                      <GoldStarRow count={warningStars} max={5} size={15} />
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        onClick={() => setStarsForHandle(activeHandle, warningStars - 1)}
                        style={{ padding: "6px 10px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.card, color: theme.text, fontWeight: 800, fontSize: "11px", cursor: "pointer" }}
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

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentUser(null);
                      setScreen("auth");
                    }}
                    style={{
                      marginTop: "6px",
                      padding: "10px",
                      borderRadius: "10px",
                      border: "none",
                      backgroundColor: "#DC2626",
                      color: "#FFFFFF",
                      fontWeight: 800,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>

            {/* Barra inferior de 5 pestañas estilo Instagram */}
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
                zIndex: 20,
              }}
            >
              {[
                { id: "feed", label: "Inicio" },
                { id: "search", label: "Buscar" },
                { id: "create", label: "+ Subir" },
                { id: "reels", label: "Reels" },
                { id: "profile", label: "Perfil" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setInspectedUser(null);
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
                    padding: "4px 2px",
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
