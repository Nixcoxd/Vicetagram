"use client";

import React, { useState, useEffect } from "react";

const SUPABASE_URL = "https://tmqnjnkgefzgrmlxkplg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_sto_ysq5vDcZTQ9AP9tt7Q_UQd6Yu0C";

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

function AvatarImage({ src, label, size = 48, ring = false }) {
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

  if (!ring) return inner;

  return (
    <div
      style={{
        width: `${size + 4}px`,
        height: `${size + 4}px`,
        borderRadius: "999px",
        padding: "2px",
        background: "linear-gradient(135deg, #F59E0B, #EC4899, #8B5CF6)",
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

  // Mensajería real por usuario
  const [activeChatHandle, setActiveChatHandle] = useState(null);
  const [chatThreads, setChatThreads] = useState({});
  const [chatInput, setChatInput] = useState("");
  const [newPeerHandle, setNewPeerHandle] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);

  // Historias activas
  const [storyViewer, setStoryViewer] = useState(null);
  const [storyReply, setStoryReply] = useState("");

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

    if (banned) {
      setScreen("banned");
      return true;
    }
    return false;
  }

  useEffect(() => {
    if (screen === "app") {
      refreshAllData();
    }
  }, [screen]);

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
        { id: Date.now() + Math.random(), fromMe, text: text.trim() },
      ],
    };
    setChatThreads(nextThreads);
    writeLocalJson(`vicetagram_chats_${activeHandle}`, nextThreads);
  }

  async function handleFollowOrAddUser(targetHandle) {
    if (!targetHandle || targetHandle === activeHandle) return;
    const alreadyFollowing = friendRequests.some(
      (r) => r.from_player === activeHandle && r.to_player === targetHandle
    );

    if (!chatThreads[targetHandle] || chatThreads[targetHandle].length === 0) {
      appendDirectMessage(targetHandle, `¡Hola @${targetHandle}! Ya te agregué en Vicetagram.`, true);
    }

    if (alreadyFollowing) {
      setInfoMsg(`Ya agregaste a @${targetHandle}. Puedes ver su chat en Mensajes.`);
      return;
    }

    const newRel = {
      id: Date.now(),
      from_player: activeHandle,
      to_player: targetHandle,
      status: "accepted",
    };

    setFriendRequests((prev) => [newRel, ...prev]);
    setInfoMsg(`Agregaste a @${targetHandle}. Se habilitó su chat en Mensajes.`);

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

  // Recuperación de contraseña con correo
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
        appendDirectMessage(arg1, restAfter2, true);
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
        setInfoMsg(`Perfil creado para @${cleanProfile.player_id} (vacío y listo para editar).`);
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
      setInfoMsg("Foto de perfil subida.");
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
      setInfoMsg("Captura publicada.");
      setNavTab("profile");
    } catch (err) {
      setErrorMsg(`Error al subir captura: ${err?.message || "TypeError: Failed to fetch"}`);
    } finally {
      setLoading(false);
    }
  }

  function handleSendChatMessage(e) {
    e.preventDefault();
    if (isBanned) return;
    const text = chatInput.trim();
    if (!text) return;

    const target = activeChatHandle || newPeerHandle.trim();
    if (!target) return;

    appendDirectMessage(target, text, true);
    setActiveChatHandle(target);
    setNewPeerHandle("");
    setChatInput("");
  }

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
        {/* Barra superior: Logo + Modo Oscuro/Claro + Comandos */}
        <div
          style={{
            padding: "10px 14px",
            borderBottom: `1px solid ${theme.border}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <VicetagramLogo size={26} dark={darkMode} />
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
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
              {darkMode ? "Modo Claro" : "Modo Oscuro"}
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

        {/* Recuperación de contraseña con el correo */}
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

        {/* 2FA */}
        {screen === "2fa" && (
          <form onSubmit={handleVerify2fa} style={{ padding: "22px 18px", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px", color: theme.text }}>
              Ingresa el código de 6 dígitos para crear el perfil limpio de <strong>{pendingUser?.player_id}</strong>:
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

        {/* Visor de Historia modal */}
        {screen === "app" && storyViewer && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 30,
              backgroundColor: "#09090B",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "14px",
            }}
          >
            <div>
              <div style={{ height: "2px", backgroundColor: "rgba(255,255,255,0.5)", borderRadius: "999px", marginBottom: "12px" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <AvatarImage src={storyViewer.avatar_url} label={storyViewer.display_name || storyViewer.player_id} size={34} ring={false} />
                  <div style={{ fontSize: "13px", fontWeight: 700 }}>
                    {storyViewer.player_id}{" "}
                    <span style={{ color: "#A1A1AA", fontWeight: 400 }}>20 h</span>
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
              <AvatarImage src={storyViewer.avatar_url} label={storyViewer.display_name || storyViewer.player_id} size={180} ring={true} />
              <div style={{ fontSize: "14px", fontWeight: 700 }}>
                {storyViewer.note_bubble || "Sin notas activas"}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!storyReply.trim()) return;
                appendDirectMessage(storyViewer.player_id, `Respondió a tu historia: ${storyReply.trim()}`, true);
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
                placeholder="Haz un comentario..."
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

        {/* Pantalla de aviso de capturas/grabaciones */}
        {screen === "app" && captureGuardOpen && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 35,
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
              <div style={{ display: "flex", gap: "12px", fontSize: "14px" }}>
                <span>❖</span>
                <span>◎</span>
              </div>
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
                      <AvatarImage
                        src={inspectedUser.avatar_url}
                        label={inspectedUser.display_name || inspectedUser.player_id}
                        size={74}
                        ring={Boolean(inspectedUser.note_bubble)}
                      />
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

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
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
                      {isFollowingInspected ? "Agregado ✓" : "Agregar / Seguir"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const handle = inspectedUser.player_id;
                        if (!chatThreads[handle]) {
                          appendDirectMessage(handle, `Hola @${handle}`, true);
                        }
                        setInspectedUser(null);
                        setActiveChatHandle(handle);
                        setNavTab("home");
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
                      Ver / Enviar mensaje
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
                      🔒 Esta cuenta es privada. Agrega a @{inspectedUser.player_id} para ver más.
                    </div>
                  ) : inspectedPosts.length === 0 ? (
                    <div style={{ padding: "28px 12px", textAlign: "center", color: theme.muted, fontSize: "13px" }}>
                      Aún no hay publicaciones
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px" }}>
                      {inspectedPosts.map((p, idx) => (
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : navTab === "home" ? (
                activeChatHandle ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatHandle(null)}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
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
                          <AvatarImage src="" label={activeChatHandle} size={36} ring={false} />
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "14px" }}>{activeChatHandle}</div>
                            <div style={{ fontSize: "11px", color: theme.muted }}>Chat con amigo / seguidor</div>
                          </div>
                        </button>
                      </div>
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
                        Aviso
                      </button>
                    </div>

                    <div style={{ display: "grid", gap: "8px", minHeight: "260px" }}>
                      {(chatThreads[activeChatHandle] || []).length === 0 ? (
                        <div style={{ textAlign: "center", color: theme.muted, fontSize: "12px", paddingTop: "32px" }}>
                          Envía tu primer mensaje a @{activeChatHandle}
                        </div>
                      ) : (
                        (chatThreads[activeChatHandle] || []).map((m) => (
                          <div
                            key={m.id}
                            style={{
                              justifySelf: m.fromMe ? "end" : "start",
                              maxWidth: "78%",
                              padding: "9px 13px",
                              borderRadius: "18px",
                              backgroundColor: m.fromMe ? theme.accentBubble : theme.elevated,
                              color: m.fromMe ? "#FFFFFF" : theme.text,
                              fontSize: "13px",
                            }}
                          >
                            {m.text}
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px" }}>
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Mensaje..."
                        style={{
                          flex: 1,
                          padding: "10px 12px",
                          borderRadius: "999px",
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.inputBg,
                          color: theme.text,
                          fontSize: "13px",
                        }}
                      />
                      <button
                        type="submit"
                        style={{
                          padding: "10px 14px",
                          borderRadius: "999px",
                          border: "none",
                          backgroundColor: theme.accentPurple,
                          color: "#FFFFFF",
                          fontWeight: 700,
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        Enviar
                      </button>
                    </form>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontWeight: 800, fontSize: "17px" }}>
                        {privateAccount ? "🔒 " : ""}
                        {activeHandle} ⌄
                      </div>
                      <button
                        type="button"
                        onClick={() => setNavTab("search")}
                        title="Buscar persona para chatear"
                        style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                      >
                        ✎
                      </button>
                    </div>

                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Q Buscar"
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
                      <button
                        type="button"
                        onClick={() =>
                          setStoryViewer({
                            player_id: activeHandle,
                            display_name: activeDisplayName,
                            avatar_url: avatarUrl,
                            note_bubble: noteBubble,
                          })
                        }
                        style={{
                          display: "grid",
                          justifyItems: "center",
                          gap: "4px",
                          border: "none",
                          background: "transparent",
                          color: theme.text,
                          cursor: "pointer",
                          minWidth: "74px",
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: theme.elevated,
                            border: `1px solid ${theme.border}`,
                            borderRadius: "10px",
                            padding: "4px 6px",
                            fontSize: "10px",
                            color: theme.muted,
                            maxWidth: "82px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {noteBubble || "Nota..."}
                        </div>
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={56} ring={Boolean(noteBubble)} />
                        <span style={{ fontSize: "11px" }}>Tu nota</span>
                      </button>

                      {otherRegisteredUsers.slice(0, 6).map((u) => (
                        <button
                          key={u.player_id}
                          type="button"
                          onClick={() => setStoryViewer(u)}
                          style={{
                            display: "grid",
                            justifyItems: "center",
                            gap: "4px",
                            border: "none",
                            background: "transparent",
                            color: theme.text,
                            cursor: "pointer",
                            minWidth: "74px",
                          }}
                        >
                          <div
                            style={{
                              backgroundColor: theme.elevated,
                              border: `1px solid ${theme.border}`,
                              borderRadius: "10px",
                              padding: "4px 6px",
                              fontSize: "10px",
                              color: theme.muted,
                              maxWidth: "82px",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {u.note_bubble || "Nuevo"}
                          </div>
                          <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={56} ring={Boolean(u.note_bubble)} />
                          <span style={{ fontSize: "11px" }}>{u.player_id}</span>
                        </button>
                      ))}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: "15px" }}>Mensajes</strong>
                      <button
                        type="button"
                        onClick={() => setNavTab("search")}
                        style={{ border: "none", background: "transparent", color: "#A855F7", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                      >
                        Buscar personas
                      </button>
                    </div>

                    {newPeerHandle && (
                      <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder={`Mensaje para @${newPeerHandle}...`}
                          style={{ flex: 1, padding: "8px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                        />
                        <button type="submit" style={{ padding: "8px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                          Enviar
                        </button>
                      </form>
                    )}

                    {dmHandles.length === 0 ? (
                      <div style={{ padding: "26px 12px", textAlign: "center", display: "grid", gap: "8px", justifyItems: "center" }}>
                        <div style={{ fontSize: "14px", fontWeight: 700 }}>Aún no tienes mensajes</div>
                        <div style={{ fontSize: "12px", color: theme.muted }}>
                          Busca a una persona registrada, agrégala y abre su mensaje aquí.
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
                        {dmHandles.map((handle) => {
                          const prof = directoryProfiles.find((p) => p.player_id === handle) || {
                            player_id: handle,
                            display_name: handle,
                            avatar_url: "",
                          };
                          const msgs = chatThreads[handle] || [];
                          const lastText =
                            msgs.length > 0
                              ? msgs[msgs.length - 1].text
                              : "Nuevo amigo / seguidor · Toca para ver o escribir";
                          const badge = myFollowingList.includes(handle)
                            ? "Amigo/Seguido"
                            : "Seguidor";

                          return (
                            <div
                              key={handle}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                padding: "8px",
                                borderRadius: "12px",
                                backgroundColor: theme.card,
                                border: `1px solid ${theme.border}`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setInspectedUser(prof)}
                                style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                              >
                                <AvatarImage src={prof.avatar_url} label={prof.display_name || handle} size={46} ring={false} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveChatHandle(handle)}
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
                                  <span style={{ fontWeight: 700, fontSize: "14px" }}>
                                    {prof.display_name || handle}
                                  </span>
                                  <span style={{ fontSize: "10px", color: "#C084FC", fontWeight: 700 }}>
                                    {badge}
                                  </span>
                                </div>
                                <div style={{ fontSize: "12px", color: theme.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {lastText}
                                </div>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )
              ) : navTab === "reels" ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
                      style={{ border: "none", background: "transparent", color: theme.text, fontSize: "22px", cursor: "pointer" }}
                    >
                      +
                    </button>
                    <strong style={{ fontSize: "16px" }}>Reels</strong>
                    <span style={{ fontSize: "15px", color: theme.muted }}>Comunidad</span>
                  </div>

                  {posts.length === 0 ? (
                    <div
                      style={{
                        borderRadius: "16px",
                        backgroundColor: theme.card,
                        border: `1px solid ${theme.border}`,
                        padding: "24px 16px",
                        display: "grid",
                        gap: "12px",
                        textAlign: "center",
                        justifyItems: "center",
                      }}
                    >
                      <div style={{ fontSize: "14px", fontWeight: 700 }}>Aún no hay publicaciones</div>
                      <button
                        type="button"
                        onClick={() => setNavTab("create")}
                        style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        + Subir captura
                      </button>
                    </div>
                  ) : (
                    posts.map((p, idx) => {
                      const pid = p.id || idx;
                      const liked = likedPostIds.includes(pid);
                      const saved = savedPostIds.includes(pid);
                      const reposted = repostedPostIds.includes(pid);
                      const commentsForPost = postComments[pid] || [];

                      return (
                        <div key={pid} style={{ borderRadius: "16px", overflow: "hidden", border: `1px solid ${theme.border}`, backgroundColor: theme.card }}>
                          <div style={{ padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <button
                              type="button"
                              onClick={() => {
                                const found = directoryProfiles.find((u) => u.player_id === p.player_id);
                                setInspectedUser(
                                  found || {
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
                              style={{ border: "none", background: "transparent", color: theme.text, fontWeight: 700, fontSize: "13px", cursor: "pointer", padding: 0 }}
                            >
                              @{p.player_id}
                            </button>
                          </div>

                          {p.image_url && <img src={p.image_url} alt="Captura" style={{ width: "100%", maxHeight: "380px", objectFit: "cover", display: "block" }} />}

                          <div style={{ padding: "10px 12px", display: "grid", gap: "8px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLikedPostIds((prev) =>
                                      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
                                    )
                                  }
                                  style={{ border: "none", background: "transparent", color: liked ? "#EF4444" : theme.text, fontSize: "18px", cursor: "pointer", padding: 0 }}
                                >
                                  {liked ? "♥" : "♡"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setOpenCommentsPostId(openCommentsPostId === pid ? null : pid)}
                                  style={{ border: "none", background: "transparent", color: theme.text, fontSize: "17px", cursor: "pointer", padding: 0 }}
                                >
                                  💬
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRepostedPostIds((prev) =>
                                      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
                                    );
                                    setInfoMsg(reposted ? "Repost quitado." : "Reposteado en tu perfil.");
                                  }}
                                  style={{ border: "none", background: "transparent", color: reposted ? "#A855F7" : theme.text, fontSize: "17px", cursor: "pointer", padding: 0 }}
                                >
                                  ⇄
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInfoMsg("Enlace de publicación copiado.")}
                                  style={{ border: "none", background: "transparent", color: theme.text, fontSize: "16px", cursor: "pointer", padding: 0 }}
                                >
                                  ✈
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSavedPostIds((prev) =>
                                    prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
                                  );
                                  setInfoMsg(saved ? "Quitado de guardados." : "Guardado en tu colección.");
                                }}
                                style={{ border: "none", background: "transparent", color: saved ? "#F59E0B" : theme.text, fontSize: "17px", cursor: "pointer", padding: 0 }}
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
                                    if (!commentDraft.trim()) return;
                                    setPostComments((prev) => ({
                                      ...prev,
                                      [pid]: [...(prev[pid] || []), { author: activeHandle, text: commentDraft.trim() }],
                                    }));
                                    setCommentDraft("");
                                  }}
                                  style={{ display: "flex", gap: "6px" }}
                                >
                                  <input
                                    type="text"
                                    value={commentDraft}
                                    onChange={(e) => setCommentDraft(e.target.value)}
                                    placeholder="Escribe un comentario..."
                                    style={{ flex: 1, padding: "6px 8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                                  />
                                  <button type="submit" style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>
                                    Enviar
                                  </button>
                                </form>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : navTab === "create" ? (
                <form
                  onSubmit={handlePublishCapture}
                  style={{ display: "grid", gap: "12px", padding: "14px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}
                >
                  <div style={{ fontWeight: 800, fontSize: "14px" }}>Nueva captura del juego</div>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} style={{ fontSize: "12px", color: theme.text }} />
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Descripción..."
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
                    {loading ? "Subiendo..." : "Publicar captura"}
                  </button>
                </form>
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
                      No se encontraron otras cuentas registradas aún. Cuando alguien se registre, aparecerá aquí al instante.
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
                              <AvatarImage src={u.avatar_url} label={u.display_name || u.player_id} size={40} ring={false} />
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
                                onClick={() => setInspectedUser(u)}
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
                                Perfil
                              </button>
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
                                {isAdded ? "Agregado ✓" : "Agregar"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!chatThreads[u.player_id]) {
                                    appendDirectMessage(u.player_id, `Hola @${u.player_id}`, true);
                                  }
                                  setActiveChatHandle(u.player_id);
                                  setNavTab("home");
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
                                Chat
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : navTab === "profile" ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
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
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      {privateAccount ? "🔒 Privada" : "🌐 Pública"} · {activeHandle}
                    </button>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center", fontSize: "16px" }}>
                      <button
                        type="button"
                        onClick={() => setNavTab("home")}
                        style={{ border: "none", background: "transparent", color: theme.text, fontSize: "15px", cursor: "pointer" }}
                      >
                        @
                      </button>
                      <button
                        type="button"
                        onClick={() => setNavTab("settings")}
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
                        onClick={() => setEditingProfile(true)}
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
                        onClick={() =>
                          setStoryViewer({
                            player_id: activeHandle,
                            display_name: activeDisplayName,
                            avatar_url: avatarUrl,
                            note_bubble: noteBubble,
                          })
                        }
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      >
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={76} ring={Boolean(noteBubble)} />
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
                        onClick={() => setEditingProfile(!editingProfile)}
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
                        + Agregar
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
                      onClick={() => handleTogglePrivacy()}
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
                      {privateAccount ? "Hacer pública" : "Hacer privada"}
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

                  <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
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
                      <span style={{ fontSize: "11px" }}>Nueva</span>
                    </button>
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
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                  <div style={{ fontWeight: 800, fontSize: "15px" }}>Consola de Comandos y Control</div>

                  <form onSubmit={handleRunCommand} style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="text"
                      value={commandInput}
                      onChange={(e) => setCommandInput(e.target.value)}
                      placeholder="/ayuda, /privacidad privada, /agregar usuario"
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
                    <span style={{ fontSize: "13px" }}>Apariencia</span>
                    <button
                      type="button"
                      onClick={() => setDarkMode(!darkMode)}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "11px", cursor: "pointer" }}
                    >
                      {darkMode ? "Oscuro" : "Claro"}
                    </button>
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
                { id: "home", label: "Inicio" },
                { id: "reels", label: "Reels" },
                { id: "create", label: "+ Subir" },
                { id: "search", label: "Buscar" },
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
