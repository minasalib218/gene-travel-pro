import { publishedMedia } from "@/lib/published-media";
import Navbar from "@/components/Navbar";
import CollectionShowcasePage, { type ListingCard } from "@/components/home/CollectionShowcasePage";
import { prisma } from "@/lib/db/client";
import { parseEventLiveRecord } from "@/lib/content/events-live";
import { withExistingTable } from "@/lib/prisma-safe";
import { buildSeoMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildSeoMetadata({
  title: "Travel Events",
  description: "Discover published Gene events worth traveling for, from festivals and concerts to cultural and seasonal moments.",
  path: "/events",
  image: "/images/barcelona.jpg",
});

export default async function EventsPage() {
  const { publicListing } = await publishedMedia();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  let cards: ListingCard[] = [];

  try {
    const deals = await withExistingTable(
      "events",
      () =>
        prisma.event.findMany({
          where: {
            status: "published",
            OR: [{ endDate: null }, { endDate: { gte: today } }],
          },
          orderBy: [{ showOnHome: "desc" }, { updatedAt: "desc" }],
        }),
      [],
    );

    cards = deals
      .map((row) => publicListing(parseEventLiveRecord(row as any)))
      .map((event) => ({
        id: event.id,
        title: event.title,
        category: event.category === "Event" ? "" : event.category,
        location: [event.location, event.country].filter(Boolean).join(", "),
        date: /^seasonal (date )?details$/i.test(event.dateRange) ? "" : event.dateRange,
        image: event.imageUrl || "/images/barcelona.jpg",
        href: `/events/${encodeURIComponent(event.slug)}`,
      }));
  } catch (error) {
    console.error("EventsPage database error:", error);
  }

  return (
    <>
      <Navbar compact />
      <CollectionShowcasePage
        kind="events"
        title="Events worth traveling for"
        description="Explore festivals, shows and experiences around the world."
        cards={cards}
      />
    </>
  );
}
