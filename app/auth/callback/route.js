import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

const OTP_TYPES = new Set(["signup", "email", "magiclink", "recovery", "invite", "email_change"]);

function safeDestination(value, origin) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return new URL("/", origin);
  try {
    const destination = new URL(value, origin);
    if (destination.origin !== origin) return new URL("/", origin);
    return destination;
  } catch {
    return new URL("/", origin);
  }
}

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash") || url.searchParams.get("token");
  const type = url.searchParams.get("type");
  const flow = url.searchParams.get("flow");
  const authErrorCode = url.searchParams.get("error_code") || url.searchParams.get("error");
  let verificationError = null;

  if (authErrorCode) {
    verificationError = { code: authErrorCode };
  } else if (code || (tokenHash && OTP_TYPES.has(type))) {
    try {
      const supabase = await createClient();
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        verificationError = error;
      } else {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
        verificationError = error;
      }
    } catch (error) {
      verificationError = error;
    }
  } else {
    verificationError = { code: "missing_or_invalid_token" };
  }

  if (verificationError) {
    const reason = /expired|invalid|otp_expired/i.test(
      String(verificationError.code || verificationError.message || authErrorCode || "")
    ) ? "expired" : "invalid";
    const destination = new URL("/login", url.origin);
    destination.searchParams.set("error", "auth_callback");
    destination.searchParams.set("reason", reason);
    const response = NextResponse.redirect(destination);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const isRecovery = type === "recovery" || flow === "recovery" || url.searchParams.get("next") === "/reset-password";
  const destination = isRecovery
    ? new URL("/reset-password?flow=recovery", url.origin)
    : safeDestination(url.searchParams.get("next"), url.origin);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
