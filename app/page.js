"use client";

import React, { useState, useEffect } from "react";

const SUPABASE_URL = "https://tmqnjnkgefzgrmlxkplg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_sto_ysq5vDcZTQ9AP9tt7Q_UQd6Yu0C";

const INITIAL_CONTACTS = [
  {
    id: "thiare",
    handle: "elizabeth.thiare",
    name: "Thiare Elizabeth Dlfs",
    avatar: "/images/GEM_PHOTO_27043F51-2235-49C4-B235-ABD05C528ACB_L0_001_recent_photo_AA3BF89F-F6F8-455E-8D81-8FC887549B8F.jpg",
    note: "En línea",
    preview: "Por racista po · 2 h",
    bio: "Vice City · Historias y chat",
    stars: 1,
    messages: [
      { id: "t1", fromMe: true, text: "Mañana miércoles de..." },
      { id: "t2", fromMe: true, text: "Aa" },
      { id: "t3", fromMe: false, text: "Pucha 🙁 jajajaja" },
      { id: "t4", fromMe: false, text: "Respondió a tu historia · Hermano te funaron de nuevo 😢" },
      { id: "t5", fromMe: false, text: "Por racista po 😢" },
    ],
  },
  {
    id: "tamara",
    handle: "tamara.vice",
    name: "Tamara",
    avatar: "/images/GEM_PHOTO_483CECE4-FAAB-4F0E-89D7-DF44A420B027_L0_001_recent_photo_F6B2669D-2E61-4031-B7E3-D56909661E6E.jpg",
    note: "Kie ✨",
    preview: "Respondió a tu historia: Kie · 6 h",
    bio: "Sesiones nocturnas en Vice",
    stars: 0,
    messages: [{ id: "tm1", fromMe: false, text: "Respondió a tu historia: Kie" }],
  },
  {
    id: "francisco",
    handle: "francisco.jav",
    name: "Francisco Javier",
    avatar: "/images/GEM_PHOTO_A1536914-163A-461F-BCD2-835563320E44_L0_001_recent_photo_12B79C9C-E633-4109-AA8A-27B3F93A80A4.jpg",
    note: "En ruta",
    preview: "4 mensajes nuevos · 9 h",
    bio: "Crew & capturas",
    stars: 2,
    messages: [{ id: "f1", fromMe: false, text: "4 mensajes nuevos" }],
  },
  {
    id: "javier",
    handle: "javier.rojas",
    name: "Javier Rojas",
    avatar: "/images/GEM_PHOTO_66B4FBF8-0913-44B7-B08A-6C6973C4FAD2_L0_001_recent_photo_9C3A840F-4B78-44F2-9648-AAF3921520C6.jpg",
    note: "Tranquilo",
    preview: "Respondió a tu historia · 10 h",
    bio: "Capturas y clips",
    stars: 1,
    messages: [{ id: "j1", fromMe: false, text: "Respondió a tu historia" }],
  },
  {
    id: "valentina",
    handle: "valentinabacce",
    name: "valentinabacce",
    avatar: "/images/GEM_PHOTO_C0A835E0-C7D9-4D51-BBA6-62BEB46F1D73_L0_001_recent_photo_BA745BF6-BCB6-44A4-8209-623A281943AC.jpg",
    note: "Activo",
    preview: "Enviado hace 16 h",
    bio: "Perfil verificado",
    stars: 0,
    messages: [{ id: "v1", fromMe: true, text: "Enviado hace 16 h" }],
  },
  {
    id: "04280",
    handle: "04280.8",
    name: "04280.8",
    avatar: "/images/GEM_PHOTO_FC3F61E3-F8A7-4B93-8C31-30A909EE30C4_L0_001_recent_photo_FC083C31-D25A-47E9-A9BD-19B543E12EA1.jpg",
    note: "Modo sigilo",
    preview: "Enviado hace 16 h",
    bio: "Sin capturas",
    stars: 3,
    messages: [{ id: "z1", fromMe: true, text: "Enviado hace 16 h" }],
  },
  {
    id: "ernesto",
    handle: "ernesto.betancur",
    name: "Ernesto Betancur",
    avatar: "/images/GEM_PHOTO_2A29D0A3-0DC8-46A1-B315-36E2D1C29231_L0_001_recent_photo_759B59D0-A6CE-4185-8C69-42A31AFDCB02.jpg",
    note: "Activo",
    preview: "Visto por Chancho mecánico",
    bio: "Familia & Vice",
    stars: 0,
    messages: [{ id: "e1", fromMe: false, text: "Visto por Chancho mecánico" }],
  },
];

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

