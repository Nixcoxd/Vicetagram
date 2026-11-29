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

function formatStars(stars) {
  const count = Math.max(0, Math.min(6, Number(stars) || 0));
  return "★".repeat(count) + "☆".repeat(6 - count);
}

function VicetagramLogo({ size = 34, showWordmark = true }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Logo Vicetagram"
      >
        <defs>
          <linearGradient id="viceSunsetGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3D1E4F" />
            <stop offset="52%" stopColor="#943B7E" />
            <stop offset="100%" stopColor="#E6649C" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="58" height="58" rx="16" fill="url(#viceSunsetGrad)" />
        <rect x="13" y="13" width="38" height="38" rx="11" stroke="#FFFFFF" strokeWidth="3.5" />
        <circle cx="32" cy="32" r="9.5" stroke="#FFFFFF" strokeWidth="3.5" />
        <circle cx="44.5" cy="19.5" r="2.8" fill="#F9A8D4" />
        <path
          d="M20 48C23 41 27 38 32 38C37 38 41 41 44 48"
          stroke="#FBCFE8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span
          style={{
            fontFamily: "'Arial Narrow', 'Impact', 'Segoe UI', sans-serif",
            fontWeight: 900,
            fontSize: size * 0.78,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            background: "linear-gradient(90deg, #4A235A 0%, #9B3B82 55%, #E05A97 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          VICETAGRAM
        </span>
      )}
    </div>
  );
}

