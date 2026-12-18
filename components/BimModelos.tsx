"use client";

import { useState } from "react";
import ArchivosOrg from "./ArchivosOrg";

export default function BimModelos({ orgId, projects }: { orgId: string; projects: { id: string; name: string }[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  if (projects.length === 0) return <p className="p-6 text-graphite-300 text-sm">Primero creá una obra.</p>;
  return (
    <div className="p-6 max-w-3xl space-y-4">
      <select
        value={projectId}
        onChange={(e) => setProjectId(e.target.value)}
        className="bg-graphite-900 border border-graphite-700 text-graphite-100 text-sm rounded-md px-3 py-2"
      >
        {projects.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <ArchivosOrg
        key={projectId}
        carpeta={`${orgId}/bim/${projectId}`}
        aceptar=".ifc,.rvt,.rfa,.dwg,.dxf,.skp,.nwd,.nwc,.pln,.zip,.pdf"
        botonSubir="Subir modelo"
        vacio="Esta obra todavía no tiene modelos BIM."
      />
    </div>
  );
}