function readLocalProfile(handle) {
  if (typeof window === "undefined" || !handle) return null;
  try {
    const raw = window.localStorage.getItem(`vicetagram_profile_${handle}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalProfile(handle, profileObj) {
  if (typeof window === "undefined" || !handle) return;
  try {
    window.localStorage.setItem(`vicetagram_profile_${handle}`, JSON.stringify(profileObj));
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
  const [screen, setScreen] = useState("auth"); // "auth" | "2fa" | "app" | "banned"
  const [authTab, setAuthTab] = useState("login"); // "login" | "register"

  const [navTab, setNavTab] = useState("profile");
  const [contacts, setContacts] = useState(INITIAL_CONTACTS);
  const [selectedContact, setSelectedContact] = useState(null);
  const [activeChatId, setActiveChatId] = useState(null);
  const [storyContact, setStoryContact] = useState(null);
  const [storyReply, setStoryReply] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);

  // Perfil individual
  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bioText, setBioText] = useState("Nuevo jugador en Vice City");
  const [musicTrack, setMusicTrack] = useState("Vice FM · Radio");
  const [noteBubble, setNoteBubble] = useState("En línea");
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

  // Consola de comandos
  const [commandInput, setCommandInput] = useState("");
  const [commandLogs, setCommandLogs] = useState([
    "Sistema listo. Escribe /ayuda para ver todos los comandos.",
  ]);

  const [posts, setPosts] = useState([]);
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [newPeerName, setNewPeerName] = useState("");
  const [friendTarget, setFriendTarget] = useState("");
  const [friendRequests, setFriendRequests] = useState([]);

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
  const activeHandle = currentUser?.player_id || playerId || "jugador";
  const activeDisplayName = displayName || activeHandle;

  async function hydrateUserProfile(userObj) {
    if (!userObj?.player_id) return false;
    const handle = userObj.player_id;
    const localSaved = readLocalProfile(handle);

    let stars = localSaved?.warning_stars ?? 0;
    let banned = localSaved?.is_banned ?? stars >= 6;
    let nextDisplay = localSaved?.display_name || userObj.display_name || handle;
    let nextBio = localSaved?.bio || "Nuevo perfil en Vicetagram";
    let nextNote = localSaved?.note_bubble || "En línea";
    let nextMusic = localSaved?.music_track || "Vice FM · Radio";
    let nextAvatar = localSaved?.avatar_url || "";
    let nextType = localSaved?.account_type || userObj.account_type || "cuenta básica";

    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(handle)}&select=*`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        stars = Number(prof.warning_stars ?? stars);
        banned = Boolean(prof.is_banned) || stars >= 6;
        if (prof.display_name) nextDisplay = prof.display_name;
        if (prof.bio) nextBio = prof.bio;
        if (prof.note_bubble) nextNote = prof.note_bubble;
        if (prof.music_track) nextMusic = prof.music_track;
        if (prof.avatar_url) nextAvatar = prof.avatar_url;
        if (prof.account_type) nextType = prof.account_type;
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

    if (banned) {
      setScreen("banned");
      return true;
    }
    return false;
  }

  async function loadPostsAndFriends() {
    try {
      const postRows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(postRows)) setPosts(postRows);
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}
  }

  useEffect(() => {
    if (screen === "app") {
      loadPostsAndFriends();
    }
  }, [screen]);

  async function setStarsForHandle(targetHandle, newStarCount) {
    const clamped = Math.max(0, Math.min(6, newStarCount));
    const bannedFlag = clamped >= 6;

    if (targetHandle === activeHandle) {
      setWarningStars(clamped);
      setIsBanned(bannedFlag);
      saveLocalProfile(activeHandle, {
        ...(readLocalProfile(activeHandle) || {}),
        player_id: activeHandle,
        display_name: activeDisplayName,
        bio: bioText,
        note_bubble: noteBubble,
        music_track: musicTrack,
        avatar_url: avatarUrl,
        warning_stars: clamped,
        is_banned: bannedFlag,
      });
      if (bannedFlag) {
        setErrorMsg("6 estrellas alcanzadas: cuenta baneada.");
        setScreen("banned");
      }
    } else {
      setContacts((prev) =>
        prev.map((c) =>
          c.handle === targetHandle || c.name.toLowerCase() === targetHandle.toLowerCase()
            ? { ...c, stars: Math.min(5, clamped) }
            : c
        )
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
        "Comandos: /estrella +1 | /estrella -1 | /ban [usuario] | /unban [usuario] | /nota [texto] | /bio [texto] | /ia on|off | /tema oscuro|claro | /dm [usuario] [msg]";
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
    } else if (cmd === "/nota") {
      if (rest) {
        setNoteBubble(rest);
        logReply = `Nota actualizada: "${rest}"`;
      } else {
        logReply = "Uso: /nota [texto de estado]";
      }
    } else if (cmd === "/bio") {
      if (rest) {
        setBioText(rest);
        logReply = "Biografía actualizada.";
      } else {
        logReply = "Uso: /bio [texto de biografía]";
      }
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
        const newId = `${Date.now()}`;
        setContacts((prev) => [
          {
            id: newId,
            handle: arg1,
            name: arg1,
            avatar: avatarUrl || "",
            note: "Activo",
            preview: `${restAfter2} · ahora`,
            bio: "Perfil en Vicetagram",
            stars: 0,
            messages: [{ id: Date.now() + 1, fromMe: true, text: restAfter2 }],
          },
          ...prev,
        ]);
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
      const sessionData = await sbFetch("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          password,
        }),
      });

      const userMeta = sessionData?.user?.user_metadata || {};
      const resolvedId = userMeta.player_id || playerId.trim() || cleanEmail.split("@")[0];
      const loggedUser = {
        id: sessionData?.user?.id || null,
        player_id: resolvedId,
        display_name: userMeta.display_name || resolvedId,
        email: cleanEmail,
        account_type: userMeta.account_type || accountType,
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
        const freshProfile = {
          player_id: pendingUser.player_id,
          display_name: pendingUser.display_name || pendingUser.player_id,
          email: pendingUser.email,
          account_type: pendingUser.account_type,
          bio: "Nuevo perfil en Vicetagram",
          note_bubble: "En línea",
          music_track: "Vice FM · Radio",
          avatar_url: "",
          warning_stars: 0,
          is_banned: false,
        };

        saveLocalProfile(pendingUser.player_id, freshProfile);

        try {
          await sbFetch("/rest/v1/profiles", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              player_id: freshProfile.player_id,
              email: freshProfile.email,
              account_type: freshProfile.account_type,
              warning_stars: 0,
              is_banned: false,
            }),
          });
        } catch {}

        setPlayerId(freshProfile.player_id);
        setDisplayName(freshProfile.display_name);
        setBioText(freshProfile.bio);
        setNoteBubble(freshProfile.note_bubble);
        setMusicTrack(freshProfile.music_track);
        setAvatarUrl("");
        setWarningStars(0);
        setIsBanned(false);
        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setScreen("app");
        setNavTab("profile");
        setInfoMsg(`Perfil creado para @${freshProfile.player_id}.`);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfileChanges(e) {
    e.preventDefault();
    const cleanHandle = (playerId || activeHandle).trim();
    const cleanName = (displayName || cleanHandle).trim();

    const updatedObj = {
      player_id: cleanHandle,
      display_name: cleanName,
      email: currentUser?.email || email || "",
      account_type: accountType,
      bio: bioText,
      note_bubble: noteBubble,
      music_track: musicTrack,
      avatar_url: avatarUrl,
      warning_stars: warningStars,
      is_banned: isBanned,
    };

    saveLocalProfile(cleanHandle, updatedObj);
    if (currentUser) {
      setCurrentUser({ ...currentUser, player_id: cleanHandle, display_name: cleanName });
    }

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(cleanHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({
          display_name: cleanName,
          bio: bioText,
          note_bubble: noteBubble,
          music_track: musicTrack,
          avatar_url: avatarUrl,
          account_type: accountType,
        }),
      });
    } catch {}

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
            caption: caption.trim() || "Captura del juego",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          }),
        });
        await loadPostsAndFriends();
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            player_id: activeHandle,
            caption: caption.trim() || "Captura del juego",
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

    if (activeChatId) {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                preview: `${text} · ahora`,
                messages: [...(c.messages || []), { id: Date.now(), fromMe: true, text }],
              }
            : c
        )
      );
      setChatInput("");
      return;
    }

    const name = newPeerName.trim();
    if (!name) return;
    const newId = `${Date.now()}`;
    const created = {
      id: newId,
      handle: name.toLowerCase().replace(/\s+/g, "."),
      name,
      avatar: avatarUrl || "",
      note: "Activo",
      preview: `${text} · ahora`,
      bio: "Perfil en Vicetagram",
      stars: 0,
      messages: [{ id: Date.now() + 1, fromMe: true, text }],
    };
    setContacts((prev) => [created, ...prev]);
    setActiveChatId(newId);
    setNewPeerName("");
    setChatInput("");
  }

  async function handleSendFriendRequest(e) {
    e.preventDefault();
    if (isBanned) return;
    const target = friendTarget.trim();
    if (!target) return;

    try {
      await sbFetch("/rest/v1/friend_requests", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          from_player: activeHandle,
          to_player: target,
          status: "pending",
        }),
      });
      await loadPostsAndFriends();
    } catch {
      setFriendRequests((prev) => [
        { id: Date.now(), from_player: activeHandle, to_player: target, status: "pending" },
        ...prev,
      ]);
    }
    setFriendTarget("");
    setInfoMsg(`Solicitud enviada a ${target}.`);
  }

  const myPosts = posts.filter((p) => !p.player_id || p.player_id === activeHandle);
  const activeChatContact = contacts.find((c) => c.id === activeChatId) || null;
  const filteredContacts = searchQuery.trim()
    ? contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          c.handle.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          c.preview.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : contacts;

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
        {/* Barra superior: Logo + Modo Oscuro/Claro + Config */}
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
                  setSelectedContact(null);
                  setActiveChatId(null);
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

        {/* Visor de Historia modal */}
        {screen === "app" && storyContact && (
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
                  <AvatarImage src={storyContact.avatar} label={storyContact.name} size={34} ring={false} />
                  <div style={{ fontSize: "13px", fontWeight: 700 }}>
                    {storyContact.name} <span style={{ color: "#A1A1AA", fontWeight: 400 }}>{storyContact.note}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryContact(null)}
                  style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ textAlign: "center", display: "grid", gap: "12px", justifyItems: "center" }}>
              <AvatarImage src={storyContact.avatar} label={storyContact.name} size={180} ring={true} />
              <div style={{ fontSize: "14px", fontWeight: 700 }}>{storyContact.preview}</div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!storyReply.trim()) return;
                setInfoMsg(`Respuesta a ${storyContact.name}: ${storyReply.trim()}`);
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
              {selectedContact ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setSelectedContact(null)}
                      style={{ border: "none", background: "transparent", color: theme.text, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                    >
                      ‹ Volver
                    </button>
                    <strong style={{ fontSize: "15px" }}>{selectedContact.handle}</strong>
                    <GoldStarRow count={selectedContact.stars || 0} max={5} size={14} />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <AvatarImage src={selectedContact.avatar} label={selectedContact.name} size={72} ring={true} />
                    <div style={{ display: "grid", gap: "4px" }}>
                      <div style={{ fontWeight: 800, fontSize: "15px" }}>{selectedContact.name}</div>
                      <div style={{ fontSize: "12px", color: theme.muted }}>{selectedContact.bio}</div>
                      <div style={{ fontSize: "11px", color: "#A855F7" }}>Estado: {selectedContact.note}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveChatId(selectedContact.id);
                      setSelectedContact(null);
                      setNavTab("home");
                    }}
                    style={{
                      padding: "9px",
                      borderRadius: "10px",
                      border: "none",
                      backgroundColor: theme.accentPurple,
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    Abrir chat
                  </button>
                </div>
              ) : navTab === "home" ? (
                activeChatContact ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatId(null)}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedContact(activeChatContact)}
                          style={{ display: "flex", alignItems: "center", gap: "10px", border: "none", background: "transparent", color: theme.text, textAlign: "left", cursor: "pointer", padding: 0 }}
                        >
                          <AvatarImage src={activeChatContact.avatar} label={activeChatContact.name} size={36} ring={false} />
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "14px" }}>{activeChatContact.name}</div>
                            <div style={{ fontSize: "11px", color: theme.muted }}>{activeChatContact.handle}</div>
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
                      {(activeChatContact.messages || []).map((m) => (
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
                      ))}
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
                      <div style={{ fontWeight: 800, fontSize: "17px" }}>{activeHandle} ⌄</div>
                      <button
                        type="button"
                        onClick={() => {
                          const n = prompt("Nombre del contacto para nuevo mensaje:");
                          if (n && n.trim()) setNewPeerName(n.trim());
                        }}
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
                          setStoryContact({
                            id: "me",
                            handle: activeHandle,
                            name: "Tu historia",
                            avatar: avatarUrl,
                            note: "20 h",
                            preview: noteBubble,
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
                          }}
                        >
                          {noteBubble}
                        </div>
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={56} ring={true} />
                        <span style={{ fontSize: "11px" }}>Crear</span>
                      </button>

                      {contacts.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setStoryContact(c)}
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
                            {c.note}
                          </div>
                          <AvatarImage src={c.avatar} label={c.name} size={56} ring={true} />
                          <span style={{ fontSize: "11px" }}>{c.name.split(" ")[0]}</span>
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
                        Solicitudes
                      </button>
                    </div>

                    {newPeerName && (
                      <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder={`Mensaje para ${newPeerName}...`}
                          style={{ flex: 1, padding: "8px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                        />
                        <button type="submit" style={{ padding: "8px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                          Enviar
                        </button>
                      </form>
                    )}

                    <div style={{ display: "grid", gap: "6px" }}>
                      {filteredContacts.map((c) => (
                        <div key={c.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px", borderRadius: "12px" }}>
                          <button
                            type="button"
                            onClick={() => setSelectedContact(c)}
                            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                          >
                            <AvatarImage src={c.avatar} label={c.name} size={48} ring={false} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveChatId(c.id)}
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
                            <div style={{ fontWeight: 700, fontSize: "14px" }}>{c.name}</div>
                            <div style={{ fontSize: "12px", color: theme.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {c.preview}
                            </div>
                          </button>
                        </div>
                      ))}
                    </div>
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
                    <span style={{ fontSize: "15px", color: theme.muted }}>Amigos</span>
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
                      <div style={{ fontSize: "14px", fontWeight: 700 }}>Sin clips ni capturas aún</div>
                      <button
                        type="button"
                        onClick={() => setNavTab("create")}
                        style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        + Subir captura
                      </button>
                    </div>
                  ) : (
                    posts.map((p, idx) => (
                      <div key={p.id || idx} style={{ borderRadius: "16px", overflow: "hidden", border: `1px solid ${theme.border}`, backgroundColor: theme.card }}>
                        {p.image_url && <img src={p.image_url} alt="Reel" style={{ width: "100%", maxHeight: "380px", objectFit: "cover", display: "block" }} />}
                        <div style={{ padding: "10px 12px" }}>
                          <strong style={{ fontSize: "13px" }}>{p.player_id}</strong>{" "}
                          <span style={{ fontSize: "13px", color: theme.muted }}>{p.caption}</span>
                        </div>
                      </div>
                    ))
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
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar perfiles o capturas..."
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "12px",
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />

                  <form onSubmit={handleSendFriendRequest} style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={friendTarget}
                      onChange={(e) => setFriendTarget(e.target.value)}
                      placeholder="Agregar amigo..."
                      style={{ flex: 1, padding: "9px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                    />
                    <button type="submit" style={{ padding: "9px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                      Agregar
                    </button>
                  </form>

                  <div style={{ display: "grid", gap: "8px" }}>
                    {filteredContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedContact(c)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "8px",
                          borderRadius: "10px",
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.card,
                          color: theme.text,
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <AvatarImage src={c.avatar} label={c.name} size={40} ring={false} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "13px" }}>{c.name}</div>
                          <div style={{ fontSize: "11px", color: theme.muted }}>{c.handle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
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
                    <div style={{ fontWeight: 800, fontSize: "16px" }}>
                      {privateAccount ? "🔒 " : ""}
                      {activeHandle} ⌄
                    </div>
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
                        {noteBubble}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStoryContact({
                            id: "me",
                            handle: activeHandle,
                            name: "Tu historia",
                            avatar: avatarUrl,
                            note: "20 h",
                            preview: noteBubble,
                          })
                        }
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      >
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={76} ring={true} />
                      </button>
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{myPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{friendRequests.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{contacts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{activeDisplayName}</span>
                      <GoldStarRow count={warningStars} max={5} size={16} />
                    </div>
                    <div style={{ fontSize: "13px", lineHeight: 1.35, whiteSpace: "pre-line" }}>{bioText}</div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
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
                        placeholder="Biografía"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={noteBubble}
                        onChange={(e) => setNoteBubble(e.target.value)}
                        placeholder="Burbuja de estado / nota"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={musicTrack}
                        onChange={(e) => setMusicTrack(e.target.value)}
                        placeholder="Canción del perfil"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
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
                      onClick={() => setInfoMsg(`Perfil @${activeHandle} listo para compartir.`)}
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
                      { id: "tagged", icon: "⚇" },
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

                  {myPosts.length === 0 ? (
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
                      {myPosts.map((p, idx) => (
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* Consola de Comandos y Configuración */
                <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                  <div style={{ fontWeight: 800, fontSize: "15px" }}>Consola de Comandos y Control</div>

                  <form onSubmit={handleRunCommand} style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="text"
                      value={commandInput}
                      onChange={(e) => setCommandInput(e.target.value)}
                      placeholder="/ayuda, /estrella +1, /nota ..., /tema claro"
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
                      onClick={() => setPrivateAccount(!privateAccount)}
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
                    setSelectedContact(null);
                    setActiveChatId(null);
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
}"use client";

import React, { useState, useEffect } from "react";

const SUPABASE_URL = "https://tmqnjnkgefzgrmlxkplg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_sto_ysq5vDcZTQ9AP9tt7Q_UQd6Yu0C";

const INITIAL_CONTACTS = [
  {
    id: "thiare",
    handle: "elizabeth.thiare",
    name: "Thiare Elizabeth Dlfs",
    avatar: "/images/GEM_PHOTO_27043F51-2235-49C4-B235-ABD05C528ACB_L0_001_recent_photo_AA3BF89F-F6F8-455E-8D81-8FC887549B8F.jpg",
    note: "En línea",
    preview: "Por racista po · 2 h",
    bio: "Vice City · Historias y chat",
    stars: 1,
    messages: [
      { id: "t1", fromMe: true, text: "Mañana miércoles de..." },
      { id: "t2", fromMe: true, text: "Aa" },
      { id: "t3", fromMe: false, text: "Pucha 🙁 jajajaja" },
      { id: "t4", fromMe: false, text: "Respondió a tu historia · Hermano te funaron de nuevo 😢" },
      { id: "t5", fromMe: false, text: "Por racista po 😢" },
    ],
  },
  {
    id: "tamara",
    handle: "tamara.vice",
    name: "Tamara",
    avatar: "/images/GEM_PHOTO_483CECE4-FAAB-4F0E-89D7-DF44A420B027_L0_001_recent_photo_F6B2669D-2E61-4031-B7E3-D56909661E6E.jpg",
    note: "Kie ✨",
    preview: "Respondió a tu historia: Kie · 6 h",
    bio: "Sesiones nocturnas en Vice",
    stars: 0,
    messages: [{ id: "tm1", fromMe: false, text: "Respondió a tu historia: Kie" }],
  },
  {
    id: "francisco",
    handle: "francisco.jav",
    name: "Francisco Javier",
    avatar: "/images/GEM_PHOTO_A1536914-163A-461F-BCD2-835563320E44_L0_001_recent_photo_12B79C9C-E633-4109-AA8A-27B3F93A80A4.jpg",
    note: "En ruta",
    preview: "4 mensajes nuevos · 9 h",
    bio: "Crew & capturas",
    stars: 2,
    messages: [{ id: "f1", fromMe: false, text: "4 mensajes nuevos" }],
  },
  {
    id: "javier",
    handle: "javier.rojas",
    name: "Javier Rojas",
    avatar: "/images/GEM_PHOTO_66B4FBF8-0913-44B7-B08A-6C6973C4FAD2_L0_001_recent_photo_9C3A840F-4B78-44F2-9648-AAF3921520C6.jpg",
    note: "Tranquilo",
    preview: "Respondió a tu historia · 10 h",
    bio: "Capturas y clips",
    stars: 1,
    messages: [{ id: "j1", fromMe: false, text: "Respondió a tu historia" }],
  },
  {
    id: "valentina",
    handle: "valentinabacce",
    name: "valentinabacce",
    avatar: "/images/GEM_PHOTO_C0A835E0-C7D9-4D51-BBA6-62BEB46F1D73_L0_001_recent_photo_BA745BF6-BCB6-44A4-8209-623A281943AC.jpg",
    note: "Activo",
    preview: "Enviado hace 16 h",
    bio: "Perfil verificado",
    stars: 0,
    messages: [{ id: "v1", fromMe: true, text: "Enviado hace 16 h" }],
  },
  {
    id: "04280",
    handle: "04280.8",
    name: "04280.8",
    avatar: "/images/GEM_PHOTO_FC3F61E3-F8A7-4B93-8C31-30A909EE30C4_L0_001_recent_photo_FC083C31-D25A-47E9-A9BD-19B543E12EA1.jpg",
    note: "Modo sigilo",
    preview: "Enviado hace 16 h",
    bio: "Sin capturas",
    stars: 3,
    messages: [{ id: "z1", fromMe: true, text: "Enviado hace 16 h" }],
  },
  {
    id: "ernesto",
    handle: "ernesto.betancur",
    name: "Ernesto Betancur",
    avatar: "/images/GEM_PHOTO_2A29D0A3-0DC8-46A1-B315-36E2D1C29231_L0_001_recent_photo_759B59D0-A6CE-4185-8C69-42A31AFDCB02.jpg",
    note: "Activo",
    preview: "Visto por Chancho mecánico",
    bio: "Familia & Vice",
    stars: 0,
    messages: [{ id: "e1", fromMe: false, text: "Visto por Chancho mecánico" }],
  },
];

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

function readLocalProfile(handle) {
  if (typeof window === "undefined" || !handle) return null;
  try {
    const raw = window.localStorage.getItem(`vicetagram_profile_${handle}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalProfile(handle, profileObj) {
  if (typeof window === "undefined" || !handle) return;
  try {
    window.localStorage.setItem(`vicetagram_profile_${handle}`, JSON.stringify(profileObj));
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
  const [screen, setScreen] = useState("auth"); // "auth" | "2fa" | "app" | "banned"
  const [authTab, setAuthTab] = useState("login"); // "login" | "register"

  const [navTab, setNavTab] = useState("profile");
  const [contacts, setContacts] = useState(INITIAL_CONTACTS);
  const [selectedContact, setSelectedContact] = useState(null);
  const [activeChatId, setActiveChatId] = useState(null);
  const [storyContact, setStoryContact] = useState(null);
  const [storyReply, setStoryReply] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);

  // Campos de autenticación y perfil individual
  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bioText, setBioText] = useState("Nuevo jugador en Vice City");
  const [musicTrack, setMusicTrack] = useState("Vice FM · Radio");
  const [noteBubble, setNoteBubble] = useState("En línea");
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
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [newPeerName, setNewPeerName] = useState("");
  const [friendTarget, setFriendTarget] = useState("");
  const [friendRequests, setFriendRequests] = useState([]);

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
  const activeHandle = currentUser?.player_id || playerId || "jugador";
  const activeDisplayName = displayName || activeHandle;

  async function hydrateUserProfile(userObj) {
    if (!userObj?.player_id) return false;
    const handle = userObj.player_id;
    const localSaved = readLocalProfile(handle);

    let stars = localSaved?.warning_stars ?? 0;
    let banned = localSaved?.is_banned ?? stars >= 6;
    let nextDisplay = localSaved?.display_name || userObj.display_name || handle;
    let nextBio = localSaved?.bio || "Nuevo perfil en Vicetagram";
    let nextNote = localSaved?.note_bubble || "En línea";
    let nextMusic = localSaved?.music_track || "Vice FM · Radio";
    let nextAvatar = localSaved?.avatar_url || "";
    let nextType = localSaved?.account_type || userObj.account_type || "cuenta básica";

    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(handle)}&select=*`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        stars = Number(prof.warning_stars ?? stars);
        banned = Boolean(prof.is_banned) || stars >= 6;
        if (prof.display_name) nextDisplay = prof.display_name;
        if (prof.bio) nextBio = prof.bio;
        if (prof.note_bubble) nextNote = prof.note_bubble;
        if (prof.music_track) nextMusic = prof.music_track;
        if (prof.avatar_url) nextAvatar = prof.avatar_url;
        if (prof.account_type) nextType = prof.account_type;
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

    if (banned) {
      setScreen("banned");
      return true;
    }
    return false;
  }

  async function loadPostsAndFriends() {
    try {
      const postRows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(postRows)) setPosts(postRows);
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}
  }

  useEffect(() => {
    if (screen === "app") {
      loadPostsAndFriends();
    }
  }, [screen]);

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
      const sessionData = await sbFetch("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          password,
        }),
      });

      const userMeta = sessionData?.user?.user_metadata || {};
      const resolvedId = userMeta.player_id || playerId.trim() || cleanEmail.split("@")[0];
      const loggedUser = {
        id: sessionData?.user?.id || null,
        player_id: resolvedId,
        display_name: userMeta.display_name || resolvedId,
        email: cleanEmail,
        account_type: userMeta.account_type || accountType,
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
        const freshProfile = {
          player_id: pendingUser.player_id,
          display_name: pendingUser.display_name || pendingUser.player_id,
          email: pendingUser.email,
          account_type: pendingUser.account_type,
          bio: "Nuevo perfil en Vicetagram",
          note_bubble: "En línea",
          music_track: "Vice FM · Radio",
          avatar_url: "",
          warning_stars: 0,
          is_banned: false,
        };

        saveLocalProfile(pendingUser.player_id, freshProfile);

        try {
          await sbFetch("/rest/v1/profiles", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              player_id: freshProfile.player_id,
              email: freshProfile.email,
              account_type: freshProfile.account_type,
              warning_stars: 0,
              is_banned: false,
            }),
          });
        } catch {}

        setPlayerId(freshProfile.player_id);
        setDisplayName(freshProfile.display_name);
        setBioText(freshProfile.bio);
        setNoteBubble(freshProfile.note_bubble);
        setMusicTrack(freshProfile.music_track);
        setAvatarUrl("");
        setWarningStars(0);
        setIsBanned(false);
        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setScreen("app");
        setNavTab("profile");
        setInfoMsg(`Perfil creado para @${freshProfile.player_id}. Ya puedes pulsar Editar perfil.`);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfileChanges(e) {
    e.preventDefault();
    const cleanHandle = (playerId || activeHandle).trim();
    const cleanName = (displayName || cleanHandle).trim();

    const updatedObj = {
      player_id: cleanHandle,
      display_name: cleanName,
      email: currentUser?.email || email || "",
      account_type: accountType,
      bio: bioText,
      note_bubble: noteBubble,
      music_track: musicTrack,
      avatar_url: avatarUrl,
      warning_stars: warningStars,
      is_banned: isBanned,
    };

    saveLocalProfile(cleanHandle, updatedObj);
    if (currentUser) {
      setCurrentUser({ ...currentUser, player_id: cleanHandle, display_name: cleanName });
    }

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(cleanHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({
          display_name: cleanName,
          bio: bioText,
          note_bubble: noteBubble,
          music_track: musicTrack,
          avatar_url: avatarUrl,
          account_type: accountType,
        }),
      });
    } catch {}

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

  async function handleAddWarningStar() {
    if (isBanned) return;
    const nextStars = Math.min(6, warningStars + 1);
    const nextBanned = nextStars >= 6;
    setWarningStars(nextStars);
    setIsBanned(nextBanned);

    saveLocalProfile(activeHandle, {
      ...(readLocalProfile(activeHandle) || {}),
      player_id: activeHandle,
      display_name: activeDisplayName,
      bio: bioText,
      note_bubble: noteBubble,
      music_track: musicTrack,
      avatar_url: avatarUrl,
      warning_stars: nextStars,
      is_banned: nextBanned,
    });

    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activeHandle)}`, {
        method: "PATCH",
        body: JSON.stringify({
          warning_stars: nextStars,
          is_banned: nextBanned,
        }),
      });
    } catch {}

    if (nextBanned) {
      setErrorMsg("6 estrellas alcanzadas: cuenta baneada.");
      setScreen("banned");
    } else {
      setInfoMsg(`Advertencia: ${nextStars}/5 estrellas (6 estrellas = baneo).`);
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

    if (!isInGameScreenshot(file)) {
      setSelectedFile(null);
      setErrorMsg("Filtro anti-IA: solo se admiten capturas de pantalla del juego (PNG, JPG o WEBP).");
      return;
    }

    setSelectedFile(file);
    setInfoMsg(`Captura del juego validada: ${file.name}`);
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
            caption: caption.trim() || "Captura del juego",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          }),
        });
        await loadPostsAndFriends();
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            player_id: activeHandle,
            caption: caption.trim() || "Captura del juego",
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

    if (activeChatId) {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                preview: `${text} · ahora`,
                messages: [...(c.messages || []), { id: Date.now(), fromMe: true, text }],
              }
            : c
        )
      );
      setChatInput("");
      return;
    }

    const name = newPeerName.trim();
    if (!name) return;
    const newId = `${Date.now()}`;
    const created = {
      id: newId,
      handle: name.toLowerCase().replace(/\s+/g, "."),
      name,
      avatar: avatarUrl || "",
      note: "Activo",
      preview: `${text} · ahora`,
      bio: "Perfil en Vicetagram",
      stars: 0,
      messages: [{ id: Date.now() + 1, fromMe: true, text }],
    };
    setContacts((prev) => [created, ...prev]);
    setActiveChatId(newId);
    setNewPeerName("");
    setChatInput("");
  }

  async function handleSendFriendRequest(e) {
    e.preventDefault();
    if (isBanned) return;
    const target = friendTarget.trim();
    if (!target) return;

    try {
      await sbFetch("/rest/v1/friend_requests", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          from_player: activeHandle,
          to_player: target,
          status: "pending",
        }),
      });
      await loadPostsAndFriends();
    } catch {
      setFriendRequests((prev) => [
        { id: Date.now(), from_player: activeHandle, to_player: target, status: "pending" },
        ...prev,
      ]);
    }
    setFriendTarget("");
    setInfoMsg(`Solicitud enviada a ${target}.`);
  }

  const myPosts = posts.filter((p) => !p.player_id || p.player_id === activeHandle);
  const activeChatContact = contacts.find((c) => c.id === activeChatId) || null;
  const filteredContacts = searchQuery.trim()
    ? contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          c.handle.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          c.preview.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : contacts;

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
        {/* Barra superior: Logo + Modo Oscuro/Claro + Config */}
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
                  setSelectedContact(null);
                  setActiveChatId(null);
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
                {navTab === "settings" ? "Volver" : "Config"}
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

        {/* Visor de Historia modal */}
        {screen === "app" && storyContact && (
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
                  <AvatarImage src={storyContact.avatar} label={storyContact.name} size={34} ring={false} />
                  <div style={{ fontSize: "13px", fontWeight: 700 }}>
                    {storyContact.name} <span style={{ color: "#A1A1AA", fontWeight: 400 }}>{storyContact.note}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryContact(null)}
                  style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ textAlign: "center", display: "grid", gap: "12px", justifyItems: "center" }}>
              <AvatarImage src={storyContact.avatar} label={storyContact.name} size={180} ring={true} />
              <div style={{ fontSize: "14px", fontWeight: 700 }}>{storyContact.preview}</div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!storyReply.trim()) return;
                setInfoMsg(`Respuesta a ${storyContact.name}: ${storyReply.trim()}`);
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
              {selectedContact ? (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <button
                      type="button"
                      onClick={() => setSelectedContact(null)}
                      style={{ border: "none", background: "transparent", color: theme.text, fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                    >
                      ‹ Volver
                    </button>
                    <strong style={{ fontSize: "15px" }}>{selectedContact.handle}</strong>
                    <GoldStarRow count={selectedContact.stars || 0} max={5} size={14} />
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <AvatarImage src={selectedContact.avatar} label={selectedContact.name} size={72} ring={true} />
                    <div style={{ display: "grid", gap: "4px" }}>
                      <div style={{ fontWeight: 800, fontSize: "15px" }}>{selectedContact.name}</div>
                      <div style={{ fontSize: "12px", color: theme.muted }}>{selectedContact.bio}</div>
                      <div style={{ fontSize: "11px", color: "#A855F7" }}>Estado: {selectedContact.note}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveChatId(selectedContact.id);
                      setSelectedContact(null);
                      setNavTab("home");
                    }}
                    style={{
                      padding: "9px",
                      borderRadius: "10px",
                      border: "none",
                      backgroundColor: theme.accentPurple,
                      color: "#FFFFFF",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    Abrir chat
                  </button>
                </div>
              ) : navTab === "home" ? (
                activeChatContact ? (
                  <div style={{ display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <button
                          type="button"
                          onClick={() => setActiveChatId(null)}
                          style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedContact(activeChatContact)}
                          style={{ display: "flex", alignItems: "center", gap: "10px", border: "none", background: "transparent", color: theme.text, textAlign: "left", cursor: "pointer", padding: 0 }}
                        >
                          <AvatarImage src={activeChatContact.avatar} label={activeChatContact.name} size={36} ring={false} />
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "14px" }}>{activeChatContact.name}</div>
                            <div style={{ fontSize: "11px", color: theme.muted }}>{activeChatContact.handle}</div>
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
                      {(activeChatContact.messages || []).map((m) => (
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
                      ))}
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
                      <div style={{ fontWeight: 800, fontSize: "17px" }}>{activeHandle} ⌄</div>
                      <button
                        type="button"
                        onClick={() => {
                          const n = prompt("Nombre del contacto para nuevo mensaje:");
                          if (n && n.trim()) setNewPeerName(n.trim());
                        }}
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
                          setStoryContact({
                            id: "me",
                            handle: activeHandle,
                            name: "Tu historia",
                            avatar: avatarUrl,
                            note: "20 h",
                            preview: noteBubble,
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
                          }}
                        >
                          {noteBubble}
                        </div>
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={56} ring={true} />
                        <span style={{ fontSize: "11px" }}>Crear</span>
                      </button>

                      {contacts.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setStoryContact(c)}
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
                            {c.note}
                          </div>
                          <AvatarImage src={c.avatar} label={c.name} size={56} ring={true} />
                          <span style={{ fontSize: "11px" }}>{c.name.split(" ")[0]}</span>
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
                        Solicitudes
                      </button>
                    </div>

                    {newPeerName && (
                      <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder={`Mensaje para ${newPeerName}...`}
                          style={{ flex: 1, padding: "8px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                        />
                        <button type="submit" style={{ padding: "8px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                          Enviar
                        </button>
                      </form>
                    )}

                    <div style={{ display: "grid", gap: "6px" }}>
                      {filteredContacts.map((c) => (
                        <div key={c.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px", borderRadius: "12px" }}>
                          <button
                            type="button"
                            onClick={() => setSelectedContact(c)}
                            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                          >
                            <AvatarImage src={c.avatar} label={c.name} size={48} ring={false} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveChatId(c.id)}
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
                            <div style={{ fontWeight: 700, fontSize: "14px" }}>{c.name}</div>
                            <div style={{ fontSize: "12px", color: theme.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {c.preview}
                            </div>
                          </button>
                        </div>
                      ))}
                    </div>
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
                    <span style={{ fontSize: "15px", color: theme.muted }}>Amigos</span>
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
                      <div style={{ fontSize: "14px", fontWeight: 700 }}>Sin clips ni capturas aún</div>
                      <button
                        type="button"
                        onClick={() => setNavTab("create")}
                        style={{ padding: "8px 14px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        + Subir captura
                      </button>
                    </div>
                  ) : (
                    posts.map((p, idx) => (
                      <div key={p.id || idx} style={{ borderRadius: "16px", overflow: "hidden", border: `1px solid ${theme.border}`, backgroundColor: theme.card }}>
                        {p.image_url && <img src={p.image_url} alt="Reel" style={{ width: "100%", maxHeight: "380px", objectFit: "cover", display: "block" }} />}
                        <div style={{ padding: "10px 12px" }}>
                          <strong style={{ fontSize: "13px" }}>{p.player_id}</strong>{" "}
                          <span style={{ fontSize: "13px", color: theme.muted }}>{p.caption}</span>
                        </div>
                      </div>
                    ))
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
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar perfiles o capturas..."
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "12px",
                      border: `1px solid ${theme.border}`,
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />

                  <form onSubmit={handleSendFriendRequest} style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={friendTarget}
                      onChange={(e) => setFriendTarget(e.target.value)}
                      placeholder="Agregar amigo..."
                      style={{ flex: 1, padding: "9px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                    />
                    <button type="submit" style={{ padding: "9px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                      Agregar
                    </button>
                  </form>

                  <div style={{ display: "grid", gap: "8px" }}>
                    {filteredContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedContact(c)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "8px",
                          borderRadius: "10px",
                          border: `1px solid ${theme.border}`,
                          backgroundColor: theme.card,
                          color: theme.text,
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <AvatarImage src={c.avatar} label={c.name} size={40} ring={false} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "13px" }}>{c.name}</div>
                          <div style={{ fontSize: "11px", color: theme.muted }}>{c.handle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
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
                    <div style={{ fontWeight: 800, fontSize: "16px" }}>
                      {privateAccount ? "🔒 " : ""}
                      {activeHandle} ⌄
                    </div>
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
                        {noteBubble}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStoryContact({
                            id: "me",
                            handle: activeHandle,
                            name: "Tu historia",
                            avatar: avatarUrl,
                            note: "20 h",
                            preview: noteBubble,
                          })
                        }
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                      >
                        <AvatarImage src={avatarUrl} label={activeDisplayName} size={76} ring={true} />
                      </button>
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{myPosts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{friendRequests.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{contacts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{activeDisplayName}</span>
                      <GoldStarRow count={warningStars} max={5} size={16} />
                    </div>
                    <div style={{ fontSize: "13px", lineHeight: 1.35, whiteSpace: "pre-line" }}>{bioText}</div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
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
                        placeholder="Biografía"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={noteBubble}
                        onChange={(e) => setNoteBubble(e.target.value)}
                        placeholder="Burbuja de estado / nota"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={musicTrack}
                        onChange={(e) => setMusicTrack(e.target.value)}
                        placeholder="Canción del perfil"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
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
                      onClick={() => setInfoMsg(`Perfil @${activeHandle} listo para compartir.`)}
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
                      { id: "tagged", icon: "⚇" },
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

                  {myPosts.length === 0 ? (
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
                      {myPosts.map((p, idx) => (
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: "grid", gap: "10px", padding: "12px", borderRadius: "14px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                  <div style={{ fontWeight: 800, fontSize: "15px" }}>Configuración y actividad</div>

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
                      onClick={() => setPrivateAccount(!privateAccount)}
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
                    <button
                      type="button"
                      onClick={handleAddWarningStar}
                      style={{ padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: "#F59E0B", color: "#111827", fontWeight: 800, fontSize: "11px", cursor: "pointer" }}
                    >
                      +1 ★
                    </button>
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
                    setSelectedContact(null);
                    setActiveChatId(null);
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
