"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

const AUTH_REDIRECT_BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://vicetagram-9wtu.vercel.app";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [accountType, setAccountType] = useState("cuenta básica");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function sendRecovery() {
    setBusy(true); setError(""); setMessage("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${AUTH_REDIRECT_BASE_URL}/auth/callback?next=/reset-password` });
      if (error) throw error;
      setMessage("Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.");
    } catch (err) { setError(err?.message || "No se pudo enviar el correo de recuperación."); }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const cleanEmail = email.trim().toLowerCase();
    try {
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (authError) throw authError;
        const next = new URLSearchParams(window.location.search).get("next");
        let safeNext = "/";
        if (next) {
          try {
            const target = new URL(next, window.location.origin);
            if (target.origin === window.location.origin) safeNext = `${target.pathname}${target.search}${target.hash}`;
          } catch {}
        }
        router.replace(safeNext); router.refresh();
      } else {
        const cleanHandle = playerId.trim();
        if (!/^[a-zA-Z0-9_.]{3,24}$/.test(cleanHandle)) throw new Error("El usuario debe tener entre 3 y 24 caracteres (letras, números, punto o guion bajo).");
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) throw new Error("La contraseña debe tener 8+ caracteres, una mayúscula y un número.");
        const { data, error: authError } = await supabase.auth.signUp({
          email: cleanEmail, password,
          options: { data: { player_id: cleanHandle, display_name: displayName.trim() || cleanHandle, account_type: accountType }, emailRedirectTo: `${AUTH_REDIRECT_BASE_URL}/auth/callback` },
        });
        if (authError) throw authError;
        if (data.session) { router.replace("/"); router.refresh(); }
        else { setMessage("Cuenta creada. Revisa tu correo y confirma la dirección antes de iniciar sesión."); setMode("login"); }
      }
    } catch (err) { setError(err?.message || "No se pudo completar la autenticación."); }
    finally { setBusy(false); }
  }

  return (
    <main className="vt-auth-page">
      <div className="vt-auth-skyline" aria-hidden="true">
        <span className="vt-auth-sun" /><span className="vt-auth-palm vt-auth-palm-one" /><span className="vt-auth-palm vt-auth-palm-two" />
        <span className="vt-auth-tower vt-auth-tower-one" /><span className="vt-auth-tower vt-auth-tower-two" /><span className="vt-auth-tower vt-auth-tower-three" />
      </div>
      <div className="vt-auth-topline"><span className="vt-auth-live-dot" /> VICE CITY NETWORK <span>GTA VI ONLINE</span></div>
      <section className="vt-auth-card">
        <header className="vt-auth-brand">
          <div className="vt-auth-mark">V</div>
          <p className="vt-auth-kicker">TU CIUDAD. TU HISTORIA.</p>
          <h1>Viceta<span>gram</span></h1>
          <p className="vt-auth-subtitle">La comunidad donde cada captura cuenta.</p>
        </header>
        <div className="vt-auth-tabs" role="tablist" aria-label="Acceso a Vicetagram">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Iniciar sesión</button>
          <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Crear cuenta</button>
        </div>
        <form className="vt-auth-form" onSubmit={submit}>
          {mode === "signup" && <>
            <label className="vt-auth-label">Nombre de jugador</label>
            <input required minLength={3} maxLength={24} value={playerId} onChange={e => setPlayerId(e.target.value)} placeholder="Tu usuario (ej. NixcoxD)" autoComplete="username" />
            <label className="vt-auth-label">Nombre visible</label>
            <input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Cómo te verá la comunidad" />
            <label className="vt-auth-label">Tipo de cuenta</label>
            <select value={accountType} onChange={e => setAccountType(e.target.value)}><option value="cuenta básica">Cuenta básica</option><option value="creador de capturas">Creador de capturas</option></select>
          </>}
          <label className="vt-auth-label">Correo electrónico</label>
          <input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@correo.com" />
          <label className="vt-auth-label">Contraseña</label>
          <input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Tu contraseña" />
          {mode === "signup" && <p className="vt-auth-hint">Mínimo 8 caracteres, una mayúscula y un número.</p>}
          {error && <p role="alert" className="vt-auth-error">{error}</p>}
          {message && <p role="status" className="vt-auth-success">{message}</p>}
          <button disabled={busy} type="submit" className="vt-auth-submit">{busy ? "Procesando..." : mode === "login" ? "ENTRAR A VICETAGRAM" : "CREAR MI CUENTA"} <span aria-hidden="true">↗</span></button>
          {mode === "login" && <button type="button" disabled={busy || !email.includes("@")} onClick={sendRecovery} className="vt-auth-recovery">¿Olvidaste tu contraseña?</button>}
        </form>
        <footer className="vt-auth-footer"><span>●</span> Acceso protegido por Supabase Auth <span>•</span> Comunidad GTA VI</footer>
      </section>
      <p className="vt-auth-bottom">LOS SANTOS QUEDÓ ATRÁS. BIENVENIDO A VICE CITY.</p>
    </main>
  );
}
