import { headline, tripMeta, displayPrice } from "@/lib/card-copy";
import { publishedMedia } from "@/lib/published-media";
import { getPublishedPlanCards } from "@/lib/published-plan-cards";
import Navbar from "@/components/Navbar";
import CollectionShowcasePage, { type ListingCard } from "@/components/home/CollectionShowcasePage";
import { withDatabaseFallback } from "@/lib/prisma-safe";
import { buildSeoMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildSeoMetadata({
  title: "Cinematic Ready Plans",
  description: "Browse Gene ready-made travel plans with polished itineraries, destination inspiration, and booking paths ready for customization.",
  path: "/ready-plans",
  image: "/bg/home-hero-bottom-optimized.jpg",
});

export default async function ReadyPlansPage() {
  const { planImage } = await publishedMedia();
  let plans: Awaited<ReturnType<typeof getPublishedPlanCards>> = [];
  try {
    plans = await withDatabaseFallback(() => getPublishedPlanCards("library"), []);
  } catch (error) {
    console.error("ReadyPlansPage database error:", error);
  }

  const cards: ListingCard[] = plans.map((plan) => ({
    id: plan.id,
    title: headline(plan.title),
    location: plan.destination,
    href: `/ready-plans/${encodeURIComponent(plan.slug || plan.id)}`,
    image: planImage(plan.heroImage, plan.coverImage),
    duration: tripMeta(plan.daysCount),
    styles: plan.style?.split(",").map((style) => style.trim()).filter(Boolean),
    price: plan.priceFrom != null && plan.priceFrom > 0
      ? displayPrice(String(plan.priceFrom), plan.currency)
      : undefined,
  }));

  return (
    <>
      <Navbar compact />
      <CollectionShowcasePage
        kind="ready-plans"
        title="Ready Plans"
        description="Explore day-by-day trips by destination, travel style and duration."
        cards={cards}
      />
    </>
  );
}
