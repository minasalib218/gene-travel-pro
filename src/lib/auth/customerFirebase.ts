// Edge-compatible. Only a server-validated Firebase ID token belongs in this cookie.
export const customerCookie = "__Host-gene-traveler";
export async function firebase(action: "signInWithPassword"|"signUp"|"update"|"sendOobCode"|"lookup", body: object) {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!key) throw new Error("Missing Firebase configuration");
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:" + action + "?key=" + key, {
    method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(body),
    cache: "no-store", signal: AbortSignal.timeout(10000)
  });
  const data = await response.json();
  if (!response.ok && !data.error) throw new Error("Firebase unavailable");
  return data;
}

export async function verifiedCustomer(token?: string) {
  if (!token || token.length > 3900) return null;
  // Firebase verifies signature and expiry. Also reject stale verification and password resets.
  const account = (await firebase("lookup",{idToken: token})).users?.[0];
  if (!account?.localId || account.disabled || !account.email || !account.emailVerified) return null;
  const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
  if (claims.aud !== "gene-48cbd" || claims.iss !== "https://securetoken.google.com/gene-48cbd" ||
      claims.sub !== account.localId || claims.email_verified !== true || claims.email !== account.email ||
      !(claims.exp * 1000 > Date.now()) || !(claims.auth_time >= Number(account.validSince || 0))) return null;
  return { uid: String(account.localId), email: String(account.email).toLowerCase(), name: String(account.displayName || "").slice(0,120) };
}
