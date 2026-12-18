import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import BimModelos from "@/components/BimModelos";
import { getContexto } from "@/lib/contexto";

export default async function BimPage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", orgId)
    .order("updated_at", { ascending: false });
  return (
    <AppShell>
      <PageHeader org={orgName} title="Modelo BIM" />
      <BimModelos orgId={orgId} projects={projects ?? []} />
    </AppShell>
  );
}
