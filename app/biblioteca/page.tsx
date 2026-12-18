import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import ArchivosOrg from "@/components/ArchivosOrg";
import { getContexto } from "@/lib/contexto";

export default async function BibliotecaPage() {
  const { orgId, orgName } = await getContexto();
  return (
    <AppShell>
      <PageHeader org={orgName} title="Biblioteca Técnica" />
      <div className="p-6 max-w-3xl">
        <ArchivosOrg
          carpeta={`${orgId}/biblioteca`}
          aceptar=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
          botonSubir="Subir archivo"
          vacio="Todavía no hay archivos en la biblioteca."
        />
      </div>
    </AppShell>
  );
}
