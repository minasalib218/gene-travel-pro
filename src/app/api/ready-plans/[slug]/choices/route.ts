import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/db/client";
import { buildDefaultReadyPlanContent } from "@/lib/ready-plan-content";
import { getReadyPlanBookableItems } from "@/lib/ready-plan-booking";
import { emptyChoices, eligible, hotelArrival, type Choices } from "@/lib/ready-experience";

type Context = { params: { slug: string } };
const reply = (data: object, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const key = z
  .string()
  .min(1)
  .max(256)
  .refine((v) => !Object.hasOwn(Object.prototype, v));
const schema = z
  .object({ stays: z.record(key, key), swaps: z.record(key, key), booked: z.array(key) })
  .strict();
async function viewer() {
  const { data } = await createRouteClient().auth.getUser();
  return data.user?.id;
}
export async function GET(_: Request, { params }: Context) {
  const id = await viewer();
  if (!id) return reply({ scope: "guest" });
  const p = await prisma.readyPlan.findFirst({
    where: { slug: params.slug, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!p) return reply({}, 404);
  const [saved] = await prisma.$queryRaw<
    { choices: Choices }[]
  >`SELECT choices FROM gene_private.ready_plan_choices WHERE user_id=${id}::uuid AND ready_plan_id=${p.id}`;
  const favorite = await prisma.favoritePlan.findFirst({
    where: { userId: id, readyPlanId: p.id },
    select: { id: true },
  });
  return reply({ scope: id, choices: saved?.choices ?? emptyChoices, favorite: !!favorite });
}
export async function PUT(req: Request, { params }: Context) {
  const origin = req.headers.get("origin");
  if (!origin || !/^https?:\/\/[^\/]+$/i.test(origin) || origin.split("//")[1] !== req.headers.get("host"))
    return reply({}, 403);
  const id = await viewer();
  if (!id || id !== req.headers.get("x-viewer")) return reply({}, 401);
  const input = schema.safeParse(await req.json().catch(() => null));
  if (!input.success) return reply({}, 400);
  const plan = await prisma.readyPlan.findFirst({
    where: { slug: params.slug, status: "PUBLISHED" },
    include: { dayRecords: { include: { itemRecords: true } } },
  });
  if (!plan) return reply({}, 404);
  const content = buildDefaultReadyPlanContent({ ...plan, daysJson: plan.daysJson as any });
  const valid = getReadyPlanBookableItems(content, plan.dayRecords).ids;
  const { swaps, stays, booked } = input.data;
  const badSwap = Object.entries(swaps).some(
    ([slot, target]) =>
      !content.days.some((d) =>
        d.timelineItems.some(
          (i) => i.id === slot && d.suggestions.some((s) => s.id === target && eligible(i, s)),
        ),
      ),
  );
  const badStay = Object.entries(stays).some(
    ([day, item]) =>
      !content.days.some(
        (d) => d.id === day && d.timelineItems.some((i) => i.id === item && hotelArrival(i)),
      ),
  );
  if (
    badSwap ||
    badStay ||
    booked.some((b) => !valid.includes(b)) ||
    new Set(Object.values(swaps)).size !== Object.keys(swaps).length
  )
    return reply({}, 409);
  await prisma.$executeRaw`INSERT INTO gene_private.ready_plan_choices(user_id,ready_plan_id,choices) VALUES(${id}::uuid,${plan.id},${JSON.stringify(input.data)}::jsonb)
 ON CONFLICT (user_id,ready_plan_id) DO UPDATE SET choices=excluded.choices`;
  return reply({ ok: true });
}
