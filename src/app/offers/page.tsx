import { publishedMedia } from "@/lib/published-media";
import Navbar from "@/components/Navbar";
import CollectionShowcasePage, { type ListingCard } from "@/components/home/CollectionShowcasePage";
import { prisma } from "@/lib/db/client";
import { parseOfferLiveRecord } from "@/lib/content/offers-live";
import { withExistingTable } from "@/lib/prisma-safe";
import { buildSeoMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildSeoMetadata({
  title: "Travel Offers",
  description: "Discover published Gene travel offers with hidden affiliate booking links behind clean Book Now actions.",
  path: "/offers",
  image: "/images/customize-band.jpg",
});

export default async function OffersPage() {
  const { publicListing } = await publishedMedia();
  let cards: ListingCard[] = [];

  try {
    const deals = await withExistingTable(
      "offers",
      () =>
        prisma.offer.findMany({
          where: { status: "published" },
          orderBy: [{ showOnHome: "desc" }, { updatedAt: "desc" }],
        }),
      [],
    );

    cards = deals
      .map((row) => publicListing(parseOfferLiveRecord(row as any)))
      .map((offer) => ({
        id: offer.id,
        title: offer.title,
        location: [offer.location, offer.country].filter(Boolean).join(", "),
        duration: offer.duration === "Curated travel window" ? "" : offer.duration,
        price: offer.startingPrice === "Custom pricing" ? "" : offer.startingPrice,
        discount: offer.discountBadge === "Limited offer" ? "" : offer.discountBadge,
        image: offer.imageUrl || "/images/customize-band.jpg",
        href: `/offers/${encodeURIComponent(offer.slug)}`,
      }));
  } catch (error) {
    console.error("OffersPage database error:", error);
  }

  return (
    <>
      <Navbar compact />
      <CollectionShowcasePage
        kind="offers"
        title="Exclusive offers"
        description="Browse travel deals by destination and budget."
        cards={cards}
      />
    </>
  );
}
