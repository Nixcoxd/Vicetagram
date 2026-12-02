"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    const recoveryFlow = new URLSearchParams(window.location.search).get("recovery") === "1";

    async function validateRecoverySession() {
      if (!recoveryFlow) {
        router.replace("/login?error=invalid_recovery");
        return;
      }

      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!active) return;

      if (sessionError || !data.session?.user) {
        router.replace("/login?error=invalid_recovery");
        return;
      }

      setAuthorized(true);
      setChecking(false);
    }

    validateRecoverySession().catch(() => {
      if (active) router.replace("/login?error=invalid_recovery");
    });

    return () => {
      active = false;
    };
  }, [router]);

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!authorized) {
      setError("El enlace de recuperación no es válido o ha caducado. Solicita uno nuevo.");
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Usa al menos 8 caracteres, una mayúscula y un número.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setBusy(false);
      setError(updateError.message || "No se pudo actualizar la contraseña.");
      return;
    }

    await supabase.auth.signOut();
    router.replace("/login?password=updated");
    router.refresh();
  }

  if (checking) {
    return <main style={pageStyle}><section style={cardStyle}><h1>Verificando enlace...</h1><p style={mutedStyle}>Estamos comprobando tu sesión de recuperación.</p></section></main>;
  }

  if (!authorized) return null;

  return <main style={pageStyle}>
    <form onSubmit={submit} style={cardStyle}>
      <h1 style={{ margin: 0 }}>Nueva contraseña</h1>
      <p style={mutedStyle}>Crea una contraseña segura para tu cuenta Vicetagram.</p>
      <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Nueva contraseña" style={fieldStyle} />
      <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repite la contraseña" style={fieldStyle} />
      {error && <p role="alert" style={{ color: "#fca5a5", fontSize: 13 }}>{error}</p>}
      <button disabled={busy} type="submit" style={buttonStyle}>{busy ? "Guardando..." : "Guardar contraseña"}</button>
    </form>
  </main>;
}

const pageStyle = { minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "linear-gradient(145deg,#09090b,#3b0764 55%,#831843)", color: "#fff", fontFamily: "system-ui,sans-serif" };
const cardStyle = { width: "100%", maxWidth: 420, display: "grid", gap: 14, padding: 28, borderRadius: 22, background: "rgba(12,12,14,.9)", border: "1px solid rgba(255,255,255,.16)" };
const mutedStyle = { color: "#d4d4d8", fontSize: 13 };
const fieldStyle = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,.18)", background: "#18181b", color: "#fff", fontSize: 14 };
const buttonStyle = { padding: 13, border: 0, borderRadius: 10, background: "linear-gradient(90deg,#7e22ce,#db2777)", color: "#fff", fontWeight: 800 };
