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

function VicetagramLogo({ size = 28, dark = true }) {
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

  // Pestañas inferiores: "home" (Mensajes/Notas/Feed) | "reels" (Reels/Amigos) | "create" | "search" | "profile" | "settings"
  const [navTab, setNavTab] = useState("profile");
  const [activeChatPeer, setActiveChatPeer] = useState(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyReply, setStoryReply] = useState("");
  const [captureGuardOpen, setCaptureGuardOpen] = useState(false);

  // Perfil editable
  const [playerId, setPlayerId] = useState("nixco_bm");
  const [displayName, setDisplayName] = useState("Nicolas Betancur");
  const [bioText, setBioText] = useState("Capturas Vice · Perfil oficial");
  const [musicTrack, setMusicTrack] = useState("The Catalyst · Linkin Park");
  const [noteBubble, setNoteBubble] = useState("En línea · Vice");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileGridTab, setProfileGridTab] = useState("posts"); // "posts" | "reels" | "repost" | "tagged"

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
  const [twoFactorActive, setTwoFactorActive] = useState(true);

  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [directMessages, setDirectMessages] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);

  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [newChatPeer, setNewChatPeer] = useState("");
  const [friendTarget, setFriendTarget] = useState("");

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
  const activeHandle = currentUser?.player_id || playerId || "nixco_bm";

  async function syncProfileStatus(userObj) {
    if (!userObj?.player_id) return false;
    try {
      const rows = await sbFetch(
        `/rest/v1/profiles?player_id=eq.${encodeURIComponent(userObj.player_id)}&select=*`
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const prof = rows[0];
        const stars = Number(prof.warning_stars || 0);
        const banned = Boolean(prof.is_banned) || stars >= 6;
        setWarningStars(stars);
        setIsBanned(banned);
        if (prof.account_type) setAccountType(prof.account_type);
        if (banned) {
          setScreen("banned");
          return true;
        }
      }
    } catch {}
    return false;
  }

  async function loadAllData(activePlayer) {
    try {
      const postRows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(postRows)) setPosts(postRows);
    } catch {}

    try {
      const storyRows = await sbFetch("/rest/v1/stories?select=*&order=created_at.desc");
      if (Array.isArray(storyRows)) setStories(storyRows);
    } catch {}

    try {
      const dmRows = await sbFetch("/rest/v1/direct_messages?select=*&order=created_at.asc");
      if (Array.isArray(dmRows)) {
        setDirectMessages(
          activePlayer
            ? dmRows.filter((m) => m.sender_id === activePlayer || m.receiver_id === activePlayer)
            : dmRows
        );
      }
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}
  }

  useEffect(() => {
    if (screen === "app") {
      loadAllData(activeHandle);
    }
  }, [screen, activeHandle]);

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const cleanEmail = email.trim().toLowerCase();
    const cleanId = playerId.trim();

    if (!cleanId) {
      setErrorMsg("Ingresa tu usuario para tu perfil.");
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
            account_type: accountType,
          },
        }),
      });

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      setGeneratedCode(otpCode);
      setPendingUser({
        id: authResult?.user?.id || null,
        player_id: cleanId,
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
      const loggedUser = {
        id: sessionData?.user?.id || null,
        player_id: userMeta.player_id || cleanEmail.split("@")[0] || playerId || "nixco_bm",
        email: cleanEmail,
        account_type: userMeta.account_type || accountType,
      };

      setCurrentUser(loggedUser);
      const banned = await syncProfileStatus(loggedUser);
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
        try {
          await sbFetch("/rest/v1/profiles", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({
              player_id: pendingUser.player_id,
              email: pendingUser.email,
              account_type: pendingUser.account_type,
              warning_stars: 0,
              is_banned: false,
            }),
          });
        } catch {}

        setWarningStars(0);
        setIsBanned(false);
        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setScreen("app");
        setNavTab("profile");
      }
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
        await loadAllData(activeHandle);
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

  async function handleSendChatMessage(e) {
    e.preventDefault();
    if (isBanned) return;
    const text = chatInput.trim();
    const peer = activeChatPeer || newChatPeer.trim();
    if (!text || !peer) return;

    if (!activeChatPeer) setActiveChatPeer(peer);

    try {
      await sbFetch("/rest/v1/direct_messages", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          sender_id: activeHandle,
          receiver_id: peer,
          message: text,
        }),
      });
      await loadAllData(activeHandle);
    } catch {
      setDirectMessages((prev) => [
        { id: Date.now(), sender_id: activeHandle, receiver_id: peer, message: text },
        ...prev,
      ]);
    }
    setChatInput("");
    setNewChatPeer("");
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
      await loadAllData(activeHandle);
    } catch {
      setFriendRequests((prev) => [
        { id: Date.now(), from_player: activeHandle, to_player: target, status: "pending" },
        ...prev,
      ]);
    }
    setFriendTarget("");
    setInfoMsg(`Solicitud enviada a ${target}.`);
  }

  // Agrupar conversaciones para la bandeja de Mensajes
  const peersSet = new Set();
  const latestMsgByPeer = {};
  for (const dm of directMessages) {
    const peer = dm.sender_id === activeHandle ? dm.receiver_id : dm.sender_id;
    if (!peer) continue;
    peersSet.add(peer);
    latestMsgByPeer[peer] = dm.message;
  }
  const conversationPeers = Array.from(peersSet);
  const visibleConversations = searchQuery.trim()
    ? conversationPeers.filter((p) => p.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : conversationPeers;

  const activeThreadMessages = activeChatPeer
    ? directMessages.filter(
        (m) =>
          (m.sender_id === activeHandle && m.receiver_id === activeChatPeer) ||
          (m.sender_id === activeChatPeer && m.receiver_id === activeHandle)
      )
    : [];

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
        {/* Barra superior de marca + interruptor Claro/Oscuro */}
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
                onClick={() => setNavTab(navTab === "settings" ? "profile" : "settings")}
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
                {navTab === "settings" ? "Cerrar" : "Ajustes"}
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

        {/* Pantalla de Baneo (6 Estrellas) */}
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

        {/* Pantalla de Login / Registro */}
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
                  placeholder="Usuario (ej. nixco_bm)"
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
                  {loading ? "Enviando 2FA..." : "Registrar y enviar código 2FA"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Pantalla 2FA */}
        {screen === "2fa" && (
          <form onSubmit={handleVerify2fa} style={{ padding: "22px 18px", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px", color: theme.text }}>
              Ingresa el código de 6 dígitos para <strong>{pendingUser?.player_id}</strong>:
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
              {loading ? "Verificando..." : "Verificar y entrar"}
            </button>
          </form>
        )}

        {/* Visor de Historia modal (estilo "Tu historia" con campo inferior) */}
        {screen === "app" && storyOpen && (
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
              <div style={{ height: "2px", backgroundColor: "rgba(255,255,255,0.45)", borderRadius: "999px", marginBottom: "12px" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "34px",
                      height: "34px",
                      borderRadius: "999px",
                      background: "linear-gradient(135deg, #581C87, #EC4899)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: "12px",
                    }}
                  >
                    {activeHandle.slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ fontSize: "13px", fontWeight: 700 }}>
                    Tu historia <span style={{ color: "#A1A1AA", fontWeight: 400, marginLeft: "6px" }}>activa</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryOpen(false)}
                  style={{ border: "none", background: "transparent", color: "#FFFFFF", fontSize: "20px", cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ textAlign: "center", padding: "24px 12px" }}>
              {posts[0]?.image_url ? (
                <img
                  src={posts[0].image_url}
                  alt="Historia"
                  style={{ width: "100%", maxHeight: "420px", objectFit: "cover", borderRadius: "14px" }}
                />
              ) : (
                <div
                  style={{
                    padding: "48px 16px",
                    borderRadius: "14px",
                    background: "linear-gradient(180deg, #3B1854 0%, #83276B 100%)",
                    fontSize: "14px",
                    fontWeight: 700,
                  }}
                >
                  {noteBubble}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!storyReply.trim()) return;
                setInfoMsg(`Respuesta enviada: ${storyReply.trim()}`);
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

        {/* Pantalla de aviso de restricción de capturas/grabaciones */}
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

        {/* Aplicación principal */}
        {screen === "app" && (
          <>
            <div style={{ padding: "12px 14px 82px", display: "grid", gap: "14px", flex: 1 }}>
              {/* Pestaña Inicio: Bandeja de Mensajes + Notas + Historias + Feed */}
              {navTab === "home" && (
                <>
                  {activeChatPeer ? (
                    <div style={{ display: "grid", gap: "10px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: `1px solid ${theme.border}` }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <button
                            type="button"
                            onClick={() => setActiveChatPeer(null)}
                            style={{ border: "none", background: "transparent", color: theme.text, fontSize: "18px", cursor: "pointer" }}
                          >
                            ‹
                          </button>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: "14px" }}>{activeChatPeer}</div>
                            <div style={{ fontSize: "11px", color: theme.muted }}>@{activeChatPeer}</div>
                          </div>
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
                        {activeThreadMessages.length === 0 ? (
                          <div style={{ textAlign: "center", color: theme.muted, fontSize: "12px", padding: "24px 0" }}>
                            Inicia la conversación con {activeChatPeer}.
                          </div>
                        ) : (
                          activeThreadMessages.map((m, idx) => {
                            const mine = m.sender_id === activeHandle;
                            return (
                              <div
                                key={m.id || idx}
                                style={{
                                  justifySelf: mine ? "end" : "start",
                                  maxWidth: "78%",
                                  padding: "9px 13px",
                                  borderRadius: "18px",
                                  backgroundColor: mine ? theme.accentBubble : theme.elevated,
                                  color: mine ? "#FFFFFF" : theme.text,
                                  fontSize: "13px",
                                }}
                              >
                                {m.message}
                              </div>
                            );
                          })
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
                      {/* Encabezado de Mensajes como la primera captura */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontWeight: 800, fontSize: "17px" }}>{activeHandle} ⌄</div>
                        <button
                          type="button"
                          onClick={() => {
                            const peer = prompt("Usuario para nuevo mensaje:");
                            if (peer && peer.trim()) setActiveChatPeer(peer.trim());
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

                      {/* Fila de Notas / Instantáneas / Historias */}
                      <div style={{ display: "flex", gap: "14px", overflowX: "auto", paddingBottom: "4px" }}>
                        <button
                          type="button"
                          onClick={() => setStoryOpen(true)}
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
                          <div
                            style={{
                              width: "56px",
                              height: "56px",
                              borderRadius: "999px",
                              padding: "2px",
                              background: "linear-gradient(135deg, #F59E0B, #EC4899, #8B5CF6)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                borderRadius: "999px",
                                backgroundColor: theme.elevated,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 800,
                                fontSize: "13px",
                              }}
                            >
                              {activeHandle.slice(0, 2).toUpperCase()}
                            </div>
                          </div>
                          <span style={{ fontSize: "11px" }}>Crear</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setNavTab("activity")}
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
                          <div style={{ height: "22px" }} />
                          <div
                            style={{
                              width: "56px",
                              height: "56px",
                              borderRadius: "999px",
                              backgroundColor: theme.elevated,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 700,
                              fontSize: "12px",
                            }}
                          >
                            {friendRequests.length}
                          </div>
                          <span style={{ fontSize: "11px" }}>
                            Notas <strong style={{ color: "#A855F7" }}>+{friendRequests.length}</strong>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setNavTab("create")}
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
                          <div style={{ height: "22px" }} />
                          <div
                            style={{
                              width: "56px",
                              height: "56px",
                              borderRadius: "999px",
                              backgroundColor: theme.elevated,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontWeight: 700,
                              fontSize: "12px",
                            }}
                          >
                            {posts.length}
                          </div>
                          <span style={{ fontSize: "11px" }}>
                            Instantáneas <strong style={{ color: "#A855F7" }}>+{posts.length}</strong>
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setStoryOpen(true)}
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
                          <div style={{ height: "22px" }} />
                          <div
                            style={{
                              width: "56px",
                              height: "56px",
                              borderRadius: "999px",
                              padding: "2px",
                              background: "linear-gradient(135deg, #F59E0B, #EC4899, #8B5CF6)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                borderRadius: "999px",
                                backgroundColor: theme.elevated,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: "12px",
                              }}
                            >
                              {stories.length}
                            </div>
                          </div>
                          <span style={{ fontSize: "11px" }}>
                            Historias <strong style={{ color: "#A855F7" }}>+{stories.length}</strong>
                          </span>
                        </button>
                      </div>

                      {/* Sección Mensajes y Solicitudes */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ fontSize: "15px" }}>Mensajes</strong>
                        <button
                          type="button"
                          onClick={() => setNavTab("activity")}
                          style={{ border: "none", background: "transparent", color: "#A855F7", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
                        >
                          Solicitudes
                        </button>
                      </div>

                      {visibleConversations.length === 0 ? (
                        <div style={{ padding: "18px 12px", borderRadius: "12px", backgroundColor: theme.card, border: `1px solid ${theme.border}`, display: "grid", gap: "8px" }}>
                          <div style={{ fontSize: "13px", color: theme.muted }}>Sin conversaciones aún. Inicia un chat:</div>
                          <form onSubmit={handleSendChatMessage} style={{ display: "flex", gap: "8px" }}>
                            <input
                              type="text"
                              value={newChatPeer}
                              onChange={(e) => setNewChatPeer(e.target.value)}
                              placeholder="Usuario destino..."
                              style={{ flex: 1, padding: "8px 10px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                            />
                            <input
                              type="text"
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              placeholder="Primer mensaje..."
                              style={{ flex: 1, padding: "8px 10px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                            />
                            <button type="submit" style={{ padding: "8px 10px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                              Ir
                            </button>
                          </form>
                        </div>
                      ) : (
                        <div style={{ display: "grid", gap: "8px" }}>
                          {visibleConversations.map((peer) => (
                            <button
                              key={peer}
                              type="button"
                              onClick={() => setActiveChatPeer(peer)}
                              style={{
                                width: "100%",
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                padding: "8px",
                                borderRadius: "12px",
                                border: "none",
                                background: "transparent",
                                color: theme.text,
                                textAlign: "left",
                                cursor: "pointer",
                              }}
                            >
                              <div
                                style={{
                                  width: "48px",
                                  height: "48px",
                                  borderRadius: "999px",
                                  background: "linear-gradient(135deg, #581C87, #DB2777)",
                                  color: "#FFFFFF",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontWeight: 800,
                                  fontSize: "14px",
                                  flexShrink: 0,
                                }}
                              >
                                {peer.slice(0, 2).toUpperCase()}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: "14px" }}>{peer}</div>
                                <div style={{ fontSize: "12px", color: theme.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {latestMsgByPeer[peer] || "Mensaje"}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {/* Pestaña Reels / Amigos */}
              {navTab === "reels" && (
                <div style={{ display: "grid", gap: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
                  </div>

                  {posts.length === 0 ? (
                    <div
                      style={{
                        minHeight: "360px",
                        borderRadius: "16px",
                        backgroundColor: theme.card,
                        border: `1px solid ${theme.border}`,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "10px",
                        padding: "20px",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "14px", fontWeight: 700 }}>Sin clips o capturas aún</div>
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
              )}

              {/* Pestaña Subir / Crear captura */}
              {navTab === "create" && (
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
              )}

              {/* Pestaña Buscar / Amigos */}
              {navTab === "search" && (
                <div style={{ display: "grid", gap: "12px" }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar..."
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
                      placeholder="Agregar usuario..."
                      style={{ flex: 1, padding: "9px 10px", borderRadius: "10px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                    />
                    <button type="submit" style={{ padding: "9px 12px", borderRadius: "10px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}>
                      Agregar
                    </button>
                  </form>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "2px" }}>
                    {posts.map((p, idx) => (
                      <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                        {p.image_url && <img src={p.image_url} alt="Captura" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pestaña Perfil (con el formato de la última captura) */}
              {navTab === "profile" && (
                <div style={{ display: "grid", gap: "12px" }}>
                  {/* Barra superior del perfil */}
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

                  {/* Avatar + contadores */}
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
                        onClick={() => setStoryOpen(true)}
                        style={{
                          width: "76px",
                          height: "76px",
                          borderRadius: "999px",
                          padding: "2px",
                          background: "linear-gradient(135deg, #581C87, #DB2777)",
                          border: "none",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "999px",
                            backgroundColor: theme.elevated,
                            color: theme.text,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 900,
                            fontSize: "20px",
                          }}
                        >
                          {activeHandle.slice(0, 2).toUpperCase()}
                        </div>
                      </button>
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{posts.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>publicaciones</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{friendRequests.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidores</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{conversationPeers.length}</div>
                        <div style={{ fontSize: "11px", color: theme.muted }}>seguidos</div>
                      </div>
                    </div>
                  </div>

                  {/* Nombre, estrellas doradas con borde negro, bio y música */}
                  <div style={{ display: "grid", gap: "4px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: 700, fontSize: "14px" }}>{displayName}</span>
                      <GoldStarRow count={warningStars} max={5} size={16} />
                    </div>
                    <div style={{ fontSize: "13px", lineHeight: 1.35 }}>{bioText}</div>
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
                    <div style={{ display: "grid", gap: "8px", padding: "10px", borderRadius: "12px", backgroundColor: theme.card, border: `1px solid ${theme.border}` }}>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nombre"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={bioText}
                        onChange={(e) => setBioText(e.target.value)}
                        placeholder="Biografía"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <input
                        type="text"
                        value={noteBubble}
                        onChange={(e) => setNoteBubble(e.target.value)}
                        placeholder="Estado / nota"
                        style={{ padding: "8px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.inputBg, color: theme.text, fontSize: "12px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setEditingProfile(false)}
                        style={{ padding: "8px", borderRadius: "8px", border: "none", backgroundColor: theme.accentPurple, color: "#FFFFFF", fontWeight: 700, fontSize: "12px", cursor: "pointer" }}
                      >
                        Guardar perfil
                      </button>
                    </div>
                  )}

                  {/* Botones Editar y Compartir perfil */}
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
                      Editar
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

                  {/* Historias destacadas */}
                  <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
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

                  {/* Subpestañas del perfil */}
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

                  {/* Grilla o estado vacío "Crea tu primera publicación" */}
                  {posts.length === 0 ? (
                    <div style={{ padding: "26px 12px", textAlign: "center", display: "grid", gap: "8px", justifyItems: "center" }}>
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
                      {posts.map((p, idx) => (
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: theme.elevated }}>
                          {p.image_url && <img src={p.image_url} alt="Publicación" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pestaña Ajustes */}
              {navTab === "settings" && (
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

            {/* Barra inferior con 5 accesos */}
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
                    setActiveChatPeer(null);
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
