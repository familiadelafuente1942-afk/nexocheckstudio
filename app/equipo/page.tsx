import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import LinkInvitacion from "@/components/LinkInvitacion";
import { getContexto } from "@/lib/contexto";

export default async function EquipoPage() {
  const { supabase, orgId, orgName, user } = await getContexto();
  const { data: miembros } = await supabase
    .from("organization_members")
    .select("profile_id, role")
    .eq("organization_id", orgId);
  const { data: perfiles } = await supabase.from("profiles").select("id, full_name, email");
  const p: Record<string, { full_name: string | null; email: string }> = {};
  (perfiles ?? []).forEach((x) => (p[x.id] = x));

  return (
    <AppShell>
      <PageHeader org={orgName} title="Equipo" />
      <div className="p-6 space-y-2">
        <div className="mb-3"><LinkInvitacion orgId={orgId} /></div>
        {(miembros ?? []).map((m) => (
          <div key={m.profile_id} className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-graphite-100 text-sm truncate">
                {p[m.profile_id]?.full_name || p[m.profile_id]?.email || "Miembro del equipo"}
                {m.profile_id === user.id ? " (vos)" : ""}
              </p>
              {p[m.profile_id]?.email && <p className="text-graphite-400 text-xs mt-0.5">{p[m.profile_id].email}</p>}
            </div>
            <span className="text-[11px] font-mono uppercase text-blueprint-400 border border-blueprint-500/30 bg-blueprint-500/10 px-2 py-1 rounded-sm">
              {m.role}
            </span>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
