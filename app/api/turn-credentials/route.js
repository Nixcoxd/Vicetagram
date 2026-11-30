import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FALLBACK_STUN = ["stun:stun.l.google.com:19302"];

export async function GET(request) {
  const authorization = request.headers.get("authorization") || "";
  const accessToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";

  if (!accessToken) {
    return NextResponse.json({ error: "Autenticación requerida." }, { status: 401 });
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Supabase Auth no está configurado en el servidor." }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) {
    return NextResponse.json({ error: "Sesión inválida o vencida." }, { status: 401 });
  }

  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (serviceRoleKey) {
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("player_id,is_banned")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();
    if (profileError || !profile || profile.is_banned) {
      return NextResponse.json({ error: "Perfil no habilitado para llamadas." }, { status: 403 });
    }
  }

  const stunUrls = (process.env.STUN_URLS || FALLBACK_STUN.join(","))
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  const iceServers = stunUrls.map((urls) => ({ urls }));

  const turnUrls = (process.env.TURN_URL || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  const sharedSecret = (process.env.TURN_SHARED_SECRET || "").trim();

  if (turnUrls.length && sharedSecret) {
    const requestedTtl = Number(process.env.TURN_TTL_SECONDS || 3600);
    const ttl = Number.isFinite(requestedTtl)
      ? Math.max(300, Math.min(Math.floor(requestedTtl), 86400))
      : 3600;
    const expiresAt = Math.floor(Date.now() / 1000) + ttl;
    const username = expiresAt + ":" + data.user.id;
    const credential = createHmac("sha1", sharedSecret).update(username).digest("base64");
    iceServers.push({ urls: turnUrls, username, credential });
  }

  return NextResponse.json(
    { iceServers, turnConfigured: turnUrls.length > 0 && Boolean(sharedSecret) },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
