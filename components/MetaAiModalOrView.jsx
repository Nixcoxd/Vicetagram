"use client";

import React, { useState } from "react";

export default function MetaAiModalOrView({
  onBack,
  onViewProfile,
  onAskAi,
}) {
  const [showInfo, setShowInfo] = useState(false);
  const [promptText, setPromptText] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "welcome-ai",
      sender: "ai",
      text: "¡Hola! Soy Meta AI en Vicetagram. Pregúntame ideas para tus capturas, clips o estilo en Vice City.",
    },
  ]);
  const [sending, setSending] = useState(false);

  const handleSend = async (e) => {
    e.preventDefault();
    const clean = promptText.trim();
    if (!clean || sending) return;

    const userMsg = { id: `u-${Date.now()}`, sender: "user", text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setPromptText("");
    setSending(true);

    try {
      const reply = onAskAi
        ? await onAskAi(clean)
        : `Recibí tu consulta sobre "${clean}". Cuando conectes tu endpoint de IA en la app, responderé en tiempo real aquí mismo.`;

      setMessages((prev) => [
        ...prev,
        { id: `ai-${Date.now() + 1}`, sender: "ai", text: String(reply) },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        color: "#0f172a",
        border: "1px solid #e2e8f0",
        borderRadius: "16px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 14px",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "999px",
              border: "1px solid #e2e8f0",
              backgroundColor: "#f8fafc",
              color: "#0f172a",
              fontSize: "16px",
              cursor: "pointer",
            }}
          >
            &lt;
          </button>

          <div
            aria-hidden="true"
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "999px",
              background: "conic-gradient(from 180deg, #7c3aed, #2563eb, #a855f7, #7c3aed)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontWeight: 800,
              fontSize: "15px",
            }}
          >
            ◎
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px", fontWeight: 700, fontSize: "15px" }}>
              <span>Meta AI</span>
              <span
                aria-label="Verificado"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "16px",
                  height: "16px",
                  borderRadius: "999px",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  fontSize: "10px",
                }}
              >
                ✓
              </span>
            </div>
            <div style={{ fontSize: "12px", color: "#64748b" }}>IA ✨</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowInfo((prev) => !prev)}
          aria-label="Información de Meta AI"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "999px",
            border: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
            color: "#0f172a",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          i
        </button>
      </div>

      <div style={{ padding: "18px 16px", textAlign: "center", borderBottom: "1px solid #f1f5f9" }}>
        <div
          aria-hidden="true"
          style={{
            width: "68px",
            height: "68px",
            borderRadius: "999px",
            margin: "0 auto 10px",
            background: "radial-gradient(circle at 30% 30%, #a855f7, #2563eb 70%, #6d28d9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#ffffff",
            fontSize: "26px",
          }}
        >
          ✺
        </div>

        <div
          style={{
            fontWeight: 700,
            fontSize: "18px",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <span>Meta AI</span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "18px",
              height: "18px",
              borderRadius: "999px",
              backgroundColor: "#2563eb",
              color: "#ffffff",
              fontSize: "11px",
            }}
          >
            ✓
          </span>
        </div>

        <div style={{ fontSize: "13px", color: "#475569", marginTop: "4px" }}>IA ✨</div>

        <p style={{ fontSize: "12px", color: "#64748b", maxWidth: "360px", margin: "10px auto" }}>
          Los mensajes se generan con IA. Algunos pueden ser imprecisos o inapropiados.
        </p>

        <div style={{ fontSize: "12px", color: "#475569", marginBottom: "12px" }}>
          ⚡ Normalmente responde de inmediato
        </div>

        <button
          type="button"
          onClick={onViewProfile}
          style={{
            padding: "7px 14px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            backgroundColor: "#f8fafc",
            color: "#0f172a",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          Ver perfil
        </button>

        {showInfo && (
          <div
            style={{
              marginTop: "12px",
              padding: "10px",
              borderRadius: "10px",
              backgroundColor: "#eff6ff",
              color: "#1e3a8a",
              fontSize: "12px",
              textAlign: "left",
            }}
          >
            Asistente integrado en Vicetagram para consultas rápidas sin modificar tus publicaciones, estrellas ni validaciones existentes.
          </div>
        )}
      </div>

      <div style={{ padding: "12px 14px" }}>
        <div
          style={{
            maxHeight: "220px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            marginBottom: "10px",
          }}
        >
          {messages.map((m) => (
            <div
              key={m.id}
              style={{
                alignSelf: m.sender === "user" ? "flex-end" : "flex-start",
                backgroundColor: m.sender === "user" ? "#1d4ed8" : "#f1f5f9",
                color: m.sender === "user" ? "#ffffff" : "#0f172a",
                padding: "8px 12px",
                borderRadius: "12px",
                fontSize: "13px",
                maxWidth: "85%",
              }}
            >
              {m.text}
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} style={{ display: "flex", gap: "8px" }}>
          <input
            type="text"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="Escribe un mensaje a Meta AI..."
            style={{
              flex: 1,
              padding: "9px 12px",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              fontSize: "13px",
              color: "#0f172a",
            }}
          />
          <button
            type="submit"
            disabled={sending}
            style={{
              padding: "9px 14px",
              borderRadius: "10px",
              border: "none",
              backgroundColor: "#1d4ed8",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            {sending ? "..." : "Enviar"}
          </button>
        </form>
      </div>
    </div>
  );
}
