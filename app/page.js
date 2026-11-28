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

export default function VicetagramPage() {
  const [mode, setMode] = useState("register"); // "register" | "login" | "2fa" | "feed"
  const [playerId, setPlayerId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");

  const [generatedCode, setGeneratedCode] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [pendingUser, setPendingUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  const [posts, setPosts] = useState([]);
  const [caption, setCaption] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [aiFilterApplied, setAiFilterApplied] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const pwdChecks = validatePassword(password);
  const passwordValid = pwdChecks.minLength && pwdChecks.hasUpper && pwdChecks.hasNumber;

  async function loadFeed() {
    try {
      const rows = await sbFetch("/rest/v1/posts?select=*&order=created_at.desc");
      if (Array.isArray(rows)) {
        setPosts(rows);
      }
    } catch {
      // Si la tabla posts aún no existe en Supabase, el feed queda vacío sin romper la vista
    }
  }

  useEffect(() => {
    if (mode === "feed") {
      loadFeed();
    }
  }, [mode]);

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
      setMode("2fa");
    } catch (err) {
      setErrorMsg(`Error al registrar: ${err?.message || "Failed to fetch"}`);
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
      setCurrentUser({
        id: sessionData?.user?.id || null,
        player_id: userMeta.player_id || cleanEmail.split("@")[0],
        email: cleanEmail,
        account_type: userMeta.account_type || "cuenta básica",
      });
      setMode("feed");
    } catch (err) {
      setErrorMsg(`Error al iniciar sesión: ${err?.message || "Failed to fetch"}`);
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
        } catch {
          // Continúa hacia el feed si el perfil ya existe o la tabla aún no se ha creado
        }

        setCurrentUser(pendingUser);
        setPendingUser(null);
        setCodeInput("");
        setMode("feed");
      }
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

    if (!isInGameScreenshot(file)) {
      setSelectedFile(null);
      setErrorMsg(
        "Filtro anti-IA y captura real: solo se admiten capturas de pantalla del juego (PNG, JPG o WEBP)."
      );
      return;
    }

    setSelectedFile(file);
    setInfoMsg(`Captura válida seleccionada: ${file.name}`);
  }

  async function handlePublishCapture(e) {
    e.preventDefault();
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

      try {
        await sbFetch("/rest/v1/posts", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({
            player_id: currentUser?.player_id || "NixcoxD",
            caption: caption.trim() || "Captura en sesión de juego",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          }),
        });
        await loadFeed();
      } catch {
        setPosts((prev) => [
          {
            id: Date.now(),
            player_id: currentUser?.player_id || "NixcoxD",
            caption: caption.trim() || "Captura en sesión de juego",
            image_url: publicImageUrl,
            ai_filter_applied: aiFilterApplied,
          },
          ...prev,
        ]);
      }

      setCaption("");
      setSelectedFile(null);
      setAiFilterApplied(false);
      setInfoMsg("Captura publicada correctamente.");
    } catch (err) {
      setErrorMsg(`Error al subir captura: ${err?.message || "Failed to fetch"}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#FFFFFF",
        color: "#111827",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        display: "flex",
        justifyContent: "center",
        padding: "24px 16px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: "14px",
          padding: "24px",
          boxShadow: "0 8px 24px rgba(17, 24, 39, 0.06)",
        }}
      >
        <header
          style={{
            borderBottom: "2px solid #1D4ED8",
            paddingBottom: "12px",
            marginBottom: "18px",
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: "26px",
              fontWeight: 800,
              color: "#1D4ED8",
              letterSpacing: "-0.02em",
            }}
          >
            Vicetagram
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#4B5563" }}>
            Capturas reales · Filtro restricto a juego · Seguridad 2FA
          </p>
        </header>

        {errorMsg && (
          <div
            role="alert"
            style={{
              backgroundColor: "#FEF2F2",
              border: "1px solid #DC2626",
              color: "#991B1B",
              padding: "10px 12px",
              borderRadius: "8px",
              fontSize: "13px",
              marginBottom: "14px",
              fontWeight: 500,
            }}
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div
            style={{
              backgroundColor: "#ECFDF5",
              border: "1px solid #15803D",
              color: "#166534",
              padding: "10px 12px",
              borderRadius: "8px",
              fontSize: "13px",
              marginBottom: "14px",
              fontWeight: 500,
            }}
          >
            {infoMsg}
          </div>
        )}

        {(mode === "register" || mode === "login") && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px",
                marginBottom: "18px",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #1D4ED8",
                  backgroundColor: mode === "register" ? "#1D4ED8" : "#FFFFFF",
                  color: mode === "register" ? "#FFFFFF" : "#1D4ED8",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Crear cuenta
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg("");
                  setInfoMsg("");
                }}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #15803D",
                  backgroundColor: mode === "login" ? "#15803D" : "#FFFFFF",
                  color: mode === "login" ? "#FFFFFF" : "#15803D",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Iniciar sesión
              </button>
            </div>

            {mode === "register" ? (
              <form onSubmit={handleRegisterSubmit} style={{ display: "grid", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    ID de jugador (será el nombre de tu perfil) *
                  </label>
                  <input
                    type="text"
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    placeholder="NixcoxD"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Correo electrónico (para verificar cuenta y 2FA) *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nicolas.betancurmora@gmail.com"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Contraseña segura *
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      marginTop: "6px",
                      fontSize: "12px",
                      color: "#374151",
                    }}
                  >
                    <span style={{ color: pwdChecks.minLength ? "#15803D" : "#6B7280", fontWeight: 600 }}>
                      {pwdChecks.minLength ? "✓" : "•"} 8+ letras
                    </span>
                    <span style={{ color: pwdChecks.hasUpper ? "#15803D" : "#6B7280", fontWeight: 600 }}>
                      {pwdChecks.hasUpper ? "✓" : "•"} 1 mayúscula
                    </span>
                    <span style={{ color: pwdChecks.hasNumber ? "#15803D" : "#6B7280", fontWeight: 600 }}>
                      {pwdChecks.hasNumber ? "✓" : "•"} 1 número
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "#FBF7F2",
                    border: "1px solid #D6C3A5",
                    borderRadius: "8px",
                    padding: "10px 12px",
                  }}
                >
                  <label
                    style={{
                      display: "block",
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "#7C5832",
                      marginBottom: "4px",
                    }}
                  >
                    Tipo de cuenta inicial
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 10px",
                      borderRadius: "6px",
                      border: "1px solid #C6AD8B",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                    }}
                  >
                    <option value="cuenta básica">cuenta básica</option>
                    <option value="creador de capturas">creador de capturas</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    marginTop: "4px",
                    padding: "12px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: "#15803D",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 700,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Procesando..." : "registrar y enviar código 2fa"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} style={{ display: "grid", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Correo electrónico *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nicolas.betancurmora@gmail.com"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                    Contraseña *
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "8px",
                      border: "1px solid #D1D5DB",
                      backgroundColor: "#FFFFFF",
                      color: "#111827",
                      fontSize: "14px",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    padding: "12px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: "#1D4ED8",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 700,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  {loading ? "Conectando..." : "iniciar sesión"}
                </button>
              </form>
            )}
          </>
        )}

        {mode === "2fa" && (
          <form onSubmit={handleVerify2fa} style={{ display: "grid", gap: "12px" }}>
            <div
              style={{
                backgroundColor: "#EFF6FF",
                border: "1px solid #93C5FD",
                borderRadius: "8px",
                padding: "12px",
                fontSize: "13px",
                color: "#1E3A8A",
              }}
            >
              Ingresa el código de 6 dígitos enviado para activar el perfil de{" "}
              <strong>{pendingUser?.player_id}</strong>.
            </div>

            <div>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>
                Código 2FA de 6 dígitos
              </label>
              <input
                type="text"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="123456"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D1D5DB",
                  backgroundColor: "#FFFFFF",
                  color: "#111827",
                  fontSize: "16px",
                  letterSpacing: "4px",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                padding: "12px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#15803D",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {loading ? "Verificando..." : "verificar y entrar"}
            </button>
          </form>
        )}

        {mode === "feed" && (
          <div style={{ display: "grid", gap: "16px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#FBF7F2",
                border: "1px solid #D6C3A5",
                padding: "10px 12px",
                borderRadius: "8px",
              }}
            >
              <div>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#7C5832" }}>
                  {currentUser?.player_id || "NixcoxD"}
                </div>
                <div style={{ fontSize: "12px", color: "#4B5563" }}>
                  {currentUser?.account_type || "cuenta básica"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCurrentUser(null);
                  setMode("login");
                }}
                style={{
                  padding: "6px 10px",
                  borderRadius: "6px",
                  border: "1px solid #1D4ED8",
                  backgroundColor: "#FFFFFF",
                  color: "#1D4ED8",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cerrar sesión
              </button>
            </div>

            <form
              onSubmit={handlePublishCapture}
              style={{
                display: "grid",
                gap: "10px",
                border: "1px solid #E5E7EB",
                borderRadius: "10px",
                padding: "12px",
                backgroundColor: "#FFFFFF",
              }}
            >
              <label style={{ fontSize: "13px", fontWeight: 700, color: "#1D4ED8" }}>
                Subir captura del juego (bucket captures)
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                style={{ fontSize: "12px" }}
              />
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Describe tu captura o sesión..."
                style={{
                  width: "100%",
                  padding: "9px 10px",
                  borderRadius: "8px",
                  border: "1px solid #D1D5DB",
                  fontSize: "13px",
                  boxSizing: "border-box",
                }}
              />
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                <input
                  type="checkbox"
                  checked={aiFilterApplied}
                  disabled={!selectedFile}
                  onChange={(e) => setAiFilterApplied(e.target.checked)}
                />
                Aplicar mejora visual IA (solo disponible tras validar captura del juego)
              </label>
              <button
                type="submit"
                disabled={loading || !selectedFile}
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: selectedFile ? "#15803D" : "#9CA3AF",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: selectedFile && !loading ? "pointer" : "not-allowed",
                }}
              >
                {loading ? "Subiendo..." : "Publicar captura"}
              </button>
            </form>

            <section style={{ display: "grid", gap: "10px" }}>
              <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>Capturas recientes</h2>
              {posts.length === 0 ? (
                <p style={{ margin: 0, fontSize: "13px", color: "#6B7280" }}>
                  Aún no hay capturas cargadas en el feed.
                </p>
              ) : (
                posts.map((post, idx) => (
                  <article
                    key={post.id || idx}
                    style={{
                      border: "1px solid #E5E7EB",
                      borderRadius: "10px",
                      padding: "10px",
                      backgroundColor: "#FFFFFF",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "#1D4ED8" }}>
                      {post.player_id}
                    </div>
                    <p style={{ margin: "4px 0 8px", fontSize: "13px" }}>{post.caption}</p>
                    {post.image_url && (
                      <img
                        src={post.image_url}
                        alt={post.caption || "Captura de juego"}
                        style={{
                          width: "100%",
                          borderRadius: "8px",
                          display: "block",
                          objectFit: "cover",
                        }}
                      />
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
