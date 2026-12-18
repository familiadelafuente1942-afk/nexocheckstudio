import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getContexto() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations(name)")
    .eq("profile_id", user.id)
    .limit(1)
    .single();
  if (!membership) redirect("/onboarding");

  const orgName =
    (membership.organizations as unknown as { name: string } | null)?.name ?? "Tu organización";

  return { supabase, user, orgId: membership.organization_id as string, orgName, role: membership.role as string };
}
