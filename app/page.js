"use client";

/**
 * ============================================================================
 * SQL BASE PARA SUPABASE (EJECUTAR EN SQL EDITOR SI AÚN NO ESTÁ APLICADO)
 * ============================================================================
 *
 * -- 1. Asegurar columnas básicas en direct_messages
 * alter table if exists public.direct_messages
 *   add column if not exists id text,
 *   add column if not exists sender_id text not null,
 *   add column if not exists recipient_id text not null,
 *   add column if not exists body text not null default '',
 *   add column if not exists liked boolean not null default false,
 *   add column if not exists created_at timestamptz not null default now();
 *
 * -- 2. Índices para consultas rápidas por emisor / receptor y orden cronológico
 * create index if not exists idx_dm_sender_created
 *   on public.direct_messages (sender_id, created_at desc);
 *
 * create index if not exists idx_dm_recipient_created
 *   on public.direct_messages (recipient_id, created_at desc);
 *
 * create index if not exists idx_dm_callee_created
 *   on public.call_signals (callee_id, created_at desc);
 *
 * -- 3. Habilitar Realtime en direct_messages y call_signals
 * do $$
 * begin
 *   if not exists (
 *     select 1 from pg_publication_tables
 *     where pubname = 'supabase_realtime' and tablename = 'direct_messages'
 *   ) then
 *     alter publication supabase_realtime add table public.direct_messages;
 *   end if;
 *
 *   if exists (
 *     select 1 from pg_tables where schemaname = 'public' and tablename = 'call_signals'
 *   ) and not exists (
 *     select 1 from pg_publication_tables
 *     where pubname = 'supabase_realtime' and tablename = 'call_signals'
 *   ) then
 *     alter publication supabase_realtime add table public.call_signals;
 *   end if;
 * end $$;
 *
 * -- 4. Políticas RLS base (ajustar según auth si usas Supabase Auth)
 * alter table if exists public.direct_messages enable row level security;
 *
 * drop policy if exists "dm_select_all" on public.direct_messages;
 * create policy "dm_select_all" on public.direct_messages
 *   for select using (true);
 *
 * drop policy if exists "dm_insert_all" on public.direct_messages;
 * create policy "dm_insert_all" on public.direct_messages
 *   for insert with check (true);
 *
 * drop policy if exists "dm_update_all" on public.direct_messages;
 * create policy "dm_update_all" on public.direct_messages
 *   for update using (true) with check (true);
 * ============================================================================
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://YOUR_PROJECT.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "YOUR_ANON_KEY";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 20 } },
});

function normalizeHandle(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9._-]/g, "");
}

function formatMsgTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function readLocalJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function AvatarBadge({ src, label, size = 42 }) {
  const initial = (label || "?").replace(/^@+/, "").charAt(0).toUpperCase() || "?";
  if (src) {
    return (
      <img
        src={src}
        alt={label || "Avatar"}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "999px",
          objectFit: "cover",
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "999px",
        background: "linear-gradient(135deg, #7E22CE 0%, #DB2777 100%)",
        color: "#FFFFFF",
        fontWeight: 800,
        fontSize: `${Math.max(12, Math.round(size * 0.4))}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {initial}
    </div>
  );
}

export default function VicetagramStep1Page() {
  const [darkMode, setDarkMode] = useState(true);
  const [handleInput, setHandleInput] = useState(() =>
    readLocalJson("vicetagram_step1_last_handle", "nixcoxd")
  );
  const [activeHandle, setActiveHandle] = useState(() =>
    normalizeHandle(readLocalJson("vicetagram_step1_active_handle", ""))
  );

  const [profiles, setProfiles] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [inboxTab, setInboxTab] = useState("primary"); // primary | general | requests
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChatPeer, setActiveChatPeer] = useState(null);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState("CONNECTING");
  const [statusBanner, setStatusBanner] = useState("");

  // threadsMap: { [peerHandle]: Array<{ id, clientId, fromMe, sender, recipient, text, liked, createdAt, time, status }> }
  const [threadsMap, setThreadsMap] = useState({});
  const [unreadMap, setUnreadMap] = useState({});

  const activeHandleRef = useRef(activeHandle);
  const activeChatPeerRef = useRef(activeChatPeer);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    activeHandleRef.current = activeHandle;
  }, [activeHandle]);

  useEffect(() => {
    activeChatPeerRef.current = activeChatPeer;
  }, [activeChatPeer]);

  const theme = useMemo(
    () =>
      darkMode
        ? {
            bg: "#000000",
            card: "#0A0A0C",
            elevated: "#18181B",
            border: "#27272A",
            text: "#F5F5F5",
            muted: "#A1A1AA",
            inputBg: "#141417",
            accent: "#7E22CE",
          }
        : {
            bg: "#F4F4F5",
            card: "#FFFFFF",
            elevated: "#F4F4F5",
            border: "#E4E4E7",
            text: "#18181B",
            muted: "#71717A",
            inputBg: "#FFFFFF",
            accent: "#7E22CE",
          },
    [darkMode]
  );

  function mergeIncomingRow(row, meHandle) {
    const me = normalizeHandle(meHandle);
    if (!me || !row) return;

    const sender = normalizeHandle(row.sender_id);
    const recipient = normalizeHandle(row.recipient_id);
    if (!sender || !recipient) return;
    if (sender !== me && recipient !== me) return;

    const fromMe = sender === me;
    const peer = fromMe ? recipient : sender;
    if (!peer || peer === me) return;

    const rowId = String(row.id || "");
    const createdAt = row.created_at || new Date().toISOString();
    const text = String(row.body ?? "");
    const liked = Boolean(row.liked);

    setThreadsMap((prev) => {
      const currentList = Array.isArray(prev[peer]) ? prev[peer] : [];

      // 1. Buscar coincidencia exacta por id o por mensaje optimista equivalente
      const existingIdx = currentList.findIndex((item) => {
        if (rowId && String(item.id) === rowId) return true;
        if (
          fromMe &&
          item.fromMe &&
          item.pending &&
          item.text === text &&
          Math.abs(new Date(item.createdAt).getTime() - new Date(createdAt).getTime()) < 15000
        ) {
          return true;
        }
        return false;
      });

      let nextList;
      if (existingIdx >= 0) {
        const prevItem = currentList[existingIdx];
        nextList = currentList.map((item, idx) =>
          idx === existingIdx
            ? {
                ...prevItem,
                id: rowId || prevItem.id,
                fromMe,
                sender,
                recipient,
                text,
                liked,
                createdAt,
                time: formatMsgTime(createdAt),
                pending: false,
                failed: false,
              }
            : item
        );
      } else {
        // Deduplicación estricta por id
        if (rowId && currentList.some((m) => String(m.id) === rowId)) {
          return prev;
        }
        nextList = [
          ...currentList,
          {
            id: rowId || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            fromMe,
            sender,
            recipient,
            text,
            liked,
            createdAt,
            time: formatMsgTime(createdAt),
            pending: false,
            failed: false,
          },
        ];
      }

      // Orden cronológico estable por created_at
      nextList.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );

      const nextMap = { ...prev, [peer]: nextList };
      writeLocalJson(`vicetagram_step1_threads_${me}`, nextMap);
      return nextMap;
    });

    // Actualizar contador de no leídos solo si es mensaje entrante y no estamos viendo ese chat
    if (!fromMe && activeChatPeerRef.current !== peer) {
      setUnreadMap((prev) => {
        const nextUnread = { ...prev, [peer]: (prev[peer] || 0) + 1 };
        writeLocalJson(`vicetagram_step1_unread_${me}`, nextUnread);
        return nextUnread;
      });
    }
  }

  async function syncProfilesAndFollows(meHandle) {
    const me = normalizeHandle(meHandle);
    try {
      const { data: profData, error: profErr } = await supabase
        .from("profiles")
        .select("*")
        .limit(200);
      if (!profErr && Array.isArray(profData)) {
        const normalized = profData
          .map((p) => ({
            ...p,
            player_id: normalizeHandle(p.player_id),
            display_name: p.display_name || normalizeHandle(p.player_id),
          }))
          .filter((p) => Boolean(p.player_id));
        setProfiles(normalized);
        writeLocalJson("vicetagram_step1_profiles", normalized);
      }
    } catch {}

    if (!me) return;
    try {
      const { data: folData, error: folErr } = await supabase
        .from("follows")
        .select("follower_id, following_id")
        .eq("follower_id", me);
      if (!folErr && Array.isArray(folData)) {
        const list = folData
          .map((f) => normalizeHandle(f.following_id))
          .filter(Boolean);
        setFollowingList(list);
        writeLocalJson(`vicetagram_step1_following_${me}`, list);
      }
    } catch {}
  }

  async function syncMessagesNow(meHandle) {
    const me = normalizeHandle(meHandle);
    if (!me) return;

    try {
      const { data, error } = await supabase
        .from("direct_messages")
        .select("*")
        .or(`sender_id.eq.${me},recipient_id.eq.${me}`)
        .order("created_at", { ascending: true })
        .limit(500);

      if (error) {
        return;
      }

      if (Array.isArray(data) && data.length > 0) {
        data.forEach((row) => mergeIncomingRow(row, me));
      }
    } catch {}
  }

  // Cargar caché local al iniciar sesión en un handle
  function enterWorkspace(rawHandle) {
    const clean = normalizeHandle(rawHandle);
    if (!clean) {
      setStatusBanner("Ingresa un usuario válido (ej. nixcoxd).");
      return;
    }
    setActiveHandle(clean);
    setActiveChatPeer(null);
    setStatusBanner("");
    writeLocalJson("vicetagram_step1_active_handle", clean);
    writeLocalJson("vicetagram_step1_last_handle", clean);

    const cachedProfiles = readLocalJson("vicetagram_step1_profiles", []);
    if (Array.isArray(cachedProfiles) && cachedProfiles.length > 0) {
      setProfiles(cachedProfiles);
    }
    const cachedThreads = readLocalJson(`vicetagram_step1_threads_${clean}`, {});
    setThreadsMap(cachedThreads && typeof cachedThreads === "object" ? cachedThreads : {});
    const cachedUnread = readLocalJson(`vicetagram_step1_unread_${clean}`, {});
    setUnreadMap(cachedUnread && typeof cachedUnread === "object" ? cachedUnread : {});
    const cachedFollowing = readLocalJson(`vicetagram_step1_following_${clean}`, []);
    setFollowingList(Array.isArray(cachedFollowing) ? cachedFollowing : []);

    syncProfilesAndFollows(clean);
    syncMessagesNow(clean);
  }

  // Suscripción Realtime + respaldo periódico
  useEffect(() => {
    const me = normalizeHandle(activeHandle);
    if (!me) return;

    syncProfilesAndFollows(me);
    syncMessagesNow(me);

    const channel = supabase
      .channel(`vicetagram-dm-${me}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `recipient_id=eq.${me}`,
        },
        (payload) => {
          if (payload?.new) mergeIncomingRow(payload.new, me);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
          filter: `sender_id=eq.${me}`,
        },
        (payload) => {
          if (payload?.new) mergeIncomingRow(payload.new, me);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "direct_messages",
          filter: `recipient_id=eq.${me}`,
        },
        (payload) => {
          if (payload?.new) mergeIncomingRow(payload.new, me);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "direct_messages",
          filter: `sender_id=eq.${me}`,
        },
        (payload) => {
          if (payload?.new) mergeIncomingRow(payload.new, me);
        }
      )
      .subscribe((status) => {
        setRealtimeStatus(status);
        if (status === "SUBSCRIBED") {
          syncMessagesNow(me);
        }
      });

    const interval = setInterval(() => {
      syncMessagesNow(me);
    }, 2500);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [activeHandle]);

  // Auto-scroll al último mensaje cuando llegan mensajes o cambia el chat
  useEffect(() => {
    if (!activeChatPeer) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChatPeer, threadsMap]);

  function markPeerAsRead(peer) {
    const cleanPeer = normalizeHandle(peer);
    if (!cleanPeer) return;
    setUnreadMap((prev) => {
      if (!prev[cleanPeer]) return prev;
      const next = { ...prev };
      delete next[cleanPeer];
      writeLocalJson(`vicetagram_step1_unread_${activeHandleRef.current}`, next);
      return next;
    });
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    const me = normalizeHandle(activeHandle);
    const peer = normalizeHandle(activeChatPeer);
    const bodyText = chatInput.trim();
    if (!me || !peer || !bodyText || sending) return;

    setSending(true);
    setChatInput("");

    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();

    // Inserción optimista inmediata
    setThreadsMap((prev) => {
      const list = Array.isArray(prev[peer]) ? prev[peer] : [];
      const nextList = [
        ...list,
        {
          id: tempId,
          fromMe: true,
          sender: me,
          recipient: peer,
          text: bodyText,
          liked: false,
          createdAt: nowIso,
          time: formatMsgTime(nowIso),
          pending: true,
          failed: false,
        },
      ];
      nextList.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
      const nextMap = { ...prev, [peer]: nextList };
      writeLocalJson(`vicetagram_step1_threads_${me}`, nextMap);
      return nextMap;
    });

    try {
      const { data, error } = await supabase
        .from("direct_messages")
        .insert({
          sender_id: me,
          recipient_id: peer,
          body: bodyText,
          liked: false,
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Reemplazar mensaje optimista por fila confirmada de BD
      setThreadsMap((prev) => {
        const list = Array.isArray(prev[peer]) ? prev[peer] : [];
        const confirmedId = String(data?.id || tempId);
        const confirmedAt = data?.created_at || nowIso;

        const filtered = list.filter(
          (item) => item.id !== tempId && String(item.id) !== confirmedId
        );
        const nextList = [
          ...filtered,
          {
            id: confirmedId,
            fromMe: true,
            sender: me,
            recipient: peer,
            text: String(data?.body ?? bodyText),
            liked: Boolean(data?.liked),
            createdAt: confirmedAt,
            time: formatMsgTime(confirmedAt),
            pending: false,
            failed: false,
          },
        ];
        nextList.sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        const nextMap = { ...prev, [peer]: nextList };
        writeLocalJson(`vicetagram_step1_threads_${me}`, nextMap);
        return nextMap;
      });
    } catch (err) {
      setThreadsMap((prev) => {
        const list = Array.isArray(prev[peer]) ? prev[peer] : [];
        const nextList = list.map((item) =>
          item.id === tempId ? { ...item, pending: false, failed: true } : item
        );
        const nextMap = { ...prev, [peer]: nextList };
        writeLocalJson(`vicetagram_step1_threads_${me}`, nextMap);
        return nextMap;
      });
      setStatusBanner(
        `Error al enviar en Supabase: ${err?.message || "revisa tabla direct_messages y RLS"}`
      );
    } finally {
      setSending(false);
    }
  }

  async function handleToggleMessageLike(peer, msg) {
    const me = normalizeHandle(activeHandle);
    const cleanPeer = normalizeHandle(peer);
    if (!me || !cleanPeer || !msg) return;

    const nextLiked = !Boolean(msg.liked);

    setThreadsMap((prev) => {
      const list = Array.isArray(prev[cleanPeer]) ? prev[cleanPeer] : [];
      const nextList = list.map((item) =>
        item.id === msg.id ? { ...item, liked: nextLiked } : item
      );
      const nextMap = { ...prev, [cleanPeer]: nextList };
      writeLocalJson(`vicetagram_step1_threads_${me}`, nextMap);
      return nextMap;
    });

    if (!String(msg.id).startsWith("tmp-")) {
      try {
        await supabase
          .from("direct_messages")
          .update({ liked: nextLiked })
          .eq("id", msg.id);
      } catch {}
    }
  }

  const otherProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles
      .filter((p) => p.player_id && p.player_id !== activeHandle)
      .filter((p) => {
        if (!q) return true;
        return (
          p.player_id.toLowerCase().includes(q) ||
          String(p.display_name || "").toLowerCase().includes(q)
        );
      });
  }, [profiles, activeHandle, searchQuery]);

  const allConversationPeers = useMemo(() => {
    const peerSet = new Set();
    Object.keys(threadsMap || {}).forEach((k) => {
      const clean = normalizeHandle(k);
      if (clean && clean !== activeHandle) peerSet.add(clean);
    });
    profiles.forEach((p) => {
      const clean = normalizeHandle(p.player_id);
      if (clean && clean !== activeHandle) peerSet.add(clean);
    });

    const list = Array.from(peerSet);
    const q = searchQuery.trim().toLowerCase();
    const filteredByQuery = q
      ? list.filter((handle) => {
          const prof = profiles.find((p) => p.player_id === handle);
          return (
            handle.toLowerCase().includes(q) ||
            String(prof?.display_name || "").toLowerCase().includes(q)
          );
        })
      : list;

    // Clasificación por pestaña: Principal (siguiendo o con mensajes), General (otros), Solicitudes (no seguidos con mensajes entrantes)
    const filteredByTab = filteredByQuery.filter((handle) => {
      const msgs = threadsMap[handle] || [];
      const hasIncoming = msgs.some((m) => !m.fromMe);
      const isFollowed = followingList.includes(handle);

      if (inboxTab === "requests") {
        return hasIncoming && !isFollowed;
      }
      if (inboxTab === "general") {
        return !isFollowed && !(hasIncoming && !isFollowed) && msgs.length === 0;
      }
      // primary
      return isFollowed || msgs.length > 0;
    });

    filteredByTab.sort((a, b) => {
      const aLast = (threadsMap[a] || [])[(threadsMap[a] || []).length - 1]?.createdAt || "";
      const bLast = (threadsMap[b] || [])[(threadsMap[b] || []).length - 1]?.createdAt || "";
      return new Date(bLast).getTime() - new Date(aLast).getTime();
    });

    return filteredByTab;
  }, [threadsMap, profiles, activeHandle, searchQuery, followingList, inboxTab]);

  const totalUnread = useMemo(
    () =>
      Object.values(unreadMap || {}).reduce(
        (acc, n) => acc + (Number(n) > 0 ? Number(n) : 0),
        0
      ),
    [unreadMap]
  );

  if (!activeHandle) {
    return (
      <main
        style={{
          minHeight: "100dvh",
          backgroundColor: theme.bg,
          color: theme.text,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "16px",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enterWorkspace(handleInput);
          }}
          style={{
            width: "100%",
            maxWidth: "390px",
            backgroundColor: theme.card,
            border: `1px solid ${theme.border}`,
            borderRadius: "20px",
            padding: "22px",
            display: "grid",
            gap: "12px",
          }}
        >
          <div style={{ fontWeight: 900, fontSize: "20px" }}>
            VICETAGRAM · Paso 1 Realtime
          </div>
          <div style={{ fontSize: "12.5px", color: theme.muted }}>
            Ingresa tu usuario para probar mensajería instantánea bidireccional con Supabase Realtime.
          </div>
          <input
            type="text"
            value={handleInput}
            onChange={(e) => setHandleInput(e.target.value)}
            placeholder="ej. nixcoxd"
            style={{
              padding: "11px 13px",
              borderRadius: "12px",
              border: `1px solid ${theme.border}`,
              backgroundColor: theme.inputBg,
              color: theme.text,
              fontSize: "14px",
            }}
          />
          {statusBanner && (
            <div style={{ fontSize: "12px", color: "#F87171" }}>{statusBanner}</div>
          )}
          <button
            type="submit"
            style={{
              padding: "11px",
              borderRadius: "12px",
              border: "none",
              backgroundColor: theme.accent,
              color: "#FFFFFF",
              fontWeight: 800,
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            Entrar a Mensajes
          </button>
        </form>
      </main>
    );
  }

  const currentMessages = activeChatPeer ? threadsMap[activeChatPeer] || [] : [];
  const activePeerProfile = profiles.find((p) => p.player_id === activeChatPeer);

  return (
    <main
      style={{
        minHeight: "100dvh",
        backgroundColor: theme.bg,
        color: theme.text,
        display: "flex",
        justifyContent: "center",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          minHeight: "100dvh",
          backgroundColor: theme.bg,
          display: "flex",
          flexDirection: "column",
          paddingBottom: "78px",
        }}
      >
        {/* Encabezado superior */}
        <header
          style={{
            padding: "12px 14px",
            borderBottom: `1px solid ${theme.border}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "8px",
          }}
        >
          {activeChatPeer ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
              <button
                type="button"
                onClick={() => setActiveChatPeer(null)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: theme.text,
                  fontSize: "22px",
                  cursor: "pointer",
                  padding: "0 2px",
                }}
              >
                ‹
              </button>
              <AvatarBadge
                src={activePeerProfile?.avatar_url}
                label={activePeerProfile?.display_name || activeChatPeer}
                size={34}
              />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "13.5px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {activePeerProfile?.display_name || activeChatPeer}
                </div>
                <div style={{ fontSize: "10.5px", color: theme.muted }}>
                  @{activeChatPeer} · {realtimeStatus}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <strong style={{ fontSize: "17px", fontWeight: 900 }}>@{activeHandle}</strong>
              <span
                style={{
                  fontSize: "10.5px",
                  padding: "2px 7px",
                  borderRadius: "999px",
                  backgroundColor: theme.elevated,
                  border: `1px solid ${theme.border}`,
                  color: realtimeStatus === "SUBSCRIBED" ? "#4ADE80" : theme.muted,
                  fontWeight: 700,
                }}
              >
                {realtimeStatus}
              </span>
            </div>
          )}

          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => syncMessagesNow(activeHandle)}
              title="Sincronizar ahora"
              style={{
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.elevated,
                color: theme.text,
                borderRadius: "9px",
                padding: "5px 8px",
                fontSize: "11.5px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ↻
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              style={{
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.elevated,
                color: theme.text,
                borderRadius: "9px",
                padding: "5px 8px",
                fontSize: "11px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {darkMode ? "☀" : "🌙"}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveHandle("");
                setActiveChatPeer(null);
                writeLocalJson("vicetagram_step1_active_handle", "");
              }}
              style={{
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.elevated,
                color: theme.muted,
                borderRadius: "9px",
                padding: "5px 8px",
                fontSize: "11px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Salir
            </button>
          </div>
        </header>

        {statusBanner && (
          <div
            style={{
              margin: "10px 14px 0",
              padding: "8px 10px",
              borderRadius: "10px",
              backgroundColor: "rgba(220,38,38,0.16)",
              border: "1px solid rgba(248,113,113,0.45)",
              color: "#FCA5A5",
              fontSize: "12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner("")}
              style={{
                border: "none",
                background: "transparent",
                color: "#FCA5A5",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Vista de conversación activa o bandeja */}
        {activeChatPeer ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "12px 14px",
              gap: "10px",
            }}
          >
            <div
              style={{
                flex: 1,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                paddingRight: "2px",
              }}
            >
              {currentMessages.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    color: theme.muted,
                    fontSize: "12.5px",
                    marginTop: "48px",
                  }}
                >
                  Aún no hay mensajes con @{activeChatPeer}. Escribe el primero abajo.
                </div>
              ) : (
                currentMessages.map((m, idx) => {
                  const isLastSent = m.fromMe && idx === currentMessages.length - 1;
                  return (
                    <div
                      key={m.id}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: m.fromMe ? "flex-end" : "flex-start",
                        gap: "2px",
                      }}
                    >
                      <div
                        onDoubleClick={() => handleToggleMessageLike(activeChatPeer, m)}
                        title="Doble toque para dar o quitar like"
                        style={{
                          maxWidth: "78%",
                          padding: "10px 14px",
                          borderRadius: m.fromMe
                            ? "18px 18px 4px 18px"
                            : "18px 18px 18px 4px",
                          background: m.fromMe
                            ? "linear-gradient(135deg, #6D28D9 0%, #A21CAF 100%)"
                            : theme.elevated,
                          color: m.fromMe ? "#FFFFFF" : theme.text,
                          border: m.failed
                            ? "1px solid #EF4444"
                            : `1px solid ${m.fromMe ? "transparent" : theme.border}`,
                          fontSize: "13px",
                          lineHeight: 1.38,
                          wordBreak: "break-word",
                          cursor: "pointer",
                        }}
                      >
                        {m.text}
                      </div>
                      <div
                        style={{
                          fontSize: "10.5px",
                          color: m.failed ? "#F87171" : theme.muted,
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "0 4px",
                        }}
                      >
                        {m.liked && <span style={{ color: "#EF4444" }}>♥</span>}
                        <span>{m.time}</span>
                        {isLastSent && (
                          <span>
                            ·{" "}
                            {m.failed
                              ? "Error al enviar"
                              : m.pending
                              ? "Enviando..."
                              : m.liked
                              ? "Visto ♥"
                              : "Enviado"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
                paddingTop: "6px",
                borderTop: `1px solid ${theme.border}`,
              }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Mensaje para @${activeChatPeer}...`}
                style={{
                  flex: 1,
                  padding: "10px 14px",
                  borderRadius: "999px",
                  border: `1px solid ${theme.border}`,
                  backgroundColor: theme.inputBg,
                  color: theme.text,
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                disabled={sending || !chatInput.trim()}
                style={{
                  padding: "10px 16px",
                  borderRadius: "999px",
                  border: "none",
                  backgroundColor: chatInput.trim() && !sending ? theme.accent : theme.elevated,
                  color: chatInput.trim() && !sending ? "#FFFFFF" : theme.muted,
                  fontWeight: 800,
                  fontSize: "12.5px",
                  cursor: chatInput.trim() && !sending ? "pointer" : "not-allowed",
                }}
              >
                {sending ? "..." : "Enviar"}
              </button>
            </form>
          </div>
        ) : (
          <div style={{ padding: "12px 14px", display: "grid", gap: "12px" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar usuario o conversación..."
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

            {/* Pestañas Principal / General / Solicitudes */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                borderBottom: `1px solid ${theme.border}`,
              }}
            >
              {[
                { id: "primary", label: "Principal" },
                { id: "general", label: "General" },
                { id: "requests", label: "Solicitudes" },
              ].map((t) => {
                const isSel = inboxTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInboxTab(t.id)}
                    style={{
                      padding: "9px 4px",
                      border: "none",
                      borderBottom: isSel ? "2px solid #A855F7" : "2px solid transparent",
                      background: "transparent",
                      color: isSel ? theme.text : theme.muted,
                      fontWeight: isSel ? 800 : 600,
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {allConversationPeers.length === 0 ? (
              <div
                style={{
                  padding: "28px 14px",
                  borderRadius: "14px",
                  backgroundColor: theme.card,
                  border: `1px solid ${theme.border}`,
                  textAlign: "center",
                  color: theme.muted,
                  fontSize: "12.5px",
                  display: "grid",
                  gap: "6px",
                }}
              >
                <strong style={{ color: theme.text }}>No hay usuarios en esta pestaña</strong>
                <span>
                  {otherProfiles.length > 0
                    ? "Toca cualquier usuario registrado abajo para abrir el chat."
                    : "Asegúrate de tener cuentas registradas en la tabla profiles de Supabase."}
                </span>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "7px" }}>
                {allConversationPeers.map((peer) => {
                  const prof = profiles.find((p) => p.player_id === peer);
                  const msgs = threadsMap[peer] || [];
                  const last = msgs[msgs.length - 1];
                  const unreadCount = Number(unreadMap[peer] || 0);

                  return (
                    <button
                      key={peer}
                      type="button"
                      onClick={async () => {
                        markPeerAsRead(peer);
                        setActiveChatPeer(peer);
                        await syncMessagesNow(activeHandle);
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: "11px",
                        padding: "10px 12px",
                        borderRadius: "14px",
                        border: `1px solid ${unreadCount > 0 ? "#9333EA" : theme.border}`,
                        backgroundColor: unreadCount > 0 ? theme.elevated : theme.card,
                        color: theme.text,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <AvatarBadge
                        src={prof?.avatar_url}
                        label={prof?.display_name || peer}
                        size={46}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: unreadCount > 0 ? 900 : 700,
                              fontSize: "13.5px",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {prof?.display_name || peer}{" "}
                            <span style={{ color: theme.muted, fontWeight: 500, fontSize: "11.5px" }}>
                              @{peer}
                            </span>
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              color: unreadCount > 0 ? "#C084FC" : theme.muted,
                              flexShrink: 0,
                            }}
                          >
                            {last?.time || ""}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            marginTop: "2px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "12px",
                              color: unreadCount > 0 ? theme.text : theme.muted,
                              fontWeight: unreadCount > 0 ? 700 : 400,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {last
                              ? `${last.fromMe ? "Tú: " : ""}${last.text}`
                              : "Toca para enviar mensaje"}
                          </span>
                          {unreadCount > 0 && (
                            <span
                              style={{
                                minWidth: "18px",
                                height: "18px",
                                padding: "0 5px",
                                borderRadius: "999px",
                                backgroundColor: "#A855F7",
                                color: "#FFFFFF",
                                fontSize: "10.5px",
                                fontWeight: 800,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              {unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Barra inferior compacta con una sola lupa */}
        <nav
          aria-label="Barra inferior"
          style={{
            position: "fixed",
            bottom: "12px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "calc(100% - 28px)",
            maxWidth: "402px",
            backgroundColor: "rgba(24, 24, 27, 0.94)",
            backdropFilter: "blur(12px)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "999px",
            padding: "8px 14px",
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveChatPeer(null);
              setInboxTab("primary");
            }}
            style={{
              border: "none",
              background: "transparent",
              color: !activeChatPeer ? "#FFFFFF" : "#A1A1AA",
              fontWeight: 800,
              fontSize: "12.5px",
              cursor: "pointer",
            }}
          >
            Chats {totalUnread > 0 ? `(${totalUnread})` : ""}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveChatPeer(null);
              syncProfilesAndFollows(activeHandle);
              syncMessagesNow(activeHandle);
            }}
            aria-label="Buscar usuarios"
            style={{
              border: "none",
              background: "transparent",
              color: "#FFFFFF",
              fontSize: "16px",
              cursor: "pointer",
            }}
          >
            🔍
          </button>
        </nav>
      </div>
    </main>
  );
}
