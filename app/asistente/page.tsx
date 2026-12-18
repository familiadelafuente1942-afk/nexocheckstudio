import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import AsistenteChat from "@/components/AsistenteChat";
import { getContexto } from "@/lib/contexto";

export default async function AsistentePage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", orgId)
    .order("updated_at", { ascending: false });
  return (
    <AppShell>
      <PageHeader org={orgName} title="Asistente IA" />
      <AsistenteChat projects={projects ?? []} />
    </AppShell>
  );
}
