import { prisma } from "@/lib/db/client";

export async function getSupabaseAdminProfile(userId: string) {
  const [profile] = await prisma.$queryRaw<{id:string,role:string}[]>`
    SELECT p.id::text, p.role FROM public.profiles p JOIN auth.users u ON p.id=u.id
    WHERE p.id=${userId}::uuid AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until < now())`;
  return profile ?? null;
}

export function isAdminRole(role: unknown) {
  return String(role ?? "").trim().toUpperCase() === "ADMIN";
}
