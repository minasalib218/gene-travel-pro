import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { destinationAuthError } from "@/lib/admin/destinationAuthError";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { buildDestinationData, parseDestinationRecord } from "@/lib/content/destinations";
import { revalidatePath } from "next/cache";

function revalidateDestinationPaths(slug?: string) {
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/destinations");
  revalidatePath("/destinations");
  if (slug) revalidatePath(`/destinations/${slug}`);
}

export async function GET() {
  const admin = await requireAdmin();
  if (admin.ok === false) return destinationAuthError(admin.code);

  const rows = await prisma.destination.findMany({ orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ ok: true, destinations: rows.map((row) => parseDestinationRecord(row as any)) });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (admin.ok === false) return destinationAuthError(admin.code);

  try {
    const payload = buildDestinationData(await req.json().catch(() => ({})));
    if (String(payload.status).toLowerCase() === "removed") {
      return NextResponse.json({ ok: false, code: "USE_DELETE_BUTTON" }, { status: 400 });
    }
    const created = await prisma.destination.create({ data: payload });
    revalidateDestinationPaths(created.slug);
    return NextResponse.json({ ok: true, id: created.id, destination: parseDestinationRecord(created as any) });
  } catch (error: any) {
    return NextResponse.json({ ok: false, code: "INVALID_INPUT", message: error?.message || "INVALID_INPUT" }, { status: 400 });
  }
}
