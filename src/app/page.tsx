import { displayPrice, tripMeta } from "@/lib/card-copy";
import { publishedMedia } from "@/lib/published-media";
import { getPublishedPlanCards } from "@/lib/published-plan-cards";
import { prisma } from "@/lib/db/client";
import HomeHeroClient, { type HomeSlide } from "@/components/home/HomeHeroClient";
import { getDestinationSectionLabel, parseDestinationRecord, type DestinationTripStyleValue } from "@/lib/content/destinations";
import { parseOfferLiveRecord } from "@/lib/content/offers-live";
import { parseEventLiveRecord } from "@/lib/content/events-live";
import { withDatabaseFallback, withExistingTable } from "@/lib/prisma-safe";

const fallbackSlides: HomeSlide[] = [
  {
    title: "Dubai Luxury Weekend",
    subtitle: "Luxury skyline, desert sunset, marina nights",
    image: "/images/dubai.jpg",
    preview: "/bg/ai-skyline.jpg",
    href: "/ready-plans/dubai-luxury-weekend",
    eyebrow: "Dubai, UAE",
    note: "Low-friction luxury pacing with strong evening atmosphere.",
    price: "From 1200 USD",
  },
  {
    title: "Paris Romantic Escape",
    subtitle: "Seine evenings, museum mornings, cafe pauses",
    image: "/images/paris.jpg",
    preview: "/images/paris.jpg",
    href: "/ready-plans/paris-romantic-escape",
    eyebrow: "Paris, France",
    note: "Built for couples who want signature moments and softer movement.",
    price: "From 950 USD",
  },
  {
    title: "Istanbul Culture Journey",
    subtitle: "Bazaars, Bosphorus atmosphere, layered heritage",
    image: "/images/istanbul.jpg",
    preview: "/bg/home-hero-bottom-optimized.jpg",
    href: "/ready-plans/istanbul-culture-journey",
    eyebrow: "Istanbul, Turkey",
    note: "A textured cultural route with stronger local contrast.",
    price: "From 700 USD",
  },
  {
    title: "Morocco Desert Story",
    subtitle: "Warm tones, quiet camps, cinematic desert light",
    image: "/images/patagonia.jpg",
    preview: "/images/middle-bg.jpg",
    href: "/ready-plans/morocco-desert-story",
    eyebrow: "Merzouga, Morocco",
    note: "Designed for travelers who want a calmer visual narrative.",
    price: "From 880 USD",
  },
];

export const revalidate = 60;

export default async function HomePage() {
  const { publicListing, planImage } = await publishedMedia();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  let slides = fallbackSlides;
  let destinationCards: Array<{ id?: string; title: string; country: string; description: string; image: string; href: string; featured?: boolean; tripStyles?: DestinationTripStyleValue[] }> = [];
  let offerCards: Array<{ id?: string; title: string; subtitle: string; image: string; href: string; cta: string; duration: string; startingPrice: string; discountBadge: string }> = [];
  let eventCards: Array<{ id?: string; title: string; subtitle: string; image: string; href: string; cta: string; category: string; dateRange: string }> = [];

  try {
    const [plans, destinations, offers, events] = await Promise.all([
      withDatabaseFallback(
        () => getPublishedPlanCards("home"),
        [],
      ),
      withExistingTable(
        "destinations",
        () => prisma.destination.findMany({ where: { status: "published" }, orderBy: { updatedAt: "desc" }, take: 4 }),
        [],
      ),
      withExistingTable(
        "offers",
        () => prisma.offer.findMany({ where: { status: "published" }, orderBy: [{ showOnHome: "desc" }, { updatedAt: "desc" }], take: 3 }),
        [],
      ),
      withExistingTable(
        "events",
        () =>
          prisma.event.findMany({
            where: {
              status: "published",
              OR: [{ endDate: null }, { endDate: { gte: today } }],
            },
            orderBy: [{ showOnHome: "desc" }, { updatedAt: "desc" }],
            take: 4,
          }),
        [],
      ),
    ]);

    if (plans.length > 0) {
      slides = plans.map((plan) => ({
        id: plan.id,
        title: plan.title,
        subtitle: plan.subtitle || `${plan.destination} cinematic route`,
        image: planImage(plan.coverImage, plan.heroImage),
        preview: planImage(plan.heroImage, plan.coverImage),
        href: `/ready-plans/${encodeURIComponent(plan.slug)}`,
        eyebrow: plan.destination,
        meta: tripMeta(plan.daysCount, plan.style),
        note:
          plan.subtitle ||
          "A calmer ready-made route with stronger atmosphere and a smoother travel rhythm.",
        price: plan.priceFrom ? `From ${displayPrice(String(plan.priceFrom), plan.currency)}` : "",
      }));

      while (slides.length < 4) {
        slides = [...slides, fallbackSlides[slides.length]];
      }
    }

    destinationCards = destinations.map((row, index) => {
      const record = publicListing(parseDestinationRecord(row as any));
      return {
        id: row.id,
        title: record.title,
        country: getDestinationSectionLabel(record.section),
        description: record.description,
        image: record.imageUrl,
        href: `/destinations/${record.slug}`,
        featured: index === 0,
        tripStyles: record.tripStyles,
      };
    });

    offerCards = offers.map((row) => {
      const record = publicListing(parseOfferLiveRecord(row as any));
      return {
        id: row.id,
        title: record.title,
        subtitle: record.location || record.country,
        image: record.imageUrl,
        href: `/offers/${record.slug}`,
        cta: "View Offer",
        duration: record.duration,
        startingPrice: record.startingPrice,
        discountBadge: record.discountBadge,
      };
    });

    eventCards = events.map((row) => {
      const record = publicListing(parseEventLiveRecord(row as any));
      return {
        id: row.id,
        title: record.title,
        subtitle: record.location || record.dateRange,
        image: record.imageUrl,
        href: `/events/${record.slug}`,
        cta: "View Event",
        category: record.category,
        dateRange: record.dateRange,
      };
    });
  } catch {
    slides = fallbackSlides;
  }

  return <HomeHeroClient slides={slides} destinationCards={destinationCards} offerCards={offerCards} eventCards={eventCards} />;
}
