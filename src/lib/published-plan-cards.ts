import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/client";

// Keep itinerary JSON, booking links and user data out of the shared card cache.
export const getPublishedPlanCards = unstable_cache(
  async (scope: "home" | "library") => {
    const home = scope === "home";
    return await prisma.readyPlan.findMany({
      where: { status: "PUBLISHED", ...(home ? { showOnHome: true } : {}) },
      orderBy: { updatedAt: "desc" },
      ...(home ? { take: 6 } : {}),
      select: {
        id: true, slug: true, title: true, subtitle: true, destination: true,
        style: true, daysCount: true, heroImage: true, coverImage: true, priceFrom: true, currency: true,
      },
    });
  },
  ["published-plan-cards-v2"],
  { revalidate: 900, tags: ["published-ready-plans"] },
);
