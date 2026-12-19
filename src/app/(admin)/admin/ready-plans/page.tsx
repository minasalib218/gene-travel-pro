import { prisma } from "@/lib/prisma";
import { publishedMedia } from "@/lib/published-media";
import ReadyPlansList from "./ReadyPlansList";
import type { ReadyPlanRecord } from "./ReadyPlansEditor";
import { listLegacyReadyPlans } from "@/lib/ready-plan-legacy";

export const dynamic = "force-dynamic";

export default async function AdminReadyPlansPage() {
  let plans: (ReadyPlanRecord & {snapshot?: boolean})[] = [];
  let dbError: string | null = null;

  try {
    // The listing only needs a snapshot flag, never the editor HTML or itinerary JSON.
    const rows = await prisma.$queryRaw<(Omit<ReadyPlanRecord,"links"|"daysJson"> & { snapshot: boolean })[]>`
      SELECT id, slug, title, destination, "daysCount", "heroImage", "coverImage",
        "priceFrom", currency, status, "showOnHome", "updatedAt",
        length(trim(coalesce("contentJson"->>'publicHtml',''))) > 0 AS snapshot
      FROM public.ready_plans ORDER BY "updatedAt" DESC
    `;
    const { planImage } = await publishedMedia();
    plans = rows.map(({snapshot, ...row}) => ({
      ...row, links: [], daysJson: [],
      snapshot,
      heroImage: row.heroImage || row.coverImage ? planImage(row.coverImage, row.heroImage) : null,
      coverImage: null,
    }));
  } catch (error: any) {
    const isSchemaMismatch =
      typeof error?.message === "string" &&
      (error.message.includes("does not exist in the current database") ||
        error.message.includes("The column `ready_plans."));

    if (isSchemaMismatch) {
      try {
        plans = (await listLegacyReadyPlans()) as ReadyPlanRecord[];
      } catch (legacyError: any) {
        console.error("AdminReadyPlansPage legacy database error:", legacyError);
        dbError = legacyError?.message || "Unknown database error";
      }
    } else {
      console.error("AdminReadyPlansPage database error:", error);
      dbError = error?.message || "Unknown database error";
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold">Ready Plans</h2>
        <p className="mt-2 text-sm text-white/60">
          Build the public ready-plan pages from here, including day-by-day timeline items, images, and affiliate links.
        </p>
      </div>

      {dbError ? (
        <div className="rounded-[28px] border border-red-500/30 bg-red-500/10 p-5 text-red-200">
          <p className="text-base font-semibold">Database connection error</p>
          <p className="mt-2 text-sm text-red-200/80">
            The editor UI is ready, but Prisma could not read from the database.
          </p>
          <p>Try again shortly or check the server logs.</p>
        </div>
      ) : null}

      <ReadyPlansList initialPlans={plans} />
    </div>
  );
}
