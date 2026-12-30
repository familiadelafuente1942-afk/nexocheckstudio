"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Loader2, Sparkles, Upload, QrCode, FileDown, Trash2, ExternalLink, X } from "lucide-react";
import {
  GREMIOS, val, type Ficha, type Vista, renderizarPlano, imagenParaIA, recortar, qrCanvas, pdfQr, pdfFicha,
} from "@/lib/fichaqr";

type Doc = { id: string; name: string; file_path: string; mime_type: string | null; organization_id: string };
type Guardada = { id: string; token: string; nombre: string; created_at: string; data: Ficha };

const btn = "flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border border-graphite-600 text-graphite-200 hover:bg-graphite-800 transition-colors disabled:opacity-50";
const btnP = "flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-md bg-blueprint-500 text-white hover:opacity-90 transition-opacity disabled:opacity-50";
const inp = "w-full bg-graphite-800 border border-graphite-600 text-graphite-100 text-sm rounded-md px-3 py-2";
const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(10))).map((b) => b.toString(16).padStart(2, "0")).join("");

export default function FichasQR({ orgId, projects }: { orgId: string; projects: { id: string; name: string }[] }) {
  const supabase = createClient();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [docId, setDocId] = useState("");
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(1);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [blobs, setBlobs] = useState<(Blob | null)[]>([]);
  const [previews, setPreviews] = useState<(string | null)[]>([]);
  const [lista, setLista] = useState<Guardada[]>([]);
  const [qr, setQr] = useState<Guardada | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const proyecto = projects.find((p) => p.id === projectId);

  async function cargarDocs() {
    if (!projectId) return;
    const { data } = await supabase.from("documents").select("id, name, file_path, mime_type, organization_id").eq("project_id", projectId).order("created_at", { ascending: false });
    const ok = (data ?? []).filter((d) => d.mime_type === "application/pdf" || (d.mime_type ?? "").startsWith("image/"));
    setDocs(ok); setDocId((p) => (ok.some((d) => d.id === p) ? p : ok[0]?.id ?? ""));
  }
  async function cargarLista() {
    const { data } = await supabase.from("fichas_qr").select("id, token, nombre, created_at, data").eq("organization_id", orgId).order("created_at", { ascending: false });
    setLista((data as Guardada[]) ?? []);
  }
  useEffect(() => { cargarDocs(); }, [projectId]);
  useEffect(() => { cargarLista(); }, []);

  const [nuevos, setNuevos] = useState<string[]>([]);
  const [prog, setProg] = useState("");
  async function subirUno(file: File, userId: string): Promise<string> {
    if (!(file.type === "application/pdf" || file.type.startsWith("image/"))) throw new Error(`${file.name}: solo PDF o fotos (JPG/PNG). Si es DWG, subilo en Documentación para que se convierta.`);
    const path = `${orgId}/${projectId}/${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("documentos").upload(path, file);
    if (up.error) throw new Error(`${file.name}: no se pudo subir el archivo.`);
    const ins = await supabase.from("documents").insert({ project_id: projectId, organization_id: orgId, name: file.name, discipline: "ARQUITECTURA", file_path: path, mime_type: file.type, file_size: file.size, uploaded_by: userId }).select("id").single();
    if (ins.error) throw new Error(`${file.name}: se subió pero no se pudo registrar.`);
    return ins.data.id as string;
  }
  async function subir(files: File[]) {
    setBusy("subiendo"); setErr(null); setNuevos([]);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Tu sesión expiró. Volvé a iniciar sesión.");
      const ids: string[] = [], fallas: string[] = [];
      for (let i = 0; i < files.length; i++) {
        setProg(`Subiendo ${i + 1} de ${files.length}…`);
        try { ids.push(await subirUno(files[i], user.id)); } catch (e) { fallas.push((e as Error).message); }
      }
      await cargarDocs(); setNuevos(ids); if (ids[0]) setDocId(ids[0]);
      if (fallas.length) setErr(fallas.join(" · "));
    } catch (e) { setErr((e as Error).message); }
    setProg(""); setBusy("");
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  async function analizar(doc: Doc, pag: number) {
    const { data: s } = await supabase.storage.from("documentos").createSignedUrl(doc.file_path, 600);
    if (!s) throw new Error("No se pudo acceder al plano.");
    const { canvas, paginas: n } = await renderizarPlano(s.signedUrl, doc.mime_type, pag);
    const r = await fetch("/api/ficha-qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: doc.id, imageBase64: imagenParaIA(canvas), obra: proyecto?.name }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "No se pudo analizar el plano.");
    const f: Ficha = { ...d.ficha, obra: proyecto?.name, gn: d.ficha.gn || {}, vistas: d.ficha.vistas || [], pendientes: d.ficha.pendientes || [] };
    const bl: (Blob | null)[] = [], pv: (string | null)[] = [];
    for (const v of f.vistas) {
      try { const b = Array.isArray(v.bbox) && v.bbox.length === 4 ? await recortar(canvas, v.bbox) : null; bl.push(b); pv.push(b ? URL.createObjectURL(b) : null); } catch { bl.push(null); pv.push(null); }
    }
    return { f, bl, pv, n, canvas };
  }
  async function generar() {
    const doc = docs.find((d) => d.id === docId); if (!doc) return;
    setBusy("analizando"); setErr(null); setFicha(null);
    try {
      const { f, bl, pv, n, canvas } = await analizar(doc, pagina);
      canvasRef.current = canvas; setPaginas(n); setBlobs(bl); setPreviews(pv); setFicha(f);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }
  async function generarTodos() {
    const lote = docs.filter((d) => nuevos.includes(d.id));
    setBusy("lote"); setErr(null); setFicha(null);
    const fallas: string[] = []; let ok = 0;
    for (let i = 0; i < lote.length; i++) {
      setProg(`Armando ficha ${i + 1} de ${lote.length}: ${lote[i].name}`);
      try { const { f, bl } = await analizar(lote[i], 1); await guardarFicha(f, bl, lote[i]); ok++; } catch (e) { fallas.push(`${lote[i].name}: ${(e as Error).message}`); }
    }
    setNuevos([]); setProg(""); await cargarLista();
    setErr(fallas.length ? fallas.join(" · ") : null);
    if (ok && !fallas.length) setErr(null);
    setBusy("");
  }

  function set<K extends keyof Ficha>(k: K, v: Ficha[K]) { setFicha((f) => (f ? { ...f, [k]: v } : f)); }
  function setVista(i: number, p: Partial<Vista>) { setFicha((f) => (f ? { ...f, vistas: f.vistas.map((v, j) => (j === i ? { ...v, ...p } : v)) } : f)); }
  function quitarVista(i: number) { setFicha((f) => (f ? { ...f, vistas: f.vistas.filter((_, j) => j !== i) } : f)); setBlobs((b) => b.filter((_, j) => j !== i)); setPreviews((p) => p.filter((_, j) => j !== i)); }

  async function guardarFicha(ficha: Ficha, blobs: (Blob | null)[], doc: Doc | undefined) {
    const token = hex();
    const vistas: Vista[] = [];
    for (let i = 0; i < ficha.vistas.length; i++) {
      const v = ficha.vistas[i]; let img: string | undefined;
      if (blobs[i]) {
        const path = `${token}/v${i + 1}.jpg`;
        const up = await supabase.storage.from("fichas").upload(path, blobs[i]!, { contentType: "image/jpeg" });
        if (up.error) throw new Error("No se pudo subir una imagen. ¿Está creado el almacenamiento «fichas»? (falta correr el SQL de Fichas QR en Supabase)");
        img = supabase.storage.from("fichas").getPublicUrl(path).data.publicUrl;
      }
      vistas.push({ titulo: v.titulo, descripcion: v.descripcion, img });
    }
    let planoPdf: string | undefined;
    if (doc) {
      const { data: s } = await supabase.storage.from("documentos").createSignedUrl(doc.file_path, 120);
      if (s) {
        const bl = await (await fetch(s.signedUrl)).blob();
        const ext = doc.mime_type === "application/pdf" ? "pdf" : "jpg";
        const path = `${token}/plano.${ext}`;
        const up = await supabase.storage.from("fichas").upload(path, bl, { contentType: doc.mime_type || undefined });
        if (!up.error) planoPdf = supabase.storage.from("fichas").getPublicUrl(path).data.publicUrl;
      }
    }
    const data: Ficha = { ...ficha, vistas, planoPdf };
    const ins = await supabase.from("fichas_qr").insert({ organization_id: orgId, project_id: projectId, document_id: doc?.id || null, token, nombre: ficha.nombre || "Ficha", data }).select("id, token, nombre, created_at, data").single();
    if (ins.error) throw new Error("No se pudo guardar la ficha. ¿Está creada la tabla de fichas? (falta correr el SQL de Fichas QR en Supabase)");
    return ins.data as Guardada;
  }
  async function guardar() {
    if (!ficha) return;
    setBusy("guardando"); setErr(null);
    try {
      const g = await guardarFicha(ficha, blobs, docs.find((d) => d.id === docId));
      setFicha(null); setBlobs([]); setPreviews([]);
      await cargarLista(); setQr(g);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  const urlDe = (g: Guardada) => `${window.location.origin}/q/${g.token}`;
  useEffect(() => {
    if (!qr || !qrRef.current) return;
    qrCanvas(urlDe(qr), 520).then((c) => { c.style.cssText = "width:min(100%,300px);height:auto;border:1px solid #bbb"; qrRef.current?.replaceChildren(c); });
  }, [qr]);

  async function borrar(g: Guardada) {
    if (!confirm(`¿Borrar la ficha «${g.nombre}»? Su QR dejará de funcionar.`)) return;
    const { data: files } = await supabase.storage.from("fichas").list(g.token);
    if (files?.length) await supabase.storage.from("fichas").remove(files.map((f) => `${g.token}/${f.name}`));
    await supabase.from("fichas_qr").delete().eq("id", g.id);
    cargarLista();
  }
  async function haz(fn: () => Promise<void>) { try { setBusy("pdf"); await fn(); } catch { setErr("No se pudo generar el PDF."); } setBusy(""); }

  return (
    <div className="space-y-6">
      <div className="bg-graphite-900 border border-graphite-700 rounded-lg p-4 space-y-3">
        <p className="text-sm text-graphite-100">Cargá el plano de un local: la IA arma la ficha (cada corte con su imagen y su descripción) y te genera el QR para pegar en la obra.</p>
        <div className="flex flex-wrap items-center gap-3">
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="bg-graphite-800 border border-graphite-600 text-graphite-100 text-sm rounded-md px-3 py-2 max-w-full">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={docId} onChange={(e) => setDocId(e.target.value)} className="bg-graphite-800 border border-graphite-600 text-graphite-100 text-sm rounded-md px-3 py-2 max-w-full">
            {docs.length === 0 && <option value="">Sin planos en esta obra</option>}
            {docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {paginas > 1 && <label className="text-xs text-graphite-300 flex items-center gap-1">Página<input type="number" min={1} max={paginas} value={pagina} onChange={(e) => setPagina(Number(e.target.value) || 1)} className="w-14 bg-graphite-800 border border-graphite-600 rounded px-2 py-1 text-graphite-100" /></label>}
          <input ref={fileRef} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) subir(f); e.target.value = ""; }} />
          <button onClick={() => fileRef.current?.click()} disabled={!!busy || !projectId} className={btn}>{busy === "subiendo" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}Subir plano nuevo</button>
          <button onClick={generar} disabled={!!busy || !docId} className={btnP}>{busy === "analizando" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}{busy === "analizando" ? "Analizando el plano…" : "Generar ficha y QR"}</button>
          {nuevos.length > 1 && <button onClick={generarTodos} disabled={!!busy} className={btnP}>{busy === "lote" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}Generar y guardar los {nuevos.length} planos</button>}
        </div>
        {prog && <p className="text-xs text-graphite-300">{prog}</p>}
        {err && <p className="text-xs text-signal-critical">{err}</p>}
      </div>

      {ficha && (
        <div className="bg-graphite-900 border border-graphite-700 rounded-lg p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm text-graphite-100">Revisá la ficha antes de guardar</h2>
            <button onClick={guardar} disabled={!!busy} className={btnP}>{busy === "guardando" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <QrCode className="w-3.5 h-3.5" />}{busy === "guardando" ? "Guardando…" : "Guardar y generar QR"}</button>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            <label className="text-xs text-graphite-400 md:col-span-2">Nombre del local<input className={inp} value={ficha.nombre || ""} onChange={(e) => set("nombre", e.target.value)} /></label>
            <label className="text-xs text-graphite-400">Nivel<input className={inp} value={ficha.nivel || ""} onChange={(e) => set("nivel", e.target.value)} /></label>
          </div>
          <label className="text-xs text-graphite-400 block">Descripción<textarea rows={2} className={inp} value={ficha.desc || ""} onChange={(e) => set("desc", e.target.value)} /></label>
          <label className="text-xs text-signal-high block">A definir / consultar (una por línea)<textarea rows={2} className={inp} value={(ficha.pendientes || []).join("\n")} onChange={(e) => set("pendientes", e.target.value.split("\n").filter(Boolean))} /></label>
          {GREMIOS.map((g) => (
            <div key={g.gn} className="border border-graphite-700 rounded-md p-3 space-y-2">
              <p className="text-sm text-graphite-100">{g.titulo}</p>
              <div className="grid md:grid-cols-2 gap-2">
                {g.campos.map(([t, k]) => <label key={k} className="text-xs text-graphite-400">{t}<textarea rows={2} className={inp} value={val(ficha, k)} onChange={(e) => set(k as keyof Ficha, e.target.value as never)} /></label>)}
                <label className="text-xs text-graphite-400">Nota para este gremio<textarea rows={2} className={inp} value={(ficha.gn || {})[g.gn] || ""} onChange={(e) => set("gn", { ...(ficha.gn || {}), [g.gn]: e.target.value })} /></label>
              </div>
            </div>
          ))}
          <div className="space-y-3">
            <p className="text-sm text-graphite-100">Plano, cortes y vistas ({ficha.vistas.length})</p>
            {ficha.vistas.map((v, i) => (
              <div key={i} className="border border-graphite-700 rounded-md p-3 grid md:grid-cols-2 gap-3">
                <div>{previews[i] ? <img src={previews[i]!} alt={v.titulo} className="w-full rounded border border-graphite-700 bg-white" /> : <p className="text-xs text-graphite-500">Sin recorte de imagen</p>}</div>
                <div className="space-y-2">
                  <input className={inp} value={v.titulo} onChange={(e) => setVista(i, { titulo: e.target.value })} />
                  <textarea rows={6} className={inp} value={v.descripcion} onChange={(e) => setVista(i, { descripcion: e.target.value })} />
                  <button onClick={() => quitarVista(i)} className={btn}><Trash2 className="w-3.5 h-3.5" />Quitar esta vista</button>
                </div>
              </div>
            ))}
          </div>
          <label className="text-xs text-graphite-400 block">Notas generales<textarea rows={2} className={inp} value={ficha.notas || ""} onChange={(e) => set("notas", e.target.value)} /></label>
          <p className="text-[11px] text-graphite-500">La IA lee el plano pero puede equivocarse: revisá cotas y materiales antes de guardar.</p>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm text-graphite-100">Fichas guardadas ({lista.length})</h2>
        {lista.length === 0 && <p className="text-xs text-graphite-500">Todavía no generaste ninguna ficha.</p>}
        {lista.map((g) => (
          <div key={g.id} className="bg-graphite-900 border border-graphite-700 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="text-graphite-100 text-sm truncate">{g.nombre}</p><p className="text-graphite-400 text-xs">{g.data?.obra} · {new Date(g.created_at).toLocaleDateString("es-AR")}</p></div>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => setQr(g)}><QrCode className="w-3.5 h-3.5" />QR</button>
              <button className={btn} disabled={!!busy} onClick={() => haz(() => pdfQr(g.data, urlDe(g)))}><FileDown className="w-3.5 h-3.5" />QR para imprimir</button>
              <button className={btn} disabled={!!busy} onClick={() => haz(() => pdfFicha(g.data, urlDe(g)))}><FileDown className="w-3.5 h-3.5" />Ficha PDF</button>
              <a className={btn} href={`/q/${g.token}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-3.5 h-3.5" />Abrir</a>
              <button className={btn} onClick={() => borrar(g)}><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      {qr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setQr(null)}>
          <div className="absolute inset-0 bg-black/60" />
          <div onClick={(e) => e.stopPropagation()} className="relative bg-graphite-900 border border-graphite-700 rounded-lg p-5 w-[min(94vw,400px)] space-y-3 text-center">
            <button onClick={() => setQr(null)} className="absolute right-3 top-3 text-graphite-300"><X className="w-4 h-4" /></button>
            <p className="text-graphite-100 text-sm">{qr.nombre}</p>
            <div ref={qrRef} className="flex justify-center" />
            <p className="text-[11px] text-graphite-500 break-all">{urlDe(qr)}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button className={btnP} disabled={!!busy} onClick={() => haz(() => pdfQr(qr.data, urlDe(qr)))}><FileDown className="w-3.5 h-3.5" />QR para imprimir</button>
              <button className={btn} disabled={!!busy} onClick={() => haz(() => pdfFicha(qr.data, urlDe(qr)))}><FileDown className="w-3.5 h-3.5" />Ficha PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
