"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Heart,
  MapPin,
  CalendarDays,
  Globe2,
  Compass,
  Tag,
  Ticket,
} from "lucide-react";
import { displayPrice } from "@/lib/card-copy";
import type { ListingCard, ListingKind } from "./CollectionShowcasePage";
import ui from "./listings.module.css";

const durationPattern = /\b(\d+)\s*[-– ]?\s*(days?|nights?)\b/i;
function compactTitle(title: string) {
  const text = title
    .trim()
    .replace(/^relaxed discovery:\s*/i, "")
    .replace(/^the luxury (.+) adventure journey in \d+ days$/i, "$1 adventure")
    .replace(/^\d+[- ]days?\s+(?=\w)/i, "")
    .replace(/\s+-\s+Premium$/i, "")
    .replace(/\s+& Glamping Luxury Desert Camp$/i, "");
  return (text || title).replace(/(^|\s)\p{L}/u, (c) => c.toUpperCase());
}
function clean(value: string) {
  return value
    .trim()
    .replace(/\s*,\s*/g, ", ")
    .replace(/\.$/, "")
    .replace(/(^|, )\p{L}/gu, (c) => c.toUpperCase());
}
function priceBand(price?: string) {
  if (!price) return "";
  const match = displayPrice(price).match(/^\$([\d,]+(?:\.\d+)?)$/);
  if (!match) return "";
  const dollars = Number(match[1].replaceAll(",", ""));
  return dollars < 1000 ? "Under $1,000" : dollars < 2000 ? "$1,000 – $1,999.99" : "$2,000+";
}

function filtersFor(kind: ListingKind) {
  const location = {
    label: kind === "destinations" ? "Region" : kind === "offers" || kind === "ready-plans" ? "Destination" : "Location",
    icon: kind === "destinations" ? Globe2 : MapPin,
    values: (c: ListingCard) => [clean(c.location)],
  };
  const style = { label: "Travel style", icon: Compass, values: (c: ListingCard) => c.styles || [] };
  if (kind === "destinations") return [location, style];
  if (kind === "ready-plans")
    return [location, style, { label: "Duration", icon: CalendarDays, values: (c: ListingCard) => [c.duration || ""] }];
  if (kind === "offers")
    return [
      location,
      { label: "Price range", icon: Tag, values: (c: ListingCard) => [priceBand(c.price)] },
      style,
    ];
  return [
    location,
    { label: "Event type", icon: Ticket, values: (c: ListingCard) => [clean(c.category || "")] },
    { label: "Date", icon: CalendarDays, values: (c: ListingCard) => [c.date || ""] },
  ];
}

function Picture({ card }: { card: ListingCard }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={ui.photo}>
      {!failed && (
        <Image
          src={card.image}
          alt=""
          fill
          sizes="(min-width: 1344px) 305px, (min-width: 1024px) 24vw, (min-width: 768px) 32vw, 48vw"
          unoptimized={/\.jfif$/i.test(card.image)}
          onError={() => setFailed(true)}
        />
      )}
      {failed && <span className={ui.unavailable}>Photo unavailable</span>}
      {(card.discount || card.category) && (
        <span className={card.discount ? ui.deal : ui.badge}>
          {card.discount || clean(card.category || "")}
        </span>
      )}
    </div>
  );
}

