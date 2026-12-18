import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import ReportButton from "@/components/ReportButton";
import { getContexto } from "@/lib/contexto";

export default async function InformesPage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, client_name, location")
    .eq("organization_id", orgId)
    .order("updated_at", { ascending: false });

  return (
    <AppShell>
      <PageHeader org={orgName} title="Informes" />
      <div className="p-6 space-y-2">
        {(projects ?? []).length === 0 && <p className="text-graphite-300 text-sm">Todavía no hay obras.</p>}
        {(projects ?? []).map((p) => (
          <div key={p.id} className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-graphite-100 text-sm truncate">{p.name}</p>
              <p className="text-graphite-400 text-xs mt-0.5">{p.client_name || "Sin cliente"}{p.location ? ` · ${p.location}` : ""}</p>
            </div>
            <ReportButton
              projectId={p.id}
              project={{ name: p.name, clientName: p.client_name, location: p.location, orgName }}
            />
          </div>
        ))}
      </div>
    </AppShell>
  );
}
