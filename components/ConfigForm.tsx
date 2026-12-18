"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ConfigForm({
  orgId, orgName, userId, nombre, email, rol,
}: { orgId: string; orgName: string; userId: string; nombre: string; email: string; rol: string }) {
  const supabase = createClient();
  const router = useRouter();
  const [org, setOrg] = useState(orgName);
  const [nom, setNom] = useState(nombre);
  const [msg, setMsg] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    setMsg(null);
    let fallo = false;
    if (org.trim() && org.trim() !== orgName) {
      const { data, error } = await supabase.from("organizations").update({ name: org.trim() }).eq("id", orgId).select("id");
      if (error || !data || data.length === 0) {
        fallo = true;
        setMsg("No se pudo cambiar el nombre de la organización: solo lo puede cambiar el administrador.");
      }
    }
    if (nom.trim() !== nombre) {
      const { error } = await supabase.from("profiles").update({ full_name: nom.trim() }).eq("id", userId);
      if (error) { fallo = true; setMsg("No se pudo guardar tu nombre."); }
    }
    setGuardando(false);
    if (!fallo) { setMsg("Guardado."); router.refresh(); }
  }

  const campo = "w-full bg-graphite-800 border border-graphite-600 rounded-md px-3 py-2 text-sm text-graphite-100 outline-none focus:border-blueprint-500";
  return (
    <div className="p-6 max-w-xl space-y-4">
      <label className="block text-[11px] uppercase tracking-wide text-graphite-400">Nombre de la organización
        <input value={org} onChange={(e) => setOrg(e.target.value)} className={`${campo} mt-1.5 normal-case tracking-normal`} />
      </label>
      <label className="block text-[11px] uppercase tracking-wide text-graphite-400">Tu nombre
        <input value={nom} onChange={(e) => setNom(e.target.value)} className={`${campo} mt-1.5 normal-case tracking-normal`} />
      </label>
      <div className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex justify-between text-sm">
        <span className="text-[11px] uppercase tracking-wide text-graphite-400">Email</span><span className="text-graphite-100">{email}</span>
      </div>
      <div className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex justify-between text-sm">
        <span className="text-[11px] uppercase tracking-wide text-graphite-400">Rol</span><span className="text-graphite-100">{rol}</span>
      </div>
      <button onClick={guardar} disabled={guardando} className="bg-blueprint-500 text-sm font-medium px-4 py-2 disabled:opacity-60">
        {guardando ? "Guardando..." : "Guardar"}
      </button>
      {msg && <p className="text-graphite-200 text-sm">{msg}</p>}
    </div>
  );
}
