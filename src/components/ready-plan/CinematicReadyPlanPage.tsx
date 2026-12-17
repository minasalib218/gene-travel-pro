"use client";

import { useEffect, useRef, useState, type TouchEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, ChevronLeft, ChevronRight, MapPin, Plane, X, Bookmark } from "lucide-react";
import GeneLogo from "@/components/brand/GeneLogo";
import type {
  ReadyPlanContent,
  ReadyPlanTimelineItem as Activity,
  ReadyPlanSuggestion as Suggestion,
} from "@/lib/ready-plan-content";
import {
  staysFor,
  hotelArrival,
  eligible,
  replacement,
  costChange,
  emptyChoices,
  type Choices,
} from "@/lib/ready-experience";
import ReadyPlanFavoriteButton from "./ReadyPlanFavoriteButton";
import ReadyPlanViewTracker from "./ReadyPlanViewTracker";
import styles from "./experience.module.css";

type Props = {
  planId: string;
  slug: string;
  content: ReadyPlanContent;
  country?: string;
  currency?: string;
  bookableItemIds: string[];
  bookableItemRecordIds: Record<string, string>;
  trackView?: boolean;
};
type Session = {
  choices: Choices;
  pending: string[];
  day: number;
  expanded: string;
  scope: string;
  favorite: boolean;
};
type Swap = { activity?: Activity; suggestion?: Suggestion };
const suggestionKey = (s: Suggestion) => "suggestion/" + s.id;
const useful = (s?: string) =>
  s &&
  !/^(?:use the admin|admin note|a polished ready plan|a journey curated with atmosphere|strong fit for the mood|add your|untitled|plan item$|suggestion$|travel item$|https?:|live pric|pending)/i.test(
    s.trim(),
  );
const titleCase = (s: string) =>
  s === s.toUpperCase() ? s.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase()) : s;
