"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { destinationSections, destinationTripStyles, type DestinationRecord } from "@/lib/content/destinations";
import { AdminSignInForm } from "@/app/admin/login/AdminLoginClient";
import AdminImageUploadField from "./AdminImageUploadField";

export default function DestinationEditorForm({
  initial,
  mode,
}: {
  initial: DestinationRecord;
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState<"draft" | "published" | "remove" | null>(null);
  const selectedTripStyles = Array.isArray(draft.tripStyles) ? draft.tripStyles : [];

  function toggleTripStyle(value: DestinationRecord["tripStyles"][number]) {
    setDraft((current) => {
      const styles = Array.isArray(current.tripStyles) ? current.tripStyles : [];
      return {
        ...current,
        tripStyles: styles.includes(value) ? styles.filter((style) => style !== value) : [...styles, value],
      };
    });
  }

  async function save(status?: DestinationRecord["status"]) {
    setSaving(true);
    setRetry(null);
    setMessage("");
    try {
      const response = await fetch(mode === "create" ? "/api/admin/destinations" : `/api/admin/destinations/${draft.id}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, status: status ?? draft.status }),
      });
      const data = await response.json().catch(() => ({}));
      // Only retry a request explicitly rejected before the database write.
      if (needsLogin(response.status, data?.code)) {
        setRetry(status === "published" ? "published" : "draft");
        return;
      }
      if (!response.ok || !data?.ok) throw new Error(data?.code || "SAVE_FAILED");
      if (mode === "create") {
        router.push(`/admin/destinations/${data.id}/edit`);
        return;
      }
      setDraft(data.destination);
      setMessage("Destination saved.");
      router.refresh();
    } catch (error: any) {
      setMessage(error?.message || "SAVE_FAILED");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (mode === "create") {
      router.push("/admin/destinations");
      return;
    }
    setRetry(null);
    if (!window.confirm("Permanently delete this item and its saved references from all profiles? This cannot be undone.")) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/destinations/${draft.id}`, { method: "DELETE", headers: { "X-Gene-Delete": "permanent" } });
      const data = await response.json().catch(() => ({}));
      if (needsLogin(response.status, data?.code)) {
        setRetry("remove");
        return;
      }
      if (!response.ok || !data?.ok) throw new Error(data?.code || "DELETE_FAILED");
      router.push("/admin/destinations");
      router.refresh();
    } catch (error: any) {
      setMessage(error?.message || "DELETE_FAILED");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen px-6 py-10 text-white">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.28em] text-[#ffb066]">Destination Editor</div>
            <h1 className="mt-3 text-3xl font-semibold">{draft.title || "Untitled destination"}</h1>
            <p className="mt-3 text-sm text-white/60">Control the published destination card without changing the public Gene feel.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => save("draft")} disabled={saving || !!retry} className="rounded-2xl border border-white/12 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-60">Save Draft</button>
            <button onClick={() => save("published")} disabled={saving || !!retry} className="rounded-2xl bg-[#ff7a00] px-5 py-3 text-sm font-semibold text-black transition hover:bg-[#ff9330] disabled:opacity-60">Publish</button>
            <button onClick={remove} disabled={saving || !!retry} className="rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-sm font-semibold text-red-100 transition hover:bg-red-500/20 disabled:opacity-60">{mode === "create" ? "Cancel" : "Delete permanently"}</button>
          </div>
        </div>

        {retry && (
          <section className="mx-auto max-w-lg space-y-4">
            <p role="alert">Your admin session could not be verified. Your edits are still here. Keep this tab open and sign in again.</p>
            <AdminSignInForm
              key={retry}
              resumeLabel={retry === "published" ? "Sign in and publish" : retry === "draft" ? "Sign in and save draft" : "Sign in again"}
              onVerified={() => {
                if (retry === "remove") {
                  setRetry(null);
                  setMessage("Signed in. Select Delete permanently again to confirm deletion.");
                } else {
                  void save(retry);
                }
              }}
            />
            <button type="button" className="text-sm underline" onClick={() => setRetry(null)}>Continue editing</button>
          </section>
        )}
        {message ? <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white/75">{message}</div> : null}

        <section className="rounded-[34px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.28)] backdrop-blur-2xl">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Title"><input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="input" /></Field>
            <Field label="Slug"><input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} className="input" /></Field>
            <AdminImageUploadField label="Card Image" bucket="destinations" value={draft.imageUrl} onChange={(value) => setDraft({ ...draft, imageUrl: value })} />
            <AdminImageUploadField label="Icon Image" bucket="destinations" value={draft.iconUrl} onChange={(value) => setDraft({ ...draft, iconUrl: value })} />
            <Field label="Affiliate Link"><input value={draft.affiliateLink} onChange={(e) => setDraft({ ...draft, affiliateLink: e.target.value })} className="input" /></Field>
            <Field label="Destination Section">
              <select value={draft.section} onChange={(e) => setDraft({ ...draft, section: e.target.value as DestinationRecord["section"] })} className="input">
                {destinationSections.map((section) => (
                  <option key={section.value} value={section.value}>
                    {section.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as DestinationRecord["status"] })} className="input">
                <option value="draft">Draft</option>
                <option value="published">Published</option>

              </select>
            </Field>
          </div>
          <div className="mt-5">
            <div className="mb-3 text-[11px] uppercase tracking-[0.22em] text-white/44">Trip Style Tags</div>
            <div className="flex flex-wrap gap-2.5">
              {destinationTripStyles.map((style) => {
                const active = selectedTripStyles.includes(style.value);
                return (
                  <button
                    key={style.value}
                    type="button"
                    onClick={() => toggleTripStyle(style.value)}
                    className={`rounded-full border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                      active
                        ? "border-[#ff7a00]/60 bg-[#ff7a00] text-black shadow-[0_0_22px_rgba(255,122,0,0.28)]"
                        : "border-white/10 bg-white/[0.05] text-white/62 hover:border-[#ff7a00]/35 hover:text-white"
                    }`}
                  >
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4">
            <Field label="Description"><textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="input min-h-[140px]" /></Field>
          </div>
        </section>

        <style jsx global>{`
          .input {
            width: 100%;
            border-radius: 1rem;
            border: 1px solid rgba(255, 255, 255, 0.1);
            background: rgba(0, 0, 0, 0.3);
            padding: 0.85rem 1rem;
            color: white;
          }
        `}</style>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-2 text-[11px] uppercase tracking-[0.22em] text-white/44">{label}</div>
      {children}
    </label>
  );
}

function needsLogin(status: number, code?: string) {
  return (status === 401 || status === 403) &&
    (code === "NOT_AUTHED" || code === "SUPABASE_AUTH_ERROR" || code === "SESSION_EXPIRED");
}
