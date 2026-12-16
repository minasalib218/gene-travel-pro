// Edge-compatible. A short-lived cookie is issued only after Firebase and DB checks.
export const adminCookie = "__Host-gene-admin";
export const lifetime = 30 * 60;
const bytes = new TextEncoder();
async function key() {
  const secret = process.env.GENE_ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 43) throw new Error("Missing admin session configuration");
  return crypto.subtle.importKey("raw", bytes.encode(secret), {name:"HMAC", hash:"SHA-256"}, false, ["sign","verify"]);
}

export async function issueAdminSession(id: string) {
  const body = id + "." + (Date.now() + lifetime * 1000);
  const signature = await crypto.subtle.sign("HMAC", await key(), bytes.encode(body));
  return body + "." + btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export async function readAdminSession(value?: string) {
  if (!value || value.length > 180) return null;
  const [id, expiry, sig, extra] = value.split(".");
  if (!/^[a-f0-9-]{36}$/i.test(id) || !/^\d{13}$/.test(expiry) ||
      Number(expiry) <= Date.now() || !sig || extra !== undefined) return null;
  try {
    const signature = Uint8Array.from(atob(sig), c => c.charCodeAt(0));
    return await crypto.subtle.verify("HMAC", await key(), signature, bytes.encode(id+"."+expiry)) ? id : null;
  } catch { return null; }
}