const READY_PLAN_IMAGE_FALLBACK = "/bg/home-hero.png";
function Photo({
  src,
  backup,
  hero = false,
  small = false,
}: {
  src?: string;
  backup?: string;
  hero?: boolean;
  small?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const image = [src, backup, READY_PLAN_IMAGE_FALLBACK].find(
    (url) => url && /^(https:\/\/|\/[^/])/.test(url) && !failed.includes(url),
  );
  if (!image) return null;
  const remote =
    image.startsWith("https://") && !image.startsWith("https://res.cloudinary.com/trw9psan/image/upload/");
  return (
    <Image
      unoptimized={remote}
      referrerPolicy="no-referrer"
      src={image}
      loader={image.startsWith("https://res.cloudinary.com/trw9psan/image/upload/") ?
        ({src, width}) => src.replace("/image/upload/", `/image/upload/c_limit,w_${width},q_auto,f_auto/`) :
        undefined}
      alt=""
      fill
      priority={hero}
      loading={hero ? "eager" : "lazy"}
      sizes={hero ? "100vw" : small ? "(max-width: 760px) 48vw, 350px" : "(max-width: 760px) 100vw, 720px"}
      onError={() => setFailed((list) => [...list, image])}
    />
  );
}

export default function CinematicReadyPlanPage(props: Props) {
  return <Experience key={props.planId} {...props} />;
}
function Experience({
  planId,
  slug,
  content,
  country,
  currency = "USD",
  bookableItemIds,
  bookableItemRecordIds,
  trackView = true,
}: Props) {
  const { hero, days, journeyOverview: overview } = content;
  const hotels = staysFor(days);
  const [state, setState] = useState<Session>({
    choices: emptyChoices,
    pending: [],
    day: 0,
    expanded: hotels[0]?.item.id || "",
    scope: trackView ? "" : "preview",
    favorite: false,
  });
  const [warning, setWarning] = useState("");
  const [swap, setSwap] = useState<Swap>({});
  const modal = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const nav = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const direction = useRef(1);
  const early = useRef<Partial<Session>>({});
  const queue = useRef(Promise.resolve());
  const url = "/api/ready-plans/" + encodeURIComponent(slug) + "/choices";
  const sessionKey = (scope: string) => "gene.ready.v1:" + planId + ":" + scope;
  useEffect(() => {
    if (!trackView) return;
    const abort = new AbortController();
    async function restore() {
      let data: { scope: string; choices?: Choices; favorite?: boolean } = { scope: "guest" };
      try {
        const res = await fetch(url, { signal: abort.signal, cache: "no-store" });
        if (!res.ok) throw Error();
        data = await res.json();
      } catch {
        if (abort.signal.aborted) return;
        setWarning("Changes will stay in this tab.");
      }
      let cached: Partial<Session> = {};
      try {
        cached = JSON.parse(sessionStorage.getItem(sessionKey(data.scope)) || "{}");
      } catch {}
      if (abort.signal.aborted) return;
      const edits = early.current;
      const saved = data.choices ?? cached.choices ?? emptyChoices;
      const restored: Session = {
        pending: [],
        expanded: hotels[0]?.item.id || "",
        ...cached,
        ...edits,
        scope: data.scope,
        favorite: !!data.favorite,
        day: edits.day ?? (days[cached.day ?? 0] ? (cached.day ?? 0) : 0),
        choices: edits.choices
          ? {
              stays: { ...saved.stays, ...edits.choices.stays },
              swaps: { ...saved.swaps, ...edits.choices.swaps },
              booked: Array.from(new Set([...saved.booked, ...edits.choices.booked])),
            }
          : saved,
      };
      setState(restored);
      if (Object.keys(edits).length) persist(restored, !!edits.choices);
      early.current = {};
    }
    void restore();
    return () => abort.abort();
  }, [planId, url, trackView, days]);
  const { choices, pending, day: index, expanded, scope } = state;
  const day = days[index];
  const canBook = (id: string) => bookableItemIds.includes(id);
  const href = (id: string) =>
    "/api/affiliate/redirect?itemId=" + encodeURIComponent(planId + ":" + (bookableItemRecordIds[id] ?? id));
  const flight = days.flatMap((d) => d.timelineItems).find((i) => i.type === "flight" && canBook(i.id));
  const total = costChange(days, choices, currency, overview.estimatedCost);
  const cover = hero.backgroundImage;
  const scenic = (src?: string) =>
    src && !src.startsWith("/travel-art/") && !/flight\./i.test(src) ? src : undefined;
  const dayPhoto = (d: typeof day) =>
    [d?.heroImage, d?.previewImage, cover].find((url) => scenic(url) && !url?.startsWith("https://commons."));
  const heroPhoto = scenic(cover) || days.map(dayPhoto).find(Boolean) || cover;
  const backdrop = (d: typeof day) => dayPhoto(d) || heroPhoto;
  const selected = day?.timelineItems.filter((i) => i.type !== "flight" && !hotelArrival(i)) || [];
  const alternatives = (i: Activity) =>
    day.suggestions.filter((s) => eligible(i, s) && !Object.values(choices.swaps).includes(s.id));
  const available =
    day?.suggestions.filter((s) => useful(s.title) && !Object.values(choices.swaps).includes(s.id)) || [];
  function change(patch: Partial<Session>) {
    const updated = { ...state, ...patch };
    setState(updated);
    if (!trackView) return;
    if (!scope) {
      early.current = { ...early.current, ...patch };
      return;
    }
    persist(updated, !!patch.choices);
  }
  function persist(updated: Session, saveChoices: boolean) {
    const { scope } = updated;
    try {
      sessionStorage.setItem(sessionKey(scope), JSON.stringify(updated));
    } catch {}
    if (!saveChoices || scope === "guest") return;
    queue.current = queue.current
      .then(async () => {
        const res = await fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json", "x-viewer": scope },
          body: JSON.stringify(updated.choices),
          keepalive: true,
        });
        if (!res.ok) throw Error();
        setWarning("");
      })
      .catch(() => setWarning("Changes saved in this tab only. Please sign in again to sync."));
  }
  function book(key: string) {
    if (!canBook(key)) return null;
    if (choices.booked.includes(key))
      return (
        <span className={styles.booked}>
          <Check /> Booked
        </span>
      );
    if (pending.includes(key)) {
      const remaining = pending.filter((id) => id !== key);
      return (
        <>
          <button
            className={styles.primary}
            onClick={() =>
              change({ pending: remaining, choices: { ...choices, booked: [...choices.booked, key] } })
            }
          >
            Mark as booked
          </button>
          <button className={styles.outline} onClick={() => change({ pending: remaining })}>
            Cancel
          </button>
        </>
      );
    }
    return trackView ? (
      <a
        className={styles.primary}
        href={href(key)}
        target="_blank"
        rel="sponsored noopener noreferrer"
        onClick={() => change({ pending: [...pending, key] })}
      >
        Book Now
      </a>
    ) : (
      <button disabled className={styles.primary}>
        Book Now
      </button>
    );
  }
  function navigate(n: number) {
    if (!days[n] || n === index) return;
    direction.current = Math.sign(n - index);
    change({ day: n });
    if (section.current && section.current.getBoundingClientRect().top < 50)
      section.current.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    const el = nav.current?.children[index] as HTMLElement | undefined;
    if (el && nav.current)
      nav.current.scrollLeft = el.offsetLeft - (nav.current.clientWidth - el.clientWidth) / 2;
  }, [index, scope]);
  function swipe(e: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x,
      dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.6) navigate(index + (dx < 0 ? 1 : -1));
  }
  function openSwap(next: Swap) {
    setSwap(next);
    modal.current?.showModal();
  }
  function replace(activity: Activity, suggestion?: Suggestion) {
    const swaps = { ...choices.swaps };
    if (suggestion) swaps[activity.id] = suggestion.id;
    else delete swaps[activity.id];
    change({ choices: { ...choices, swaps } });
    modal.current?.close();
  }
  const location = day?.destinationLabel;
  const dayTitle = day?.title?.replace(/^day\s*\d+\s*[:·–—-]?\s*/i, "").trim() || location;
  const notes = day?.notes.filter((n) => useful(n.text) && !/^admin/i.test(n.title)) || [];
  const [lead, ...rest] = hero.title.split(/\s*:\s*/);
  const info = [
    days.length + " " + (days.length === 1 ? "day" : "days"),
    overview.tripStyle,
    overview.travelers,
  ].filter(Boolean);
  const more = rest.join(": ");
  return (
    <main className={styles.page}>
      {trackView && (
        <ReadyPlanViewTracker
          readyPlanId={planId}
          slug={slug}
          title={hero.title}
          destination={overview.destinations}
        />
      )}
      <header className={styles.top}>
        <Link aria-label="All ready plans" href="/ready-plans">
          <ChevronLeft />
          <GeneLogo priority imageClassName="w-[68px] h-auto" />
        </Link>
        {trackView ? (
          <ReadyPlanFavoriteButton
            key={scope}
            readyPlanId={planId}
            initialSaved={state.favorite}
            className={styles.favorite}
          />
        ) : (
          <Bookmark />
        )}
      </header>
      <section className={styles.hero}>
        <Photo src={heroPhoto} backup={cover} hero />
        <div className={styles.heading}>
          <span>
            {country || days[0]?.countryLabel || overview.destinations || days[0]?.destinationLabel}
          </span>
          <h1 className={lead.length > 26 ? styles.long : undefined}>
            {titleCase(lead).replace(/ Del /g, " del ")}
          </h1>
          <details>
            <summary>{info.join(" · ")}</summary>
            {more && <h3>{titleCase(more)}</h3>}
            {useful(hero.subtitle) && <p>{hero.subtitle}</p>}
            {overview.destinations && <p>{overview.destinations}</p>}
            {useful(overview.estimatedCost) && /\d/.test(overview.estimatedCost) && (
              <p>Estimated cost · {overview.estimatedCost}</p>
            )}
          </details>
        </div>
      </section>
      <div className={styles.layout}>
        <aside>
          {hotels.length > 0 && (
            <>
              <h2>Choose your stay</h2>
              {hotels.map(({ day: d, item, nights }) => {
                const open = expanded === item.id;
                const chosen = choices.stays[d.id] === item.id || (!choices.stays[d.id] && open);
                const checkin = /^check[ -]?in$/i.test(item.title);
                return (
                  <article key={item.id} data-selected={chosen} className={styles.hotel}>
                    <button
                      className={styles.hotelFace}
                      aria-expanded={open}
                      aria-controls={"stay-" + item.id}
                      onClick={() =>
                        change({
                          expanded: open ? "" : item.id,
                          choices: { ...choices, stays: { ...choices.stays, [d.id]: item.id } },
                        })
                      }
                    >
                      <Photo src={item.imageUrl || backdrop(d)} backup={heroPhoto} />
                      <span className={styles.hotelLabel}>
                        {checkin ? d.destinationLabel + " · Check in" : item.title}
                      </span>
                      <span className={chosen ? styles.tick : styles.select}>
                        {chosen ? <Check aria-label="Selected" /> : "Select"}
                      </span>
                    </button>
                    <div id={"stay-" + item.id} className={styles.reveal} aria-hidden={!open}>
                      <div>
                        <div className={styles.hotelBody}>
                          <div className={styles.stayLine}>
                            <strong>
                              {nights
                                ? "Book " + nights + (nights === 1 ? " night" : " nights")
                                : d.destinationLabel}
                            </strong>
                            <span>
                              Check-in Day {d.dayNumber}
                              {nights ? " · Check-out Day " + (d.dayNumber + nights) : ""}
                            </span>
                          </div>
                          {useful(item.description) && (
                            <details>
                              <summary>Hotel details</summary>
                              <p>{item.description}</p>
                            </details>
                          )}
                          <div className={styles.actions}>
                            {item.price && <b>{item.price}</b>}
                            {book(item.id)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </>
          )}
          {flight && (
            <a
              className={styles.flight}
              href={trackView ? href(flight.id) : undefined}
              target="_blank"
              rel="sponsored noopener noreferrer"
            >
              <Plane fill="currentColor" /> Flights <ChevronRight />
            </a>
          )}
        </aside>
        {day && (
          <section className={styles.itinerary} ref={section}>
            <h2>Your daily itinerary</h2>
            <div className={styles.tabs} ref={nav} aria-label="Itinerary days">
              {days.map((d, n) => (
                <button key={d.id} aria-pressed={index === n} onClick={() => navigate(n)}>
                  Day {d.dayNumber}
                </button>
              ))}
            </div>
            <div key={day.id} className={styles.change} data-back={direction.current < 0}>
              <div
                className={styles.timeline}
                onTouchStart={(e) => {
                  touch.current =
                    e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
                }}
                onTouchCancel={() => {
                  touch.current = null;
                }}
                onTouchEnd={swipe}
              >
                <h3 aria-live="polite">
                  Day {day.dayNumber}
                  {dayTitle ? " · " + dayTitle : ""}
                </h3>
                {(useful(day.description) || notes.length > 0) && (
                  <details className={styles.notes}>
                    <summary>Day details</summary>
                    {useful(day.description) && <p>{day.description}</p>}
                    {notes.map((n) => (
                      <p key={n.id}>
                        <strong>{n.title}</strong> {n.text}
                      </p>
                    ))}
                  </details>
                )}
                {selected.map((item) => {
                  const alt = replacement(day, item, choices);
                  const key = alt ? suggestionKey(alt) : item.id;
                  const title = alt?.title || item.title;
                  const description = alt ? alt.matchReason : item.description;
                  const price = alt ? alt.price : item.price;
                  return (
                    <div key={item.id}>
                      {item.time && <p className={styles.time}>{item.time}</p>}
                      <article className={styles.card}>
                        <Photo
                          src={(alt ? scenic(alt.imageUrl) : item.imageUrl) || backdrop(day)}
                          backup={heroPhoto}
                        />
                        <div className={styles.caption}>
                          <h4>{title}</h4>
                          {location && (
                            <span className={styles.location}>
                              <MapPin />
                              {location}
                            </span>
                          )}
                          {useful(description) && (
                            <details>
                              <summary>Details</summary>
                              <p>{description}</p>
                            </details>
                          )}
                          <div className={styles.actions}>
                            {price && <b>{price}</b>}
                            {book(key)}
                            {alt ? (
                              <button className={styles.outline} onClick={() => replace(item)}>
                                Undo swap
                              </button>
                            ) : (
                              !!alternatives(item).length && (
                                <button
                                  className={styles.outline}
                                  onClick={() => openSwap({ activity: item })}
                                >
                                  Swap
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })}
                {!selected.length && (
                  <div className={styles.empty}>{hotelListForDay(day.timelineItems, flight?.title)}</div>
                )}
              </div>
              {available.length > 0 && (
                <>
                  <h4 className={styles.other}>Other ways to spend your day</h4>
                  <div className={styles.rail} tabIndex={0} aria-label="Daily alternatives">
                    {available.map((s) => (
                      <article key={s.id} className={styles.small}>
                        <Photo small src={scenic(s.imageUrl) || backdrop(day)} backup={heroPhoto} />
                        <div className={styles.caption}>
                          <h4>{s.title}</h4>
                          {useful(s.matchReason) && (
                            <details>
                              <summary>Details</summary>
                              <p>{s.matchReason}</p>
                            </details>
                          )}
                          {s.price && <b>{s.price}</b>}
                          <div className={styles.actions}>
                            {book(suggestionKey(s))}
                            {selected.some((i) => eligible(i, s)) && (
                              <button className={styles.outline} onClick={() => openSwap({ suggestion: s })}>
                                Swap
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </div>
            {total && (
              <p className={styles.total} role="status">
                {total}
              </p>
            )}
          </section>
        )}
      </div>
      <footer className={styles.footer}>
        {warning && <p role="status">{warning}</p>}
        <Link href={"/ready-plans/" + encodeURIComponent(slug) + "/customize"} prefetch={false}>
          Customize for free
        </Link>
      </footer>
      <dialog className={styles.dialog} ref={modal} aria-label="Swap activity">
        <button aria-label="Close" className={styles.close} onClick={() => modal.current?.close()}>
          <X />
        </button>
        <h3>Swap activity</h3>
        {swap.activity && (
          <p>Replace {replacement(day, swap.activity, choices)?.title || swap.activity.title}</p>
        )}
        {swap.suggestion && (
          <p>
            With {swap.suggestion.title} {swap.suggestion.price}
          </p>
        )}
        {swap.activity && swap.suggestion ? (
          <>
            <p>Only this itinerary changes. Existing reservations are unaffected.</p>
            <button className={styles.primary} onClick={() => replace(swap.activity!, swap.suggestion)}>
              Confirm swap
            </button>
          </>
        ) : swap.activity ? (
          alternatives(swap.activity).map((s) => (
            <button key={s.id} className={styles.option} onClick={() => setSwap({ ...swap, suggestion: s })}>
              {s.title} {s.price}
            </button>
          ))
        ) : swap.suggestion ? (
          selected
            .filter((i) => eligible(i, swap.suggestion!))
            .map((i) => (
              <button key={i.id} className={styles.option} onClick={() => setSwap({ ...swap, activity: i })}>
                Replace {replacement(day, i, choices)?.title || i.title}
              </button>
            ))
        ) : null}
      </dialog>
    </main>
  );
}
function hotelListForDay(items: Activity[], flight?: string) {
  if (items.some(hotelArrival))
    return items
      .filter(hotelArrival)
      .map((i) => i.title)
      .join(" · ");
  return flight && items.some((i) => i.type === "flight") ? "Flights" : null;
}
