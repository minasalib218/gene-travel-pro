import type { User } from "@supabase/supabase-js";
import { prisma } from "@/lib/db/client";
import { verifiedCustomer } from "./customerFirebase";

type Identity = NonNullable<Awaited<ReturnType<typeof verifiedCustomer>>>;

// Only invoked after a fresh password login and verified email. Never rebind an existing UID.
export async function linkCustomer({ uid, email, name }: Identity) {
  await prisma.$transaction(async tx => {
    const linked = await tx.$queryRaw<{uid:string,email:string}[]>`
      SELECT uid,email FROM gene_private.customers WHERE uid=${uid} OR email=${email}`;
    if (linked.length) {
      if (linked.length === 1 && linked[0].uid === uid && linked[0].email === email) return;
      throw new Error("LINK_CONFLICT");
    }
    const matches = await tx.$queryRaw<{id:string,allowed:boolean}[]>`
      SELECT u.id::text, (u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
        AND (u.banned_until IS NULL OR u.banned_until < now()) AND p.role='USER'
        AND lower(u.email)=${email} AND (p.email IS NULL OR lower(p.email)=${email})) AS allowed
      FROM auth.users u LEFT JOIN public.profiles p ON u.id=p.id
      WHERE lower(u.email)=${email} OR lower(p.email)=${email} LIMIT 2`;
    if (matches.length && (matches.length !== 1 || !matches[0].allowed)) throw new Error("LINK_CONFLICT");
    const id = matches[0]?.id || crypto.randomUUID();
    if (!matches.length) {
      // Existing trip tables require an auth.users UUID. This is a non-login FK anchor
      // with no email, password, provider or Supabase identity. The profile trigger assigns USER.
      await tx.$executeRaw`INSERT INTO auth.users (id,is_sso_user,is_anonymous,created_at,updated_at)
        VALUES (${id}::uuid,false,false,now(),now())`;
      const count = await tx.$executeRaw`UPDATE public.profiles SET email=${email}, "fullName"=${name || email.split("@")[0]}
        WHERE id=${id}::uuid AND role='USER'`;
      if (count !== 1) throw new Error("PROFILE_UNAVAILABLE");
    }
    await tx.$executeRaw`INSERT INTO gene_private.customers (uid,email,user_id) VALUES (${uid},${email},${id}::uuid)`;
  });
}

export async function customerUser({uid,email}: Identity): Promise<User | null> {
  const [row] = await prisma.$queryRaw<{id:string,name:string,avatar:string,created:string,verified:string}[]>`
    SELECT c.user_id::text AS id, p."fullName" AS name, p."avatarUrl" AS avatar, c.linked_at::text AS verified, u.created_at::text AS created
    FROM gene_private.customers c JOIN auth.users u ON u.id=c.user_id JOIN public.profiles p ON p.id=u.id
    WHERE c.uid=${uid} AND c.email=${email} AND p.role='USER' AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until < now())
      AND (p.email IS NULL OR lower(p.email)=c.email)
      AND (u.email IS NULL OR (lower(u.email)=c.email AND u.email_confirmed_at IS NOT NULL))`;
  if (!row) return null;
  return {id:row.id,email,email_confirmed_at:row.verified,created_at:row.created,aud:"authenticated",role:"authenticated",
    app_metadata:{provider:"firebase"},user_metadata:{full_name:row.name,avatar_url:row.avatar}};
}
