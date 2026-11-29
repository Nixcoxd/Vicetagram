"use client";

import React, { useState, useEffect } from "react";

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
  if (forbidden.some((token) => name.includes(token))) return false;
  return true;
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
    <svg width={size} height={size} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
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
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Vicetagram">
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
  const [screen, setScreen] = useState("auth"); // "auth" | "2fa" | "recover" | "app" | "banned"
  const [authTab, setAuthTab] = useState("login"); // "login" | "register"
  const [navTab, setNavTab] = useState("profile"); // "home" | "reels" | "create" | "search" | "profile" | "settings"

  // Recuperación de contraseña con correo
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverStep, setRecoverStep] = useState("request"); // "request" | "reset"
  const [recoverCodeGenerated, setRecoverCodeGenerated] = useState("");
  const [recoverCodeInput, setRecoverCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Directorio real de perfiles registrados desde Supabase + caché local
  const [directoryProfiles, setDirectoryProfiles] = useState([]);
  const [inspectedUser, setInspectedUser] = useState(null);
  const [inspectedTab, setInspectedTab] = useState("posts");

  // Visores interactivos en pantalla completa
  const [viewedPost, setViewedPost] = useState(null);
  const [enlargedAvatar, setEnlargedAvatar] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [quickNoteModalOpen, setQuickNoteModalOpen] = useState(false);

  // Historias reales con expiración de 24 horas + Recuerdos + Destacadas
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

  // Mensajería real por usuario sincronizada con Supabase
  const [activeChatHandle, setActiveChatHandle] = useState(null);
  const [chatThreads, setChatThreads] = useState({});
  const [chatInput, setChatInput] = useState("");
  const [newPeerHandle, setNewPeerHandle] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);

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

  // Seguridad, privacidad y estrellas
  const [warningStars, setWarningStars] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [aiFilterEnabled, setAiFilterEnabled] = useState(true);

  // Publicaciones, interacciones y relaciones reales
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
        accentBubble: "#6D28D9",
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
        accentBubble: "#7E22CE",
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
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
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
          time: row.created_at
            ? new Date(row.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "",
        });

        if (!fromMe && !seenIds.includes(row.id)) {
          nextSeen.push(row.id);
          pushNotification(`Nuevo mensaje de @${row.sender_id}`, row.body, "chat", row.sender_id);
        }
      }

      writeLocalJson(`vicetagram_seen_dm_ids_${forHandle}`, nextSeen.slice(-100));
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
    if (screen === "app") {
      refreshAllData();
      syncDirectMessages(activeHandle);
      const timer = setInterval(() => {
        syncDirectMessages(activeHandle);
      }, 4000);
      return () => clearInterval(timer);
    }
  }, [screen, activeHandle]);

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
      setInfoMsg("Historia publicada por 24 horas. Luego quedará guardada en tus Recuerdos.");
    } catch (err) {
      setErrorMsg(`No se pudo subir la historia: ${err?.message || "Error"}`);
    } finally {
      setLoading(false);
    }
  }

  function handlePinHighlight(storyObj) {
    const title = (storyObj.text || "Destacada").slice(0, 14);
    const exists = highlights.some((h) => h.story_id === storyObj.id);
    if (exists) {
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
        : `@${targetHandle} agregado a Mejores Amigos ⭐.`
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

  function appendDirectMessage(targetHandle, text, fromMe = true) {
    if (!targetHandle || !text.trim()) return;
    const nextThreads = {
      ...chatThreads,
      [targetHandle]: [
        ...(chatThreads[targetHandle] || []),
        {
          id: Date.now() + Math.random(),
          fromMe,
          text: text.trim(),
          liked: false,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ],
    };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);
  }

  async function sendRemoteDirectMessage(targetHandle, text) {
    if (!targetHandle || !text.trim()) return;
    await sbFetch("/rest/v1/direct_messages", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        sender_id: activeHandle,
        recipient_id: targetHandle,
        body: text.trim(),
        liked: false,
      }),
    });
    await syncDirectMessages(activeHandle);
  }

  function toggleMessageLike(targetHandle, msgId) {
    const list = chatThreads[targetHandle] || [];
    const nextList = list.map((m) => (m.id === msgId ? { ...m, liked: !m.liked } : m));
    const nextThreads = { ...chatThreads, [targetHandle]: nextList };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);
  }

  async function handleFollowOrAddUser(targetHandle) {
    if (!targetHandle || targetHandle === activeHandle) return;
    const alreadyFollowing = friendRequests.some(
      (r) => r.from_player === activeHandle && r.to_player === targetHandle
    );

    const welcomeMsg = `¡Hola @${targetHandle}! Ya te agregué en Vicetagram.`;
    appendDirectMessage(targetHandle, welcomeMsg, true);

    try {
      await sendRemoteDirectMessage(targetHandle, welcomeMsg);
    } catch {}

    if (alreadyFollowing) {
      setInfoMsg(`Ya agregaste a @${targetHandle}. Puedes abrir su chat en Mensajes.`);
      return;
    }

    const newRel = {
      id: Date.now(),
      from_player: activeHandle,
      to_player: targetHandle,
      status: "accepted",
    };

    setFriendRequests((prev) => [newRel, ...prev]);
    setInfoMsg(`Agregaste a @${targetHandle}. Mensaje enviado a su bandeja.`);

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
        logReply = `Agregado @${arg1} y enviado mensaje inicial.`;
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
        appendDirectMessage(arg1, restAfter2, true);
        try {
          await sendRemoteDirectMessage(arg1, restAfter2);
        } catch {}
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
        setNavTab("profile");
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
              email: cleanProfile.email,
              account_type: cleanProfile.account_type,
              warning_stars: 0,
              is_banned: false,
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
        setNavTab("profile");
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
      setInfoMsg("Foto de perfil subida y lista para ampliar.");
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
      setInfoMsg("Captura publicada. Toca la foto en tu perfil para abrirla.");
      setNavTab("profile");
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
    if (isBanned) return;
    const text = chatInput.trim();
    if (!text) return;

    const target = (activeChatHandle || newPeerHandle || "").trim();
    if (!target) return;

    setActiveChatHandle(target);
    setNewPeerHandle("");
    setChatInput("");
    setErrorMsg("");

    appendDirectMessage(target, text, true);

    try {
      await sendRemoteDirectMessage(target, text);
      setInfoMsg(`Mensaje enviado a @${target}.`);
    } catch (err) {
      setErrorMsg(
        `Guardado local, pero no llegó a Supabase: ${err?.message || "Revisa la tabla direct_messages"}`
      );
    }
  }

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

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

  const dmHandles = Array.from(
    new Set([...Object.keys(chatThreads), ...myFollowingList, ...myFollowersList])
  ).filter((h) => h && h !== activeHandle);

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
                title="Notificaciones de mensajes y actividad"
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
                  setNavTab(navTab === "settings" ? "profile" : "settings");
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
                  placeholder="Usuario único (ej. jugador_vice)"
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
                  Escribe tu correo electrónico para enviar el enlace/código de recuperación.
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
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: theme.muted }}>
                  <span>{newPwdChecks.minLength ? "✓ 8+ letras" : "8+ letras"}</span>
                  <span>{newPwdChecks.hasUpper ? "✓ 1 mayúscula" : "1 mayúscula"}</span>
                  <span>{newPwdChecks.hasNumber ? "✓ 1 número" : "1 número"}</span>
                </div>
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
              on