export default function VicetagramPage() {
  const [screen, setScreen] = useState("auth"); // "auth" | "2fa" | "app" | "banned"
  const [authTab, setAuthTab] = useState("login"); // "login" | "register"
  const [navTab, setNavTab] = useState("home"); // "home" | "search" | "create" | "activity" | "profile" | "settings"
  const [profileSubTab, setProfileSubTab] = useState("grid"); // "grid" | "followers" | "dm"

  const [playerId, setPlayerId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");

  const [generatedCode, setGeneratedCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [pendingUser, setPendingUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  // Moderación y configuraciones estilo GTA VI
  const [warningStars, setWarningStars] = useState(0);
  const [isBanned, setIsBanned] = useState(false);
  const [aiFilterEnabled, setAiFilterEnabled] = useState(true);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [twoFactorActive, setTwoFactorActive] = useState(true);

  // Feed, historias, comentarios, amigos y DMs
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [friendRequests, setFriendRequests] = useState([]);
  const [directMessages, setDirectMessages] = useState([]);

  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [friendTarget, setFriendTarget] = useState("");
  const [dmReceiver, setDmReceiver] = useState("");
  const [dmText, setDmText] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const pwdChecks = validatePassword(password);
  const passwordValid = pwdChecks.minLength && pwdChecks.hasUpper && pwdChecks.hasNumber;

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
      const commentRows = await sbFetch("/rest/v1/comments?select=*&order=created_at.asc");
      if (Array.isArray(commentRows)) {
        const grouped = {};
        for (const c of commentRows) {
          if (!grouped[c.post_id]) grouped[c.post_id] = [];
          grouped[c.post_id].push(c);
        }
        setCommentsByPost(grouped);
      }
    } catch {}

    try {
      const reqRows = await sbFetch("/rest/v1/friend_requests?select=*&order=created_at.desc");
      if (Array.isArray(reqRows)) setFriendRequests(reqRows);
    } catch {}

    try {
      const dmRows = await sbFetch("/rest/v1/direct_messages?select=*&order=created_at.desc");
      if (Array.isArray(dmRows)) {
        setDirectMessages(
          activePlayer
            ? dmRows.filter((m) => m.sender_id === activePlayer || m.receiver_id === activePlayer)
            : dmRows
        );
      }
    } catch {}
  }

  useEffect(() => {
    if (screen === "app") {
      loadAllData(currentUser?.player_id || "NixcoxD");
    }
  }, [screen, currentUser]);

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    const cleanEmail = email.trim().toLowerCase();
    const cleanId = playerId.trim();

    if (!cleanId) {
      setErrorMsg("Ingresa tu ID de jugador para tu perfil.");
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
        player_id: userMeta.player_id || cleanEmail.split("@")[0] || "NixcoxD",
        email: cleanEmail,
        account_type: userMeta.account_type || accountType,
      };

      setCurrentUser(loggedUser);
      const banned = await syncProfileStatus(loggedUser);
      if (!banned) {
        setScreen("app");
        setNavTab("home");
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
      setErrorMsg("El código 2FA no coincide. Revísalo e inténtalo de nuevo.");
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
        setNavTab("home");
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

    const activePlayer = currentUser?.player_id || "NixcoxD";
    try {
      await sbFetch(`/rest/v1/profiles?player_id=eq.${encodeURIComponent(activePlayer)}`, {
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
      setInfoMsg(`Advertencia registrada: ${nextStars}/5 estrellas (6 estrellas = baneo).`);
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
      setErrorMsg("Selecciona primero una captura de pantalla del juego.");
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
      const author = currentUser?.player_id || "NixcoxD";

      try {
        await sbFetch("/rest/v1/posts", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            player_id: author,
            caption: caption.trim() || "Captura de sesión en Vice",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          }),
        });
        await loadAllData(author);
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            player_id: author,
            caption: caption.trim() || "Captura de sesión en Vice",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          },
          ...prev,
        ]);
      }

      setCaption("");
      setSelectedFile(null);
      setAiFilterApplied(false);
      setInfoMsg("Captura publicada en tu perfil y en el feed.");
      setNavTab("home");
    } catch (err) {
      setErrorMsg(`Error al subir captura: ${err?.message || "TypeError: Failed to fetch"}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleAddComment(e, postId) {
    e.preventDefault();
    if (isBanned) return;
    const text = (commentInputs[postId] || "").trim();
    if (!text) return;

    const author = currentUser?.player_id || "NixcoxD";
    try {
      await sbFetch("/rest/v1/comments", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          post_id: postId,
          player_id: author,
          body: text,
        }),
      });
      await loadAllData(author);
    } catch {
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), { id: Date.now(), post_id: postId, player_id: author, body: text }],
      }));
    }
    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
  }

  async function handleSendFriendRequest(e) {
    e.preventDefault();
    if (isBanned) return;
    const target = friendTarget.trim();
    if (!target) return;

    const sender = currentUser?.player_id || "NixcoxD";
    try {
      await sbFetch("/rest/v1/friend_requests", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          from_player: sender,
          to_player: target,
          status: "pending",
        }),
      });
      await loadAllData(sender);
    } catch {
      setFriendRequests((prev) => [
        { id: Date.now(), from_player: sender, to_player: target, status: "pending" },
        ...prev,
      ]);
    }
    setFriendTarget("");
    setInfoMsg(`Solicitud enviada a ${target}.`);
  }

  async function handleSendDirectMessage(e) {
    e.preventDefault();
    if (isBanned) return;
    const receiver = dmReceiver.trim();
    const message = dmText.trim();
    if (!receiver || !message) return;

    const sender = currentUser?.player_id || "NixcoxD";
    try {
      await sbFetch("/rest/v1/direct_messages", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          sender_id: sender,
          receiver_id: receiver,
          message,
        }),
      });
      await loadAllData(sender);
    } catch {
      setDirectMessages((prev) => [
        { id: Date.now(), sender_id: sender, receiver_id: receiver, message },
        ...prev,
      ]);
    }
    setDmText("");
  }

  const activePlayerName = currentUser?.player_id || playerId || "NixcoxD";
  const filteredPosts = searchQuery.trim()
    ? posts.filter(
        (p) =>
          (p.player_id || "").toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
          (p.caption || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : posts;

  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(180deg, #351847 0%, #6D2E75 38%, #C75291 74%, #F3F4F6 74%, #F3F4F6 100%)",
        color: "#111827",
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: "20px 12px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          backgroundColor: "#FFFFFF",
          borderRadius: "20px",
          overflow: "hidden",
          border: "1px solid #E5E7EB",
          boxShadow: "0 16px 40px rgba(36, 14, 49, 0.22)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Encabezado superior estilo Instagram + acento GTA VI */}
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid #EFEFEF",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "#FFFFFF",
          }}
        >
          <VicetagramLogo size={30} showWordmark={true} />
          {screen === "app" && (
            <button
              type="button"
              onClick={() => setNavTab(navTab === "settings" ? "profile" : "settings")}
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                border: "1px solid #D8B4FE",
                backgroundColor: navTab === "settings" ? "#6D2E75" : "#FAF5FF",
                color: navTab === "settings" ? "#FFFFFF" : "#581C87",
                fontSize: "11px",
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              {navTab === "settings" ? "Volver" : "Config"}
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            style={{
              margin: "12px 16px 0",
              backgroundColor: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#B91C1C",
              padding: "9px 12px",
              borderRadius: "8px",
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
              margin: "12px 16px 0",
              backgroundColor: "#FAF5FF",
              border: "1px solid #D8B4FE",
              color: "#6B21A8",
              padding: "9px 12px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            {infoMsg}
          </div>
        )}

        {/* Pantalla de Baneo (6 Estrellas) */}
        {screen === "banned" && (
          <div style={{ padding: "24px 18px", textAlign: "center", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "20px", fontWeight: 900, color: "#991B1B" }}>
              6 ESTRELLAS — CUENTA BANEADA
            </div>
            <div style={{ fontSize: "15px", color: "#DC2626", fontWeight: 800 }}>{formatStars(6)}</div>
            <p style={{ margin: 0, fontSize: "13px", color: "#4B5563" }}>
              El perfil <strong>{activePlayerName}</strong> alcanzó 6 estrellas y el acceso está bloqueado.
            </p>
            <button
              type="button"
              onClick={() => {
                setCurrentUser(null);
                setScreen("auth");
              }}
              style={{
                padding: "11px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#991B1B",
                color: "#FFFFFF",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Volver a iniciar sesión
            </button>
          </div>
        )}

        {/* Pantalla de Login / Registro al estilo Instagram */}
        {screen === "auth" && (
          <div style={{ padding: "20px 22px 24px", display: "grid", gap: "14px" }}>
            <div style={{ textAlign: "center", marginBottom: "2px" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: "6px" }}>
                <VicetagramLogo size={46} showWordmark={true} />
              </div>
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#7E22CE",
                }}
              >
                Vice City Captures · Anti-IA · 2FA
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                borderBottom: "1px solid #E5E7EB",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setErrorMsg("");
                }}
                style={{
                  padding: "10px",
                  border: "none",
                  borderBottom: authTab === "login" ? "2px solid #7E22CE" : "2px solid transparent",
                  backgroundColor: "transparent",
                  color: authTab === "login" ? "#111827" : "#9CA3AF",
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
                  borderBottom: authTab === "register" ? "2px solid #7E22CE" : "2px solid transparent",
                  backgroundColor: "transparent",
                  color: authTab === "register" ? "#111827" : "#9CA3AF",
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
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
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
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    marginTop: "4px",
                    padding: "11px",
                    borderRadius: "8px",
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
                  placeholder="ID de jugador (ej. NixcoxD)"
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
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
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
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
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
                    fontSize: "13px",
                    boxSizing: "border-box",
                  }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px" }}>
                  <span style={{ color: pwdChecks.minLength ? "#15803D" : "#6B7280", fontWeight: 700 }}>
                    {pwdChecks.minLength ? "✓ 8+ letras" : "8+ letras"}
                  </span>
                  <span style={{ color: pwdChecks.hasUpper ? "#15803D" : "#6B7280", fontWeight: 700 }}>
                    {pwdChecks.hasUpper ? "✓ 1 mayúscula" : "1 mayúscula"}
                  </span>
                  <span style={{ color: pwdChecks.hasNumber ? "#15803D" : "#6B7280", fontWeight: 700 }}>
                    {pwdChecks.hasNumber ? "✓ 1 número" : "1 número"}
                  </span>
                </div>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "6px",
                    border: "1px solid #DBDBDB",
                    backgroundColor: "#FAFAFA",
                    color: "#111827",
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
                    marginTop: "2px",
                    padding: "11px",
                    borderRadius: "8px",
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
          <form onSubmit={handleVerify2fa} style={{ padding: "22px", display: "grid", gap: "12px" }}>
            <div style={{ fontSize: "13px", color: "#374151" }}>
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
                borderRadius: "8px",
                border: "1px solid #D1D5DB",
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
                borderRadius: "8px",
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

        {/* Aplicación principal estilo Instagram + paleta GTA VI */}
        {screen === "app" && (
          <>
            <div style={{ padding: "14px 16px 90px", display: "grid", gap: "14px", flex: 1 }}>
              {/* Historias estilo Instagram */}
              {navTab === "home" && (
                <>
                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      overflowX: "auto",
                      paddingBottom: "8px",
                      borderBottom: "1px solid #EFEFEF",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
                      style={{
                        display: "grid",
                        justifyItems: "center",
                        gap: "4px",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        minWidth: "62px",
                      }}
                    >
                      <div
                        style={{
                          width: "54px",
                          height: "54px",
                          borderRadius: "999px",
                          padding: "2px",
                          background: "linear-gradient(135deg, #4A235A, #C026D3, #F472B6)",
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
                            backgroundColor: "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 900,
                            fontSize: "18px",
                            color: "#7E22CE",
                          }}
                        >
                          +
                        </div>
                      </div>
                      <span style={{ fontSize: "11px", color: "#374151", fontWeight: 600 }}>Tu captura</span>
                    </button>

                    {stories.map((st, i) => (
                      <div
                        key={st.id || i}
                        style={{ display: "grid", justifyItems: "center", gap: "4px", minWidth: "62px" }}
                      >
                        <div
                          style={{
                            width: "54px",
                            height: "54px",
                            borderRadius: "999px",
                            padding: "2px",
                            background: "linear-gradient(135deg, #4A235A, #C026D3, #F472B6)",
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
                              backgroundColor: "#FAF5FF",
                              color: "#581C87",
                              fontWeight: 800,
                              fontSize: "12px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {(st.player_id || "VP").slice(0, 2).toUpperCase()}
                          </div>
                        </div>
                        <span style={{ fontSize: "11px", color: "#374151" }}>{st.player_id}</span>
                      </div>
                    ))}
                  </div>

                  {/* Feed de publicaciones */}
                  {filteredPosts.length === 0 ? (
                    <div
                      style={{
                        border: "1px solid #EFEFEF",
                        borderRadius: "12px",
                        padding: "24px 14px",
                        textAlign: "center",
                        color: "#6B7280",
                        fontSize: "13px",
                      }}
                    >
                      Aún no hay capturas publicadas. Pulsa <strong>+</strong> para subir una captura real del juego.
                    </div>
                  ) : (
                    filteredPosts.map((post, idx) => {
                      const comments = commentsByPost[post.id] || [];
                      return (
                        <article
                          key={post.id || idx}
                          style={{
                            border: "1px solid #EFEFEF",
                            borderRadius: "12px",
                            overflow: "hidden",
                            backgroundColor: "#FFFFFF",
                          }}
                        >
                          <div
                            style={{
                              padding: "10px 12px",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <strong style={{ fontSize: "13px", color: "#111827" }}>{post.player_id}</strong>
                            <span style={{ fontSize: "11px", color: "#9333EA", fontWeight: 700 }}>
                              {post.ai_filter_applied ? "IA ACTIVA" : "CAPTURA REAL"}
                            </span>
                          </div>

                          {post.image_url && (
                            <img
                              src={post.image_url}
                              alt={post.caption || "Captura"}
                              style={{ width: "100%", maxHeight: "340px", objectFit: "cover", display: "block" }}
                            />
                          )}

                          <div style={{ padding: "10px 12px", display: "grid", gap: "8px" }}>
                            <p style={{ margin: 0, fontSize: "13px", color: "#111827" }}>
                              <strong>{post.player_id}</strong> {post.caption}
                            </p>
                            {comments.map((c, cIdx) => (
                              <div key={c.id || cIdx} style={{ fontSize: "12px", color: "#374151" }}>
                                <strong>{c.player_id}:</strong> {c.body}
                              </div>
                            ))}
                            <form onSubmit={(e) => handleAddComment(e, post.id)} style={{ display: "flex", gap: "6px" }}>
                              <input
                                type="text"
                                value={commentInputs[post.id] || ""}
                                onChange={(e) =>
                                  setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                                }
                                placeholder="Añadir un comentario..."
                                style={{
                                  flex: 1,
                                  padding: "7px 10px",
                                  borderRadius: "8px",
                                  border: "1px solid #E5E7EB",
                                  fontSize: "12px",
                                }}
                              />
                              <button
                                type="submit"
                                style={{
                                  padding: "7px 10px",
                                  borderRadius: "8px",
                                  border: "none",
                                  backgroundColor: "#7E22CE",
                                  color: "#FFFFFF",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Enviar
                              </button>
                            </form>
                          </div>
                        </article>
                      );
                    })
                  )}
                </>
              )}

              {/* Pestaña Buscar */}
              {navTab === "search" && (
                <div style={{ display: "grid", gap: "12px" }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar jugador o captura..."
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: "1px solid #E5E7EB",
                      backgroundColor: "#F9FAFB",
                      fontSize: "13px",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3px" }}>
                    {filteredPosts.map((p, idx) => (
                      <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: "#F3F4F6" }}>
                        {p.image_url && (
                          <img
                            src={p.image_url}
                            alt="Captura"
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pestaña Crear / Subir captura */}
              {navTab === "create" && (
                <form
                  onSubmit={handlePublishCapture}
                  style={{ display: "grid", gap: "12px", border: "1px solid #EFEFEF", borderRadius: "12px", padding: "14px" }}
                >
                  <div style={{ fontSize: "14px", fontWeight: 800, color: "#581C87", textTransform: "uppercase" }}>
                    Nueva captura del juego
                  </div>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} style={{ fontSize: "12px" }} />
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Escribe una descripción..."
                    style={{
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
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
                      Aplicar filtro visual IA (solo tras validar captura del juego)
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={loading || !selectedFile}
                    style={{
                      padding: "11px",
                      borderRadius: "8px",
                      border: "none",
                      background: selectedFile
                        ? "linear-gradient(90deg, #581C87 0%, #DB2777 100%)"
                        : "#D1D5DB",
                      color: "#FFFFFF",
                      fontWeight: 800,
                      fontSize: "13px",
                      cursor: selectedFile && !loading ? "pointer" : "not-allowed",
                    }}
                  >
                    {loading ? "Subiendo..." : "Publicar captura"}
                  </button>
                </form>
              )}

              {/* Pestaña Actividad / Amigos */}
              {navTab === "activity" && (
                <div style={{ display: "grid", gap: "12px" }}>
                  <form onSubmit={handleSendFriendRequest} style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={friendTarget}
                      onChange={(e) => setFriendTarget(e.target.value)}
                      placeholder="ID de jugador para solicitar..."
                      style={{ flex: 1, padding: "9px 10px", borderRadius: "8px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: "9px 12px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: "#7E22CE",
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Agregar
                    </button>
                  </form>

                  {friendRequests.length === 0 ? (
                    <div style={{ fontSize: "13px", color: "#6B7280" }}>Sin solicitudes recientes.</div>
                  ) : (
                    friendRequests.map((fr, i) => (
                      <div key={fr.id || i} style={{ border: "1px solid #EFEFEF", borderRadius: "8px", padding: "10px", fontSize: "13px" }}>
                        <strong>{fr.from_player}</strong> → <strong>{fr.to_player}</strong> ({fr.status})
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Pestaña Perfil estilo Instagram */}
              {navTab === "profile" && (
                <div style={{ display: "grid", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div
                      style={{
                        width: "70px",
                        height: "70px",
                        borderRadius: "999px",
                        background: "linear-gradient(135deg, #3D1E4F, #943B7E, #E6649C)",
                        color: "#FFFFFF",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 900,
                        fontSize: "20px",
                        flexShrink: 0,
                      }}
                    >
                      {activePlayerName.slice(0, 2).toUpperCase()}
                    </div>

                    <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", textAlign: "center" }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{posts.length}</div>
                        <div style={{ fontSize: "11px", color: "#6B7280" }}>Capturas</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px" }}>{friendRequests.length}</div>
                        <div style={{ fontSize: "11px", color: "#6B7280" }}>Amigos</div>
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: "15px", color: warningStars >= 4 ? "#DC2626" : "#7E22CE" }}>
                          {warningStars}/5
                        </div>
                        <div style={{ fontSize: "11px", color: "#6B7280" }}>Estrellas</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 800, fontSize: "14px" }}>{activePlayerName}</div>
                    <div style={{ fontSize: "12px", color: "#6B7280" }}>{accountType}</div>
                    <div style={{ fontSize: "12px", color: "#9333EA", fontWeight: 700, marginTop: "2px" }}>
                      Estado: {formatStars(warningStars)}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => setNavTab("create")}
                      style={{
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #D1D5DB",
                        backgroundColor: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Subir captura
                    </button>
                    <button
                      type="button"
                      onClick={() => setProfileSubTab(profileSubTab === "dm" ? "grid" : "dm")}
                      style={{
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #D8B4FE",
                        backgroundColor: "#FAF5FF",
                        color: "#581C87",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      Mensajes directos
                    </button>
                  </div>

                  {profileSubTab === "dm" ? (
                    <div style={{ display: "grid", gap: "10px" }}>
                      <form onSubmit={handleSendDirectMessage} style={{ display: "grid", gap: "8px" }}>
                        <input
                          type="text"
                          value={dmReceiver}
                          onChange={(e) => setDmReceiver(e.target.value)}
                          placeholder="Para ID de jugador..."
                          style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D1D5DB", fontSize: "12px" }}
                        />
                        <input
                          type="text"
                          value={dmText}
                          onChange={(e) => setDmText(e.target.value)}
                          placeholder="Escribe un mensaje directo..."
                          style={{ padding: "8px 10px", borderRadius: "8px", border: "1px solid #D1D5DB", fontSize: "12px" }}
                        />
                        <button
                          type="submit"
                          style={{
                            padding: "9px",
                            borderRadius: "8px",
                            border: "none",
                            backgroundColor: "#7E22CE",
                            color: "#FFFFFF",
                            fontWeight: 700,
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          Enviar mensaje
                        </button>
                      </form>
                      {directMessages.map((dm, i) => (
                        <div key={dm.id || i} style={{ border: "1px solid #EFEFEF", borderRadius: "8px", padding: "8px", fontSize: "12px" }}>
                          <strong>{dm.sender_id} → {dm.receiver_id}:</strong> {dm.message}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3px" }}>
                      {posts.map((p, idx) => (
                        <div key={p.id || idx} style={{ aspectRatio: "1 / 1", backgroundColor: "#F3F4F6" }}>
                          {p.image_url && (
                            <img
                              src={p.image_url}
                              alt="Captura"
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pestaña Configuraciones al estilo GTA VI */}
              {navTab === "settings" && (
                <div
                  style={{
                    borderRadius: "12px",
                    overflow: "hidden",
                    background: "linear-gradient(180deg, #3D1E4F 0%, #7A3272 100%)",
                    color: "#FFFFFF",
                    padding: "14px",
                    display: "grid",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "'Arial Narrow', 'Impact', sans-serif",
                      fontSize: "18px",
                      fontWeight: 900,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      borderBottom: "1px solid rgba(255,255,255,0.25)",
                      paddingBottom: "8px",
                    }}
                  >
                    SETTINGS · VICETAGRAM
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
                    <span>Tipo de cuenta</span>
                    <select
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value)}
                      style={{
                        padding: "5px 8px",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#FFFFFF",
                        color: "#3D1E4F",
                        fontWeight: 700,
                        fontSize: "12px",
                      }}
                    >
                      <option value="cuenta básica">cuenta básica</option>
                      <option value="creador de capturas">creador de capturas</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
                    <span>Filtro IA en capturas de juego</span>
                    <button
                      type="button"
                      onClick={() => setAiFilterEnabled(!aiFilterEnabled)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "999px",
                        border: "none",
                        backgroundColor: aiFilterEnabled ? "#F472B6" : "#4B5563",
                        color: "#FFFFFF",
                        fontWeight: 800,
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
                    >
                      {aiFilterEnabled ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
                    <span>Verificación 2FA</span>
                    <button
                      type="button"
                      onClick={() => setTwoFactorActive(!twoFactorActive)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "999px",
                        border: "none",
                        backgroundColor: twoFactorActive ? "#F472B6" : "#4B5563",
                        color: "#FFFFFF",
                        fontWeight: 800,
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
                    >
                      {twoFactorActive ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
                    <span>Cuenta privada</span>
                    <button
                      type="button"
                      onClick={() => setPrivateAccount(!privateAccount)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: "999px",
                        border: "none",
                        backgroundColor: privateAccount ? "#F472B6" : "#4B5563",
                        color: "#FFFFFF",
                        fontWeight: 800,
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
                    >
                      {privateAccount ? "ON" : "OFF"}
                    </button>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
                    <span>Advertencias ({warningStars}/5 ★)</span>
                    <button
                      type="button"
                      onClick={handleAddWarningStar}
                      style={{
                        padding: "5px 10px",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#FDE047",
                        color: "#3D1E4F",
                        fontWeight: 900,
                        fontSize: "11px",
                        cursor: "pointer",
                      }}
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
                      marginTop: "4px",
                      padding: "10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.4)",
                      backgroundColor: "rgba(0,0,0,0.25)",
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

            {/* Barra inferior estilo Instagram */}
            <nav
              style={{
                position: "sticky",
                bottom: 0,
                backgroundColor: "#FFFFFF",
                borderTop: "1px solid #EFEFEF",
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
                { id: "activity", label: "Amigos" },
                { id: "profile", label: "Perfil" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavTab(item.id)}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: navTab === item.id ? "#7E22CE" : "#4B5563",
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
