"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Upload, Eye, Trash2, Loader2, FileText } from "lucide-react";

type Archivo = { name: string; size: number | null; created_at: string | null };

function tamano(b: number | null) {
  if (!b) return "—";
  const mb = b / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}
const verNombre = (n: string) => n.replace(/^\d+_/, "");

// Archivos guardados en la nube (bucket "documentos"), en una carpeta de la organización.
export default function ArchivosOrg({
  carpeta,
  aceptar,
  botonSubir,
  vacio,
}: {
  carpeta: string; // ej: "<orgId>/biblioteca"
  aceptar: string; // ej: ".pdf,.png"
  botonSubir: string;
  vacio: string;
}) {
  const supabase = createClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargar() {
    setCargando(true);
    const { data, error: e } = await supabase.storage
      .from("documentos")
      .list(carpeta, { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    if (e) setError("No se pudo leer la carpeta.");
    setArchivos(
      (data ?? [])
        .filter((f) => f.name && f.id)
        .map((f) => ({ name: f.name, size: (f.metadata as { size?: number } | null)?.size ?? null, created_at: f.created_at ?? null }))
    );
    setCargando(false);
  }
  useEffect(() => {
    cargar();
  }, [carpeta]);

  async function subir(file: File) {
    setSubiendo(true);
    setError(null);
    const limpio = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error: e } = await supabase.storage.from("documentos").upload(`${carpeta}/${Date.now()}_${limpio}`, file);
    if (e) setError("No se pudo subir el archivo. Intentá de nuevo.");
    setSubiendo(false);
    cargar();
  }

  async function abrir(a: Archivo) {
    const { data } = await supabase.storage.from("documentos").createSignedUrl(`${carpeta}/${a.name}`, 3600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
    else setError("No se pudo abrir el archivo.");
  }

  async function borrar(a: Archivo) {
    if (!window.confirm(`¿Eliminar "${verNombre(a.name)}"?`)) return;
    const { error: e } = await supabase.storage.from("documentos").remove([`${carpeta}/${a.name}`]);
    if (e) setError("No se pudo eliminar.");
    cargar();
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={aceptar}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) subir(f);
          e.target.value = "";
        }}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={subiendo}
        className="flex items-center gap-1.5 bg-blueprint-500 text-sm font-medium px-3.5 py-2 disabled:opacity-60"
      >
        {subiendo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" strokeWidth={2} />}
        {botonSubir}
      </button>
      {error && <p className="text-signal-critical text-sm">{error}</p>}

      {cargando ? (
        <Loader2 className="w-4 h-4 animate-spin text-graphite-400" />
      ) : archivos.length === 0 ? (
        <div className="bg-graphite-900 border border-dashed border-graphite-600 rounded-lg p-10 text-center">
          <FileText className="w-6 h-6 text-graphite-500 mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-graphite-300 text-sm">{vacio}</p>
        </div>
      ) : (
        archivos.map((a) => (
          <div key={a.name} className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-graphite-100 text-sm truncate">{verNombre(a.name)}</p>
              <p className="text-graphite-400 text-xs mt-0.5">
                {tamano(a.size)}
                {a.created_at ? ` · ${new Date(a.created_at).toLocaleDateString("es-AR")}` : ""}
              </p>
            </div>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => abrir(a)} title="Abrir" className="p-1.5 text-graphite-300 hover:text-blueprint-400">
                <Eye className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button onClick={() => borrar(a)} title="Eliminar" className="p-1.5 text-graphite-300 hover:text-signal-critical">
                <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
