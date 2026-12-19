import { NextResponse } from "next/server";

export function destinationAuthError(code: string) {
  const signIn = code === "SUPABASE_AUTH_ERROR" || code === "NOT_AUTHED";
  return NextResponse.json(
    { ok: false, code: signIn ? "SESSION_EXPIRED" : code },
    { status: signIn ? 401 : 403, headers: { "Cache-Control": "no-store" } },
  );
}
