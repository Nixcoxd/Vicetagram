"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let active = true;
    const flow = searchParams.get("flow");
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user && active) {
        setAuthorized(true);
        setChecking(false);
        setError("");
      }
    });

    async function verifyRecoverySession() {
      if (flow !== "recovery") {
        if (active) {
          setError("Este enlace no corresponde a una recuperación de contraseña. Solicita uno nuevo desde Iniciar sesión.");
          setChecking(false);
        }
        return;
      }
      try {
        const { data, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!data?.user) throw new Error("La sesión de recuperación no está disponible. El enlace puede haber vencido o ya fue utilizado.");
        if (active) setAuthorized(true);
      } catch (err) {
        if (active) setError(err?.message || "No se pudo validar el enlace de recuperación.");
      } finally {
        if (active) setChecking(false);
      }
    }
    verifyRecoverySession();
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [searchParams]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!authorized) {
      setError("Primero debes abrir un enlace de recuperación válido enviado por Vicetagram.");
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
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData?.user) throw new Error("Tu sesión de recuperación venció. Solicita un enlace nuevo.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut({ scope: "local" });
      router.replace("/login?password_updated=1");
      router.refresh();
    } catch (err) {
      setError(err?.message || "No se pudo actualizar la contraseña. Solicita un nuevo enlace e inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "linear-gradient(145deg,#09090b,#3b0764 55%,#831843)", color: "#fff", fontFamily: "system-ui,sans-serif" }}>
    <form onSubmit={submit} style={{ width: "100%", maxWidth: 420, display: "grid", gap: 14, padding: 28, borderRadius: 22, background: "rgba(12,12,14,.9)", border: "1px solid rgba(255,255,255,.16)" }}>
      <div style={{ fontFamily: "Georgia,serif", fontStyle: "italic", fontWeight: 800, fontSize: 29 }}>Vicetagram</div>
      <h1 style={{ margin: 0 }}>Nueva contraseña</h1>
      {checking ? <p role="status" style={{ color: "#d4d4d8", fontSize: 13 }}>Verificando el enlace seguro...</p> : authorized ? <>
        <p style={{ color: "#d4d4d8", fontSize: 13 }}>Crea una contraseña segura para tu cuenta Vicetagram.</p>
        <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Nueva contraseña" style={fieldStyle}/>
        <input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repite la contraseña" style={fieldStyle}/>
      </> : <p style={{ color: "#fca5a5", fontSize: 13 }}> {error || "El enlace no es válido."} </p>}
      {error && authorized && <p role="alert" style={{ color: "#fca5a5", fontSize: 13 }}>{error}</p>}
      {authorized
        ? <button disabled={busy || checking} type="submit" style={{ padding: 13, border: 0, borderRadius: 10, background: "linear-gradient(90deg,#7e22ce,#db2777)", color: "#fff", fontWeight: 800 }}>{busy ? "Guardando..." : "Guardar contraseña"}</button>
        : !checking && <button type="button" onClick={() => router.replace("/login")} style={{ padding: 13, border: 0, borderRadius: 10, background: "linear-gradient(90deg,#7e22ce,#db2777)", color: "#fff", fontWeight: 800 }}>Volver a iniciar sesión</button>}
    </form>
  </main>;
}

const fieldStyle = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,.18)", background: "#18181b", color: "#fff", fontSize: 14 };
