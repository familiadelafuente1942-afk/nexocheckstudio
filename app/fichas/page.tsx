import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import FichasQR from "@/components/FichasQR";
import { getContexto } from "@/lib/contexto";

export default async function FichasPage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("organization_id", orgId).order("created_at", { ascending: false });
  return (
    <AppShell>
      <PageHeader org={orgName} title="Fichas QR" />
      <div className="p-6">
        <FichasQR orgId={orgId} projects={projects ?? []} />
      </div>
    </AppShell>
  );
}
