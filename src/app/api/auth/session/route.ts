import { NextResponse } from "next/server";
import { customerCookie, firebase, verifiedCustomer } from "@/lib/auth/customerFirebase";
import { customerUser, linkCustomer } from "@/lib/auth/customerIdentity";
import { ensureUserProfile } from "@/lib/profile/ensureUserProfile";
import { mergeGuestDataIntoUser, readGuestIdentityFromCookieHeader } from "@/lib/profile/guestMerge";

const headers = { "Cache-Control": "private, no-store" };
function fail(error: string, status: number) {
  return NextResponse.json({ok:false,error},{status,headers});
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      !req.headers.get("content-type")?.startsWith("application/json")) return fail("Invalid request.",403);
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email || !password) return fail("Enter your email and password.",400);
    const result = await firebase("signInWithPassword",{email,password,returnSecureToken:true});
    if (result.error?.message?.startsWith("TOO_MANY")) return fail("Too many attempts. Try again later.",429);
    if (!result.idToken) return fail("Check your email and password. If you used the original site, register with the same email and verify it to reconnect your trips.",401);
    const identity = await verifiedCustomer(result.idToken);
    if (!identity) {
      const account = (await firebase("lookup",{idToken:result.idToken})).users?.[0];
      if (account?.emailVerified === false && !account.disabled) {
        const sent = await firebase("sendOobCode",{requestType:"VERIFY_EMAIL",idToken:result.idToken});
        return fail(sent.error ? "Verify your email before signing in. Check your inbox or try again later." :
          "Check your email for a verification link. Open it, then sign in again.",403);
      }
      return fail("Could not verify your account. Sign in again.",403);
    }
    if (identity.email !== email || identity.uid !== result.localId) return fail("Account mismatch.",403);
    await linkCustomer(identity);
    const user = await customerUser(identity);
    if (!user) return fail("Account unavailable. Contact support.",403);
    await ensureUserProfile(user, "SIGN_IN");
    await mergeGuestDataIntoUser({userId:user.id,...readGuestIdentityFromCookieHeader(req.headers.get("cookie")),source:"firebase_login"}).catch(() => undefined);
    const res = NextResponse.json({ok:true},{headers});
    res.cookies.set("__Host-gene-admin","",{httpOnly:true,secure:true,path:"/",maxAge:0});
    res.cookies.set(customerCookie,result.idToken,{httpOnly:true,secure:true,sameSite:"lax",path:"/",maxAge:3500});
    return res;
  } catch (error) {
    if (error instanceof Error && error.message === "LINK_CONFLICT") return fail("Account requires review. Administrators should use the admin login.",403);
    return fail("The account service is temporarily unavailable. Please retry.",503);
  }
}

export async function GET() {
  const { cookies } = await import("next/headers");
  const active = await verifiedCustomer(cookies().get(customerCookie)?.value).catch(() => null);
  return new NextResponse(null,{status:active ? 204 : 200,headers});
}
