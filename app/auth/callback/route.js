import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const requestedNext = url.searchParams.get("next") || "";
      // Only allow same-origin relative paths. Backslashes can be interpreted
      // as URL separators by browsers and must not bypass the leading-slash check.
      const safeNext =
        requestedNext.startsWith("/") &&
        !requestedNext.startsWith("//") &&
        !requestedNext.includes("\\")
          ? requestedNext
          : "/";
      const candidate = new URL(safeNext, url.origin);
      const destination =
        candidate.origin === url.origin ? candidate : new URL("/", url.origin);
      return NextResponse.redirect(destination);
    }
  }
  return NextResponse.redirect(new URL("/?auth_error=callback", url.origin));
}
