import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

function safePath(value, fallback = "/") {
  if (!value || typeof value !== "string") return fallback;
  try {
    const target = new URL(value, "https://vicetagram.invalid");
    if (target.origin !== "https://vicetagram.invalid") return fallback;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return fallback;
  }
}

function redirect(requestUrl, path) {
  return NextResponse.redirect(new URL(path, requestUrl.origin));
}

export async function GET(request) {
  const url = new URL(request.url);
  const supabase = await createClient();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = safePath(url.searchParams.get("next"), "/");

  // Supabase may send either a PKCE authorization code or an email OTP hash,
  // depending on the email template and the link that was generated.
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return redirect(url, "/login?error=auth_callback");
    }

    const isRecovery = next === "/reset-password" || next.startsWith("/reset-password?");
    return redirect(url, isRecovery ? "/reset-password?recovery=1" : next);
  }

  if (tokenHash && type) {
    const allowedTypes = new Set([
      "email",
      "signup",
      "recovery",
      "invite",
      "magiclink",
      "email_change",
    ]);

    if (!allowedTypes.has(type)) {
      return redirect(url, "/login?error=auth_callback");
    }

    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (error) {
      return redirect(url, "/login?error=auth_callback");
    }

    if (type === "recovery") {
      return redirect(url, "/reset-password?recovery=1");
    }

    return redirect(url, "/login?verified=1");
  }

  return redirect(url, "/login?error=auth_callback");
}
