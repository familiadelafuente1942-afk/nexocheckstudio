import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { getContexto } from "@/lib/contexto";

export default async function ConfiguracionPage() {
  const { supabase, user, orgName, role } = await getContexto();
  const { data: perfil } = await supabase.from("profiles").select("full_name, email").eq("id", user.id).single();
  const filas: [string, string][] = [
    ["Organización", orgName],
    ["Nombre", perfil?.full_name || "—"],
    ["Email", perfil?.email || user.email || "—"],
    ["Rol", role],
  ];
  return (
    <AppShell>
      <PageHeader org={orgName} title="Configuración" />
      <div className="p-6 max-w-xl space-y-2">
        {filas.map(([k, v]) => (
          <div key={k} className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex items-center justify-between gap-3">
            <p className="text-[11px] uppercase tracking-wide text-graphite-400">{k}</p>
            <p className="text-graphite-100 text-sm truncate">{v}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
