import { publishedMedia } from "@/lib/published-media";
import Navbar from "@/components/Navbar";
import CollectionShowcasePage, { type ListingCard } from "@/components/home/CollectionShowcasePage";
import { prisma } from "@/lib/db/client";
import { getDestinationSectionLabel, getDestinationTripStyleLabel, parseDestinationRecord } from "@/lib/content/destinations";
import { withExistingTable } from "@/lib/prisma-safe";
import { buildSeoMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildSeoMetadata({
  title: "Travel Destinations",
  description: "Browse trips by region and travel style, from trekking in Nepal to Greek island tours. Compare destinations and find your next trip.",
  path: "/destinations",
  image: "/bg/home-hero-bottom-optimized.jpg",
});

export default async function DestinationsPage() {
  const { publicListing } = await publishedMedia();
  let cards: ListingCard[] = [];

  try {
    const plans = await withExistingTable(
      "destinations",
      () =>
        prisma.destination.findMany({
          where: { status: "published" },
          orderBy: { updatedAt: "desc" },
        }),
      [],
    );

    cards = plans.map((plan) => {
      const record = publicListing(parseDestinationRecord(plan as any));
      return {
        id: record.id,
        title: record.title,
        location: getDestinationSectionLabel(record.section),
        image: record.imageUrl || "/bg/home-hero-bottom-optimized.jpg",
        href: `/destinations/${encodeURIComponent(record.slug)}`,
        styles: record.tripStyles.map(getDestinationTripStyleLabel),
      };
    });
  } catch (error) {
    console.error("DestinationsPage database error:", error);
  }

  return (
    <>
      <Navbar compact />
      <CollectionShowcasePage
        kind="destinations"
        title="Explore the world"
        description="Find a destination or tour that fits your travel style."
        cards={cards}
      />
    </>
  );
}