export default function ListingGrid({
  kind,
  cards,
  initialSaved,
}: {
  kind: ListingKind;
  cards: ListingCard[];
  initialSaved: string[];
}) {
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(() => new Set(initialSaved));
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState("");
  const filters = useMemo(
    () =>
      filtersFor(kind)
        .map((f) => ({
          ...f,
          options: Array.from(new Set(cards.flatMap(f.values).filter(Boolean))).sort((a, b) =>
            f.label === "Price range"
              ? Number(!a.startsWith("Under")) - Number(!b.startsWith("Under")) || a.localeCompare(b)
              : a.localeCompare(b),
          ),
        }))
        .filter((f) => f.options.length > 0),
    [kind, cards],
  );
  const active = Object.values(selected).some(Boolean);
  const visible = cards.filter((c) =>
    filters.every((f) => !selected[f.label] || f.values(c).includes(selected[f.label])),
  );
  const plans = kind === "ready-plans";
  const plural = plans ? "ready plans" : kind;
  const noun = plural.slice(0, -1);
  async function toggle(card: ListingCard) {
    if (pending.includes(card.id)) return;
    const add = !saved.has(card.id);
    const destination = kind === "destinations";
    const endpoint = plans ? "/api/profile/favorites" : destination ? "/api/profile/destinations" : "/api/profile/wishlist";
    const payload = plans ? { readyPlanId: card.id } : destination
      ? { destinationId: card.id }
      : {
          itemType: "other",
          title: card.title,
          provider: "gene-home",
          destination: card.location || null,
          imageUrl: new URL(card.image, window.location.origin).href,
          href: card.href,
          metadata: { homeItemType: noun, sourceId: card.id },
        };
    setError("");
    setPending((ids) => [...ids, card.id]);
    try {
      const response = await fetch(endpoint, {
        method: add ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        const returnTo = location.pathname + location.search + location.hash;
        if (add) {
          try {
            localStorage.setItem(
              "gene.pendingAction",
              JSON.stringify(plans ? {
                type: "favorite_ready_plan", readyPlanId: card.id, returnTo, createdAt: Date.now(),
              } : {
                type: "home_favorite",
                endpoint,
                method: "POST",
                payload,
                returnTo,
                createdAt: Date.now(),
              }),
            );
          } catch {}
        }
        location.href = "/signin?next=" + encodeURIComponent(returnTo);
        return;
      }
      if (!response.ok) throw Error();
      setSaved((prev) => {
        const next = new Set(prev);
        if (add) next.add(card.id);
        else next.delete(card.id);
        return next;
      });
      window.dispatchEvent(
        plans ? new CustomEvent("gene:ready-plan-favorite-change", {
          detail: { readyPlanId: card.id, saved: add },
        }) : new CustomEvent("gene:home-favorite-change", {
          detail: { kind: noun, id: card.id, href: card.href, title: card.title, saved: add },
        }),
      );
    } catch {
      setError("Couldn’t update favorites. Please try again.");
    } finally {
      setPending((ids) => ids.filter((id) => id !== card.id));
    }
  }
  return (
    <>
      <div className={ui.controls}>
        <div className={ui.filters} role="group" aria-label="Filter results">
          {filters.map(({ label, options, icon: Icon }) => (
            <label key={label} className={ui.filter} data-active={!!selected[label]}>
              <Icon size={16} aria-hidden />
              <span>{selected[label] || label}</span>
              <ChevronDown size={15} aria-hidden />
              <select
                aria-label={label}
                value={selected[label] || ""}
                onChange={(e) => setSelected({ ...selected, [label]: e.target.value })}
              >
                <option value="">All {label.toLowerCase()}s</option>
                {options.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {active && (
            <button className={ui.clear} onClick={() => setSelected({})}>
              Clear filters
            </button>
          )}
        </div>
        <span className={ui.count} aria-live="polite">
          {visible.length} {visible.length === 1 ? noun : plural}
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      <section className={ui.grid} id={"all-" + kind} aria-label={plural}>
        {visible.map((card) => {
          const isSaved = saved.has(card.id);
          const duration = (card.duration || card.title.match(durationPattern)?.[0])?.replace(
            /^(\d+)\s*[-– ]?\s*(day|night)s?$/i,
            (_, n, unit) => n + " " + unit.toLowerCase() + (n === "1" ? "" : "s"),
          );
          const details =
            kind === "destinations" || plans
              ? [card.styles?.[0], duration].filter(Boolean).join(" · ")
              : card.date || duration;
          return (
            <article key={card.id} className={ui.card}>
              <Link href={card.href} prefetch={false} aria-label={card.title} className={ui.link}>
                <Picture card={card} />
                <div className={ui.body}>
                  <h2 className={plans ? ui.planTitle : undefined} title={card.title}>{plans ? card.title : compactTitle(card.title)}</h2>
                  {card.location && (
                    <div className={ui.location}>
                      <MapPin size={14} aria-hidden />
                      <span title={card.location}>{clean(card.location)}</span>
                    </div>
                  )}
                  {details && <div className={ui.meta}>{details}</div>}
                  {kind !== "destinations" && (
                    <div className={ui.bottom}>
                      {card.price && <strong>{plans ? "From " : ""}{displayPrice(card.price)}</strong>}
                      <span className={ui.action}>
                        View {plans ? "Plan" : kind === "events" ? "Event" : "Offer"} <ArrowUpRight size={15} aria-hidden />
                      </span>
                    </div>
                  )}
                </div>
              </Link>
              <button
                type="button"
                aria-pressed={isSaved}
                aria-label={(isSaved ? "Remove from favorites: " : "Save to favorites: ") + card.title}
                className={ui.heart}
                disabled={pending.includes(card.id)}
                onClick={() => toggle(card)}
              >
                <Heart size={19} aria-hidden fill={isSaved ? "currentColor" : "none"} />
              </button>
            </article>
          );
        })}
      </section>
      {!visible.length && (
        <div className={ui.empty}>
          {active ? (
            <>
              No matches for these filters.{" "}
              <button className={ui.clear} onClick={() => setSelected({})}>
                Show all {plural}
              </button>
            </>
          ) : (
            "No " + plural + " are available right now."
          )}
        </div>
      )}
    </>
  );
}
