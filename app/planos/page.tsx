import Link from "next/link";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { getContexto } from "@/lib/contexto";
import { FileStack } from "lucide-react";

export default async function PlanosPage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: docs } = await supabase
    .from("documents")
    .select("id, name, discipline, revision, project_id, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  const { data: projects } = await supabase.from("projects").select("id, name").eq("organization_id", orgId);
  const nombre: Record<string, string> = {};
  (projects ?? []).forEach((p) => (nombre[p.id] = p.name));

  return (
    <AppShell>
      <PageHeader org={orgName} title="Planos" />
      <div className="p-6 space-y-2">
        {!docs || docs.length === 0 ? (
          <div className="bg-graphite-900 border border-dashed border-graphite-600 rounded-lg p-10 text-center">
            <FileStack className="w-6 h-6 text-graphite-500 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-graphite-300 text-sm">Todavía no cargaste planos.</p>
          </div>
        ) : (
          docs.map((d) => (
            <Link
              key={d.id}
              href={`/proyectos/${d.project_id}#documentos`}
              className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex items-center justify-between gap-3 hover:border-blueprint-500/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-graphite-100 text-sm truncate">{d.name}</p>
                <p className="text-graphite-400 text-xs mt-0.5">
                  {nombre[d.project_id] ?? "Obra"} · {d.discipline} · Rev. {d.revision ?? "A"}
                </p>
              </div>
            </Link>
          ))
        )}
      </div>
    </AppShell>
  );
}
