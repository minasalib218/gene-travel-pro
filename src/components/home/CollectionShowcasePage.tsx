import Link from "next/link";
import { createRouteClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/db/client";
import ListingGrid from "./ListingGrid";
import ui from "./listings.module.css";

export type ListingKind = "destinations" | "offers" | "events" | "ready-plans";
export type ListingCard = {
  id: string;
  title: string;
  location: string;
  image: string;
  href: string;
  styles?: string[];
  duration?: string;
  category?: string;
  date?: string;
  price?: string;
  discount?: string;
};

// Only pass saved IDs for the current viewer and visible collection to the client.
// Avoid fetching favorite-state separately on every card.
async function savedIds(kind: ListingKind, cards: ListingCard[]) {
  if (!cards.length) return [];
  try {
    const {
      data: { user },
    } = await createRouteClient().auth.getUser();
    if (!user) return [];
    if (kind === "ready-plans") {
      const rows = await prisma.favoritePlan.findMany({
        where: { userId: user.id, readyPlanId: { in: cards.map((c) => c.id) } },
        select: { readyPlanId: true },
      });
      return rows.map((row) => row.readyPlanId);
    }
    if (kind === "destinations") {
      const rows = await prisma.favoriteDestination.findMany({
        where: { userId: user.id, destinationId: { in: cards.map((c) => c.id) } },
        select: { destinationId: true },
      });
      return rows.map((row) => row.destinationId);
    }
    const saved = await prisma.wishlistItem.findMany({
      where: { userId: user.id, status: { not: "REMOVED" }, href: { in: cards.map((c) => c.href) } },
      select: { href: true },
    });
    const hrefs = new Set(saved.map((row) => row.href));
    return cards.filter((c) => hrefs.has(c.href)).map((c) => c.id);
  } catch {
    // Browsing stays available during a profile service outage.
    return [];
  }
}

export default async function CollectionShowcasePage({
  kind,
  title,
  description,
  cards,
}: {
  kind: ListingKind;
  title: string;
  description: string;
  cards: ListingCard[];
}) {
  return (
    <main className={ui.page}>
      <div className={ui.container}>
        <header className={ui.intro}>
          <h1>{title}</h1>
          <p>{description}</p>
        </header>
        <ListingGrid kind={kind} cards={cards} initialSaved={await savedIds(kind, cards)} />
        <footer className={ui.footer}>
          <Link href="/start-planning">Start planning ↗</Link>
          <Link href="/">About Us</Link>
          <Link href="/terms">Terms &amp; Conditions</Link>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/signin">Help Center</Link>
        </footer>
      </div>
    </main>
  );
}
