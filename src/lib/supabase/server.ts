import { adminCookie } from "@/lib/admin/adminSession";
import { firebaseAdminId } from "@/lib/admin/firebaseAdmin";
import { prisma } from "@/lib/db/client";
import { customerCookie, verifiedCustomer } from "@/lib/auth/customerFirebase";
import { customerUser } from "@/lib/auth/customerIdentity";
import { cache } from "react";
const resolveCustomer = cache(async (token: string) => {
  const identity = await verifiedCustomer(token);
  return identity ? customerUser(identity) : null;
});
// src/lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/env";

export function createRouteClient() {
  const cookieStore = cookies();

  const url = getSupabaseUrl();
  const anon = getSupabaseAnonKey();
  if (!url || !anon) {
    throw new Error("Missing Supabase client environment variables");
  }

  const client = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Server Components can read auth cookies but cannot always mutate them.
            // Route handlers still set cookies normally through this same helper.
          }
        });
      },
    },
  });
  const token = cookieStore.get(customerCookie)?.value;
  if (token) {
    // Preserve the shared server API used by profile, payments and planning.
    // Invalid Firebase sessions must never fall through to a different identity.
    client.auth.getUser = async () => {
      const user = await resolveCustomer(token).catch(() => null);
      if (!user) return {data:{user:null},error:null};
      return {data:{user},error:null};
    };
  }
  else if (cookieStore.has(adminCookie)) {
    client.auth.getUser = async () => {
      const id = await firebaseAdminId().catch(() => null);
      if (!id) return {data:{user:null},error:null};
      const [admin] = await prisma.$queryRaw<{email:string,created:string,confirmed:string,name:string,avatar:string}[]>`
        SELECT u.email,u.created_at::text AS created,u.email_confirmed_at::text AS confirmed,
               p."fullName" AS name,p."avatarUrl" AS avatar
        FROM auth.users u JOIN public.profiles p ON p.id=u.id WHERE u.id=${id}::uuid AND p.role='ADMIN'`;
      if (!admin) return {data:{user:null},error:null};
      return {data:{user:{id,email:admin.email,email_confirmed_at:admin.confirmed,created_at:admin.created,
        aud:"authenticated",role:"authenticated",app_metadata:{provider:"firebase"},
        user_metadata:{full_name:admin.name,avatar_url:admin.avatar}}},error:null};
    };
  }
  return client;
}
