import { publishedMedia } from "@/lib/published-media";
import Link from "next/link";
import { MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import CollectionShowcasePage from "@/components/home/CollectionShowcasePage";
import { prisma } from "@/lib/db/client";
import { destinationSections, getDestinationSectionLabel, parseDestinationRecord, type DestinationSectionValue, type DestinationTripStyleValue } from "@/lib/content/destinations";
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
  let cards: Array<{
    title: string;
    country: string;
    slogan: string;
    description: string;
    image: string;
    href: string;
    section: DestinationSectionValue;
    tripStyles: DestinationTripStyleValue[];
    featured?: boolean;
  }> = [];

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

    cards = plans.map((plan, index) => {
      const record = publicListing(parseDestinationRecord(plan as any));
      return {
        title: record.title,
        country: getDestinationSectionLabel(record.section),
        slogan: record.slug,
        description: record.description,
        image: record.imageUrl || "/bg/home-hero-bottom-optimized.jpg",
        href: `/destinations/${encodeURIComponent(record.slug)}`,
        section: record.section,
        tripStyles: record.tripStyles,
        featured: index === 0,
      };
    });
  } catch (error) {
    console.error("DestinationsPage database error:", error);
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#0d131b]">
      <Navbar />
      <CollectionShowcasePage
        kind="destinations"
        icon={MapPin}
        label="Destinations"
        title="Explore the world"
        description="Handpicked places for your next unforgettable journey."
        ctaLabel="View All Destinations"
        ctaHref="#all-destinations"
        cards={cards}
        sections={destinationSections
          .map((section) => ({
            id: section.value,
            eyebrow: "Region",
            title: section.label,
            cards: cards.filter((card) => card.section === section.value),
          }))}
        emptyMessage="No destination programs are published yet."
      />
      {cards.length > 0 && (
        <nav aria-labelledby="destination-index" id="all-destinations" className="mx-auto max-w-7xl px-6 py-14 text-white lg:px-10">
          <h2 id="destination-index" className="text-3xl font-semibold tracking-tight">All destinations and tours</h2>
          <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {[...cards].sort((a,b) => a.title.localeCompare(b.title, "en")).map(card => (
              <li key={card.href} className="border-t border-white/15">
                <Link prefetch={false} href={card.href} className="flex h-full items-center justify-between gap-4 py-4 text-base leading-snug hover:text-orange-300 focus-visible:text-orange-300">
                  {card.title}<span aria-hidden="true" className="text-orange-400">↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </main>
  );
}
