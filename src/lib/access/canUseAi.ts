import { getSupabaseAdminProfile, isAdminRole } from "@/lib/admin/getAdminProfile";

export async function isAdmin(userId: string) {
  const profile = await getSupabaseAdminProfile(userId).catch(() => null);
  return isAdminRole(profile?.role);
}
