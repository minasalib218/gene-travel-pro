import { NextResponse } from "next/server";
import { firebase } from "@/lib/auth/customerFirebase";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(email);
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      !req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({error:"Invalid request."},{status:403});
  try {
    const body = await req.json();

    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();

    const birthDate = String(body.birthDate ?? "").trim();
    const password = String(body.password ?? "");
    const confirm = String(body.confirm ?? "");



    if (!fullName || fullName.length < 3) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }

    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: "Use a valid email address." }, { status: 400 });
    }

    const cutoff = new Date();
    cutoff.setUTCFullYear(cutoff.getUTCFullYear()-13);
    if (!birthDate || !Number.isFinite(Date.parse(birthDate)) || Date.parse(birthDate)>cutoff.getTime()) {
      return NextResponse.json({ error: "Enter a valid birth date. You must be at least 13." }, { status: 400 });
    }

    if (!password || password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }

    if (password !== confirm) {
      return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const created = await firebase("signUp",{email,password,returnSecureToken:true});
    if (!created.idToken) {
      const message = created.error?.message === "EMAIL_EXISTS" ?
        "This email already has an account. Sign in or reset your password." :
        "Could not register. Check your details or try again later.";
      return NextResponse.json({error:message},{status:400});
    }
    const updated = await firebase("update",{idToken:created.idToken,displayName:fullName.slice(0,120),returnSecureToken:true});
    const sent = await firebase("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:updated.idToken || created.idToken});
    return NextResponse.json({ok:true,verificationSent:!sent.error},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return NextResponse.json({error:"Registration unavailable. If you already registered, sign in to resend verification."},{status:503});
  }
}
