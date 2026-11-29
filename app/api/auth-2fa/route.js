import { NextResponse } from "next/server";

// The former endpoint stored password material and issued client-generated
// verification codes. Supabase Auth now owns registration, passwords and email
// confirmation. This endpoint intentionally cannot create or verify accounts.
export async function POST() {
  return NextResponse.json(
    { ok: false, error: "Este endpoint fue retirado. Usa Supabase Auth desde /login." },
    { status: 410 }
  );
}
