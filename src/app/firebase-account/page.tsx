"use client";

import { useEffect, useState } from "react";
import { getApps, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  sendEmailVerification, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, getDoc, getFirestore, serverTimestamp, setDoc } from "firebase/firestore";

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;

function services() {
  const app = getApps().find(a => a.name === "gene-travel") ?? initializeApp({
    apiKey, appId, projectId: "gene-48cbd", authDomain: "gene-48cbd.firebaseapp.com"
  }, "gene-travel");
  return { auth: getAuth(app), db: getFirestore(app) };
}

function explain(error: unknown) {
  const code = (error as {code?: string})?.code;
  switch (code) {
    case "auth/email-already-in-use": return "This email is already registered. Sign in or reset your password.";
    case "auth/invalid-email": return "Enter a valid email address.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements": return "Use a password with at least 6 characters.";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password": return "Email or password didn’t match. Create a Firebase account if you only used the original site.";
    case "auth/too-many-requests": return "Too many attempts. Wait before trying again.";
    case "auth/network-request-failed": return "Couldn’t reach Firebase. Check your connection and try again.";
    case "permission-denied": return "Firestore denied access to preferences. Your sign-in worked.";
    default: return code && /^auth\/[a-z-]+$/.test(code) ? "Firebase returned " + code : "Please try again later.";
  }
}

export default function FirebaseAccount() {
  const [user, setUser] = useState<User | null>();
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [currency, setCurrency] = useState("");
  useEffect(() => {
    if (!apiKey || !appId) return;
    let revision = 0;
    const { auth, db } = services();
    const unsubscribe = onAuthStateChanged(auth, async current => {
      const request = ++revision;
      setUser(current);
      setCurrency("");
      if (!current?.emailVerified) return;
      try {
        const saved = await getDoc(doc(db, "travelPreferences", current.uid));
        if (request === revision) setCurrency(saved.data()?.currency ?? "USD");
      } catch {
        if (request === revision) setMessage("Could not load preferences. Refresh to retry.");
      }
    });
    return () => { revision++; unsubscribe(); };
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch (error) { setMessage(explain(error)); }
    finally { setBusy(false); }
  }

  if (!apiKey || !appId) return <main>Account setup is pending.</main>;
  const button = "rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-50";
  return <main className="mx-auto max-w-md space-y-6 px-6 py-16">
    <h1 className="text-3xl font-semibold">Your Gene Travel account</h1>
    {user === undefined ? <p>Loading account…</p> : !user ?
      <form onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const email = String(form.get("email")).trim();
        const password = String(form.get("password"));
        void run(async () => {
          const { auth } = services();
          if (mode === "reset") {
            await sendPasswordResetEmail(auth, email);
            setMessage("If there’s a Firebase account for this address, check your inbox for a reset link.");
            setMode("login");
          } else if (mode === "signup") {
            const result = await createUserWithEmailAndPassword(auth, email, password);
            try { await sendEmailVerification(result.user); }
            catch (error) {
              setMessage("Account created. Verification email failed. " + explain(error));
              return;
            }
            setMessage("Verification email sent.");
          } else await signInWithEmailAndPassword(auth, email, password);
        });
      }}>
        <fieldset disabled={busy} className="grid gap-4">
          <label>Email<input className="block w-full rounded border p-2" name="email" type="email" autoComplete="email" required /></label>
          {mode !== "reset" && <label>Password
            <input className="block w-full rounded border p-2" name="password" type="password"
              minLength={mode === "signup" ? 6 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
          </label>}
          {mode === "signup" && <p>Use at least 6 characters. Your original site password won’t transfer automatically.</p>}
          <button type="submit" className={button}>
            {mode === "login" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset email"}
          </button>
          {mode === "login" ? <>
            <button type="button" className="underline" onClick={() => {setMode("signup"); setMessage("");}}>New here? Create an account</button>
            <button type="button" className="underline" onClick={() => {setMode("reset"); setMessage("");}}>Forgot password?</button>
          </> : <button type="button" className="underline" onClick={() => {setMode("login"); setMessage("");}}>Back to sign in</button>}
        </fieldset>
      </form> :
      <fieldset disabled={busy} className="grid gap-4">
        <p>{user.email}</p>
        {!user.emailVerified ? <>
          <p>Verify your email, then sign out and back in to access your preferences.</p>
          <button onClick={() => run(async () => {
            await sendEmailVerification(user);
            setMessage("Verification email sent.");
          })}>Resend verification</button>
        </> : currency && <>
          <label>Preferred currency <select value={currency} onChange={e => setCurrency(e.target.value)}>
            {["USD","EUR","GBP"].map(code => <option key={code}>{code}</option>)}
          </select></label>
          <button className={button} onClick={() => run(async () => {
            await setDoc(doc(services().db, "travelPreferences", user.uid), { currency, updatedAt: serverTimestamp() });
            setMessage("Preferences saved.");
          })}>Save preferences</button>
        </>}
        <button className="underline" onClick={() => run(() => signOut(services().auth))}>Sign out</button>
      </fieldset>}
    <p role="status">{message}</p>
  </main>;
}
