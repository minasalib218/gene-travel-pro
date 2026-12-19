import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db/client";

// Project-only aggregates. Never transfer per-object metadata to the admin client.
const totals = unstable_cache(async () => {
  return await prisma.$queryRaw<{bucket:string;objects:number;bytes:number}[]>`
    SELECT bucket_id AS bucket, count(*)::int AS objects,
      coalesce(sum((metadata->>'size')::bigint),0)::float8 AS bytes
    FROM storage.objects GROUP BY bucket_id ORDER BY bucket_id
  `;
}, ["admin-project-storage-v2"], { revalidate: 900 });

export async function getSupabaseStorageUsage() {
  const configured = Number(process.env.SUPABASE_STORAGE_LIMIT_MB);
  const custom = Number.isFinite(configured) && configured > 0;
  const limitMb = custom ? configured : 1000;
  const limitBytes = limitMb * 1000000;
  const buckets = await totals();
  const usedBytes = buckets.reduce((n, row) => n + row.bytes, 0);
  const percentUsed = 100 * usedBytes / limitBytes;
  return { buckets, usedBytes, limitBytes, limitMb, limitSource: custom ? "env" : "default",
    percentUsed, canAddReadyPlans: percentUsed < 80 };
}
