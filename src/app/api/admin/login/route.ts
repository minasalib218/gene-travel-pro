import { NextResponse } from "next/server";
import { activeAdmin } from "@/lib/admin/firebaseAdmin";
import { adminCookie, issueAdminSession, lifetime } from "@/lib/admin/adminSession";

function fail(error: string, status: number) {
  return NextResponse.json({ok:false, error}, {status, headers:{"Cache-Control":"no-store"}});
}

async function firebase(action: string, body: object) {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!key) throw new Error("Missing Firebase configuration");
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:" + action + "?key=" + key, {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
    cache:"no-store", signal:AbortSignal.timeout(10000)
  });
  const data = await response.json();
  if (!response.ok && !data?.error) throw new Error("Unexpected Firebase response");
  return data;
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail("Reload this page and try again.",403);
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body?.password;
  if (!email || typeof password !== "string" || !password) return fail("Enter your email and password.",400);
  try {
    const result = await firebase("signInWithPassword", {email,password,returnSecureToken:true});
    if (result.error || !result.idToken) {
      const reason = result.error?.message ?? "";
      if (reason.startsWith("TOO_MANY_ATTEMPTS")) return fail("Too many attempts. Please wait before retrying.",429);
      if (["INVALID_LOGIN_CREDENTIALS","EMAIL_NOT_FOUND","INVALID_PASSWORD","INVALID_EMAIL","USER_DISABLED"].includes(reason))
        return fail("Check your Firebase email and password or use the reset link below.",401);
      return fail("Firebase could not complete sign-in. Check your account settings.",503);
    }
    const account = (await firebase("lookup",{idToken:result.idToken})).users?.[0];
    if (!account || account.disabled || account.localId !== result.localId ||
        account.email?.toLowerCase() !== email) return fail("Could not confirm your Firebase identity.",403);
    if (account.emailVerified !== true) {
      const sent = await firebase("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:result.idToken});
      return fail(sent.error ? "Verify your email first. Check your inbox or use the account link below to resend." :
        "We sent a verification link. Open it, then sign in here again.",403);
    }
    const id = await activeAdmin(account.email.toLowerCase(), null);
    if (!id) return fail("This verified email has no active Gene Travel admin role.",403);
    const res = NextResponse.json({ok:true,next:"/admin"},{headers:{"Cache-Control":"no-store"}});
    res.cookies.set("__Host-gene-traveler","",{httpOnly:true,secure:true,path:"/",maxAge:0});
    res.cookies.set(adminCookie, await issueAdminSession(id), {
      httpOnly:true, secure:true, sameSite:"strict", path:"/", maxAge:lifetime
    });
    return res;
  } catch {
    return fail("Unable to verify admin access right now. Try again shortly.",503);
  }
}
