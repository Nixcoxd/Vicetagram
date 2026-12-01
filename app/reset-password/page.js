"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Usa al menos 8 caracteres, una mayúscula y un número.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await getSupabaseBrowserClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      await getSupabaseBrowserClient().auth.signOut();
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err?.message || "No se pudo actualizar la contraseña. Solicita un enlace nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const field = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,.18)", background: "#18181b", color: "#fff", fontSize: 14 };
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "linear-gradient(145deg,#09090b,#3b0764 55%,#831843)", color: "#fff", fontFamily: "system-ui,sans-serif" }}>
    <form onSubmit={submit} style={{ width: "100%", maxWidth: 420, display: "grid", gap: 14, padding: 28, borderRadius: 22, background: "rgba(12,12,14,.9)", border: "1px solid rgba(255,255,255,.16)" }}>
      <h1 style={{ margin: 0 }}>Nueva contraseña</h1>
      <p style={{ color: "#d4d4d8", fontSize: 13 }}>Crea una contraseña segura para tu cuenta Vicetagram.</p>
      <input required type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Nueva contraseña" style={field}/>
      <input required type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repite la contraseña" style={field}/>
      {error && <p role="alert" style={{ color: "#fca5a5", fontSize: 13 }}>{error}</p>}
      <button disabled={busy} type="submit" style={{ padding: 13, border: 0, borderRadius: 10, background: "linear-gradient(90deg,#7e22ce,#db2777)", color: "#fff", fontWeight: 800 }}>{busy ? "Guardando..." : "Guardar contraseña"}</button>
    </form>
  </main>;
}
