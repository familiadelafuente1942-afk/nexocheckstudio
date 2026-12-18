import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import ConfigForm from "@/components/ConfigForm";
import { getContexto } from "@/lib/contexto";

export default async function ConfiguracionPage() {
  const { supabase, user, orgId, orgName, role } = await getContexto();
  const { data: perfil } = await supabase.from("profiles").select("full_name, email").eq("id", user.id).single();
  return (
    <AppShell>
      <PageHeader org={orgName} title="Configuración" />
      <ConfigForm
        orgId={orgId}
        orgName={orgName}
        userId={user.id}
        nombre={perfil?.full_name ?? ""}
        email={perfil?.email ?? user.email ?? ""}
        rol={role}
      />
    </AppShell>
  );
}
