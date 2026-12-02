"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmationPending, setConfirmationPending] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("password_updated") === "1") {
      setMessage("Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión con la nueva contraseña.");
    } else if (params.get("error") === "auth_callback") {
      setError(params.get("reason") === "expired"
        ? "El enlace venció o ya fue utilizado. Solicita uno nuevo."
        : "No pudimos verificar el enlace. Solicita uno nuevo e inténtalo desde el mismo navegador.");
    }
  }, []);

  function recoveryRedirect() {
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", "/reset-password");
    callback.searchParams.set("flow", "recovery");
    return callback.toString();
  }

  function signupRedirect() {
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", "/");
    return callback.toString();
  }

  async function sendRecovery() {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Introduce un correo electrónico válido para recibir el enlace.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: recoveryRedirect(),
      });
      if (recoveryError) throw recoveryError;
      setMessage("Si la dirección puede recibir correos de Vicetagram, enviaremos un enlace para restablecer tu contraseña. Revisa también spam.");
    } catch (err) {
      setError(err?.message || "No se pudo solicitar la recuperación. Inténtalo nuevamente.");
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Introduce el correo utilizado al crear la cuenta.");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: cleanEmail,
        options: { emailRedirectTo: signupRedirect() },
      });
      if (resendError) throw resendError;
      setMessage("Si la cuenta necesita confirmación, enviaremos un nuevo correo. Revisa tu bandeja y spam.");
    } catch (err) {
      setError(err?.message || "No se pudo reenviar el correo de confirmación.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const cleanEmail = email.trim().toLowerCase();
    try {
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (authError) {
          if (/email not confirmed/i.test(authError.message || "")) {
            setConfirmationPending(true);
            throw new Error("Tu correo todavía no está confirmado. Revisa tu bandeja o solicita otro correo de verificación.");
          }
          throw authError;
        }
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
        router.refresh();
      } else {
        const cleanHandle = playerId.trim();
        if (!/^[a-zA-Z0-9_.]{3,24}$/.test(cleanHandle)) {
          throw new Error("El usuario debe tener entre 3 y 24 caracteres (letras, números, punto o guion bajo).");
        }
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
          throw new Error("La contraseña debe tener 8+ caracteres, una mayúscula y un número.");
        }
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: signupRedirect(),
            data: {
              player_id: cleanHandle,
              display_name: displayName.trim() || cleanHandle,
            },
          },
        });
        if (authError) throw authError;
        if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setConfirmationPending(true);
          setMessage("Cuenta creada. Te enviamos un correo para verificar la dirección antes de iniciar sesión. Abre el enlace desde este mismo navegador.");
          setPassword("");
        }
      }
    } catch (err) {
      setError(err?.message || "No se pudo completar la autenticación.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "linear-gradient(145deg,#09090b,#3b0764 55%,#831843)", color: "#fff", fontFamily: "system-ui,sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 420, padding: 28, borderRadius: 22, background: "rgba(12,12,14,.88)", border: "1px solid rgba(255,255,255,.16)", boxShadow: "0 24px 80px rgba(0,0,0,.4)" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontFamily: "Georgia,serif", fontStyle: "italic", fontWeight: 800, fontSize: 34 }}>Vicetagram</div>
          <p style={{ color: "#d4d4d8", fontSize: 13, marginTop: 8 }}>GTA VI Online · Tu comunidad</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", marginBottom: 20, borderBottom: "1px solid #3f3f46" }}>
          <button type="button" onClick={() => { setMode("login"); setError(""); setMessage(""); setConfirmationPending(false); }} style={{ padding: 12, color: "#fff", background: "transparent", border: 0, borderBottom: mode === "login" ? "2px solid #e879f9" : "2px solid transparent", fontWeight: 700 }}>Iniciar sesión</button>
          <button type="button" onClick={() => { setMode("signup"); setError(""); setMessage(""); setConfirmationPending(false); }} style={{ padding: 12, color: "#fff", background: "transparent", border: 0, borderBottom: mode === "signup" ? "2px solid #e879f9" : "2px solid transparent", fontWeight: 700 }}>Crear cuenta</button>
        </div>
        <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
          {mode === "signup" && <>
            <input required minLength={3} maxLength={24} value={playerId} onChange={e => setPlayerId(e.target.value)} placeholder="Usuario único (ej. NixcoxD)" autoComplete="username" style={fieldStyle} />
            <input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Nombre visible" style={fieldStyle} />
          </>}
          <input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Correo electrónico" style={fieldStyle} />
          <input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Contraseña" style={fieldStyle} />
          {mode === "signup" && <p style={{ margin: 0, color: "#c4b5fd", fontSize: 12 }}>Mínimo 8 caracteres, una mayúscula y un número. La contraseña la gestiona Supabase Auth; no se guarda en el perfil.</p>}
          {error && <p role="alert" style={{ color: "#fca5a5", fontSize: 13, margin: 0 }}>{error}</p>}
          {message && <p role="status" style={{ color: "#86efac", fontSize: 13, margin: 0 }}>{message}</p>}
          <button disabled={busy} type="submit" style={{ padding: 13, border: 0, borderRadius: 10, background: "linear-gradient(90deg,#7e22ce,#db2777)", color: "#fff", fontWeight: 800, cursor: busy ? "wait" : "pointer" }}>{busy ? "Procesando..." : mode === "login" ? "Entrar" : "Crear cuenta"}</button>
          {mode === "login" && <button type="button" disabled={busy || !email.trim()} onClick={sendRecovery} style={{ border: 0, background: "transparent", color: "#f0abfc", padding: 8, cursor: "pointer" }}>¿Olvidaste tu contraseña?</button>}
          {confirmationPending && <button type="button" disabled={busy} onClick={resendConfirmation} style={{ border: "1px solid #a855f7", background: "transparent", color: "#e9d5ff", padding: 10, borderRadius: 9, cursor: "pointer" }}>Reenviar correo de verificación</button>}
        </form>
        <p style={{ color: "#a1a1aa", fontSize: 11, textAlign: "center", marginTop: 18 }}>Autenticación segura protegida por Supabase.</p>
      </section>
    </main>
  );
}

const fieldStyle = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,.18)", background: "#18181b", color: "#fff", fontSize: 14 };
