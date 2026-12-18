import Link from "next/link";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { getContexto } from "@/lib/contexto";
import { ShieldAlert } from "lucide-react";

export default async function InterferenciasPage() {
  const { supabase, orgId, orgName } = await getContexto();
  const { data: items } = await supabase
    .from("findings")
    .select("id, project_id, severity, title, description, source_documents")
    .eq("organization_id", orgId)
    .not("source_documents", "is", null)
    .order("created_at", { ascending: false });
  const { data: projects } = await supabase.from("projects").select("id, name").eq("organization_id", orgId);
  const nombre: Record<string, string> = {};
  (projects ?? []).forEach((p) => (nombre[p.id] = p.name));

  return (
    <AppShell>
      <PageHeader org={orgName} title="Interferencias" />
      <div className="p-6 space-y-2">
        {!items || items.length === 0 ? (
          <div className="bg-graphite-900 border border-dashed border-graphite-600 rounded-lg p-10 text-center">
            <ShieldAlert className="w-6 h-6 text-graphite-500 mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-graphite-300 text-sm">No hay interferencias entre planos.</p>
          </div>
        ) : (
          items.map((f) => (
            <Link
              key={f.id}
              href={`/proyectos/${f.project_id}#hallazgos`}
              className="block bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 hover:border-blueprint-500/50 transition-colors"
            >
              <p className="text-graphite-100 text-sm">
                <span className="text-[10px] font-mono uppercase text-signal-critical mr-2">{f.severity}</span>
                {f.title}
              </p>
              <p className="text-graphite-400 text-xs mt-1">{nombre[f.project_id] ?? "Obra"} · {f.source_documents}</p>
            </Link>
          ))
        )}
      </div>
    </AppShell>
  );
}
