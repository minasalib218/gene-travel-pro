import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import { adminCookie, readAdminSession } from "./adminSession";

// The client never selects a role or supplies a legacy user ID.
export async function activeAdmin(email: string | null, id: string | null) {
  const rows = await prisma.$queryRaw<{id:string}[]>`
    SELECT u.id::text AS id FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE upper(p.role::text) = 'ADMIN' AND u.email_confirmed_at IS NOT NULL
      AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until < now())
      AND (lower(u.email) = ${email}::text OR u.id = ${id}::uuid)
    LIMIT 2`;
  return rows.length === 1 ? rows[0].id : null;
}

export async function firebaseAdminId() {
  const id = await readAdminSession(cookies().get(adminCookie)?.value);
  return id ? activeAdmin(null, id) : null;
}
