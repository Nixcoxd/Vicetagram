import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const urls = (process.env.TURN_URLS || "").split(",").map((value) => value.trim()).filter(Boolean);
  const secret = process.env.TURN_SHARED_SECRET;
  if (!urls.length || !secret) {
    return NextResponse.json({ iceServers: [], turnAvailable: false }, { headers: { "Cache-Control": "no-store" } });
  }

  const ttl = Math.min(Math.max(Number(process.env.TURN_TTL_SECONDS) || 3600, 300), 86400);
  const expiry = Math.floor(Date.now() / 1000) + ttl;
  const username = `${expiry}:${user.id}`;
  const credential = createHmac("sha1", secret).update(username).digest("base64");
  return NextResponse.json({
    iceServers: [{ urls, username, credential }],
    turnAvailable: true,
    expiresAt: expiry,
  }, { headers: { "Cache-Control": "no-store, private" } });
}
