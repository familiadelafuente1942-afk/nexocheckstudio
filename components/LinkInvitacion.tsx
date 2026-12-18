"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";

export default function LinkInvitacion({ orgId }: { orgId: string }) {
  const [ok, setOk] = useState(false);
  async function copiar() {
    const link = `${window.location.origin}/unirse?o=${orgId}`;
    try { await navigator.clipboard.writeText(link); setOk(true); setTimeout(() => setOk(false), 2500); }
    catch { window.prompt("Copiá este link:", link); }
  }
  return (
    <button onClick={copiar} className="flex items-center gap-1.5 bg-blueprint-500 text-sm font-medium px-3.5 py-2">
      <Link2 className="w-4 h-4" strokeWidth={2} />
      {ok ? "Link copiado" : "Copiar link para invitar"}
    </button>
  );
}
