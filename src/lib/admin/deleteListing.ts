import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { firebaseAdminId } from "./firebaseAdmin";

type Collection = "destinations" | "events" | "offers" | "ready-plans";

export async function deleteListing(
  req: Request, collection: Collection, id: string, invalidate: (slug: string) => void,
) {
  const fail = (code: string, status: number) =>
    NextResponse.json({ ok: false, code }, { status, headers: { "Cache-Control": "no-store" } });
  if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("x-gene-delete") !== "permanent") {
    return fail("RELOAD_TO_CONFIRM_DELETE", 403);
  }
  // Destructive actions require the signed admin session and a current DB role.
  // Never fall back to a different customer identity.
  const adminId = await firebaseAdminId().catch(() => undefined);
  if (adminId === undefined) return fail("ADMIN_CHECK_UNAVAILABLE", 503);
  if (!adminId) return fail("SESSION_EXPIRED", 401);
  const kind = collection === "ready-plans" ? "ready_plan" : collection.slice(0, -1);
  const slug = await prisma.$transaction(async (tx) => {
    const key = { where: { id }, select: { slug: true } };
    // Delete by immutable ID. The database cascades plan days, items and links.
    const row = collection === "ready-plans" ? await tx.readyPlan.delete(key)
      : collection === "destinations" ? await tx.destination.delete(key)
      : collection === "events" ? await tx.event.delete(key)
      : await tx.offer.delete(key);
    if (collection === "ready-plans") {
      await tx.favoritePlan.deleteMany({ where: { readyPlanId: id } });
    } else if (collection === "destinations") {
      await tx.favoriteDestination.deleteMany({ where: { destinationId: id } });
    }
    // Legacy installations can omit these two optional tables.
    const [tables] = await tx.$queryRaw<{ saved: boolean; recent: boolean }[]>`
      SELECT to_regclass('public.saved_items') IS NOT NULL AS saved,
             to_regclass('public.recently_viewed') IS NOT NULL AS recent`;
    if (tables.saved && collection === "ready-plans") {
      await tx.savedItem.deleteMany({ where: { kind: "READY_PLAN", refId: id } });
    }
    if (tables.recent) {
      await tx.recentlyViewed.deleteMany({
        where: { entityId: id, entityType: { in: [kind, kind.toUpperCase(), collection, collection.slice(0, -1)] } },
      });
    }
    const hrefs = ["/" + collection + "/" + encodeURIComponent(row.slug), "/" + collection + "/" + row.slug];
    await tx.wishlistItem.deleteMany({
      where: {
        OR: [
          { href: { in: hrefs } },
          { AND: [
            { metadata: { path: ["homeItemType"], equals: kind } },
            { metadata: { path: ["sourceId"], equals: id } },
          ] },
        ],
      },
    });
    await tx.adminAuditLog.create({ data: {
      adminId, action: "DELETE_LISTING", targetType: kind, targetId: id,
    } });
    return row.slug;
  }).catch((error: unknown) => {
    const code = (error as { code?: string })?.code;
    console.error("DELETE_LISTING_FAILED", collection, code);
    return code === "P2025" ? null : undefined;
  });
  if (slug === null) return fail("NOT_FOUND", 404);
  if (slug === undefined) return fail("DELETE_FAILED", 500);
  invalidate(slug);
  revalidatePath("/sitemap.xml");
  revalidatePath("/profile", "layout");
  revalidatePath("/admin/" + collection + "/" + id + "/edit");
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
