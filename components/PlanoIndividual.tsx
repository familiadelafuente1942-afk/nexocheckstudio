"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FileDown, Loader2, Sparkles, Calculator } from "lucide-react";
import jsPDF from "jspdf";

type Doc = { id: string; name: string; discipline: string; revision: string | null };
type Finding = { id: string; finding_type: string; severity: string; title: string; description: string; recommendation: string | null; confidence_score: number };
type Item = { id: string; material: string; description: string | null; unit: string; quantity: number; waste_percent: number; confidence_score: number };

const SEV: Record<string, string> = { CRITICA: "CRÍTICA", ALTA: "ALTA", MEDIA: "MEDIA", BAJA: "BAJA" };
const SEV_RANK: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAJA: 3 };
const num = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

async function entregar(pdf: jsPDF, nombre: string) {
  const blob = pdf.output("blob");
  try {
    const f = new File([blob], nombre, { type: "application/pdf" });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (/iPad|iPhone/.test(navigator.userAgent) && nav.canShare && nav.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: nombre });
      return;
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return;
  }
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}

function nuevoPdf(titulo: string, obra: string, plano: string) {
  const pdf = new jsPDF();
  const W = pdf.internal.pageSize.getWidth();
  pdf.setFontSize(10); pdf.setTextColor(120, 120, 120); pdf.text("LIVELLACHECKSTUDIO", 18, 20);
  pdf.setFontSize(18); pdf.setTextColor(20, 20, 20); pdf.text(titulo, 18, 31);
  pdf.setFontSize(10); pdf.setTextColor(90, 90, 90);
  pdf.text(`Obra: ${obra}`, 18, 39);
  const l = pdf.splitTextToSize(`Plano: ${plano}`, W - 36); pdf.text(l, 18, 45);
  const y0 = 45 + l.length * 5 + 2;
  pdf.text(`Generado el ${new Date().toLocaleDateString("es-AR")}`, 18, y0);
  pdf.setDrawColor(200, 200, 200); pdf.line(18, y0 + 4, W - 18, y0 + 4);
  return { pdf, W, y: y0 + 12 };
}

export default function PlanoIndividual({ projectId, projectName }: { projectId: string; projectName: string }) {
  const supabase = createClient();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [sel, setSel] = useState("");
  const [findings, setFindings] = useState<Finding[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState<"" | "analisis" | "computo">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("documents").select("id, name, discipline, revision").eq("project_id", projectId).order("created_at", { ascending: false });
      setDocs(data ?? []);
      if (data && data.length > 0) setSel((p) => p || data[0].id);
    })();
  }, [projectId]);

  async function cargar(id: string) {
    if (!id) return;
    const [f, q] = await Promise.all([
      supabase.from("findings").select("id, finding_type, severity, title, description, recommendation, confidence_score").eq("document_id", id),
      supabase.from("quantity_items").select("id, material, description, unit, quantity, waste_percent, confidence_score").eq("document_id", id).order("material", { ascending: true }),
    ]);
    setFindings([...(f.data ?? [])].sort((a, b) => (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9)));
    setItems(q.data ?? []);
  }
  useEffect(() => { setMsg(null); setErr(null); cargar(sel); }, [sel]);

  const doc = docs.find((d) => d.id === sel);

  async function analizar() {
    setBusy("analisis"); setMsg(null); setErr(null);
    try {
      const r = await fetch("/api/analizar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: sel }) });
      const d = await r.json();
      if (!r.ok) setErr(d.error || "No se pudo analizar el plano.");
      else { setMsg(d.count > 0 ? `Informe listo: ${d.count} hallazgo(s) de este plano.` : "Este plano no tiene observaciones."); await cargar(sel); }
    } catch { setErr("Error de conexión al analizar."); }
    setBusy("");
  }
  async function computar() {
    setBusy("computo"); setMsg(null); setErr(null);
    try {
      const r = await fetch("/api/analizar-computo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, documentIds: [sel] }) });
      const d = await r.json();
      if (!r.ok) setErr(d.error || "No se pudo calcular el cómputo.");
      else { setMsg(d.count > 0 ? `Cómputo listo: ${d.count} ítem(s) de este plano.` : "No se pudo estimar ningún ítem con la información de este plano."); await cargar(sel); }
    } catch { setErr("Error de conexión al calcular el cómputo."); }
    setBusy("");
  }

  const base = (s: string) => `${projectName}_${doc?.name ?? "plano"}_${s}`.replace(/[^a-zA-Z0-9]+/g, "_") + ".pdf";

  async function pdfInforme() {
    if (!doc) return;
    const { pdf, W, y: y0 } = nuevoPdf("Informe del plano", projectName, `${doc.name} (${doc.discipline}, Rev. ${doc.revision ?? "A"})`);
    let y = y0;
    const hay = (h: number) => { if (y + h > 280) { pdf.addPage(); y = 20; } };
    pdf.setFontSize(10); pdf.setTextColor(70, 70, 70);
    pdf.text(`Hallazgos: ${findings.length}`, 18, y); y += 9;
    if (findings.length === 0) pdf.text("Sin observaciones en este plano.", 18, y);
    for (const f of findings) {
      hay(26);
      pdf.setFontSize(9); pdf.setTextColor(150, 30, 30); pdf.text(`[${SEV[f.severity] ?? f.severity}]`, 18, y);
      pdf.setFontSize(10); pdf.setTextColor(20, 20, 20); pdf.text(pdf.splitTextToSize(f.title, W - 60), 42, y); y += 6;
      pdf.setFontSize(9); pdf.setTextColor(80, 80, 80);
      const d = pdf.splitTextToSize(f.description, W - 36); hay(d.length * 4.5 + 4); pdf.text(d, 18, y); y += d.length * 4.5 + 2;
      if (f.recommendation) { const r = pdf.splitTextToSize("Recomendación: " + f.recommendation, W - 36); hay(r.length * 4.5 + 4); pdf.setTextColor(30, 60, 120); pdf.text(r, 18, y); y += r.length * 4.5 + 2; }
      y += 4;
    }
    pdf.setFontSize(8); pdf.setTextColor(140, 140, 140);
    pdf.text("Asistencia preventiva. No reemplaza al profesional responsable.", 18, 290);
    await entregar(pdf, base("informe"));
  }

  async function pdfComputo() {
    if (!doc) return;
    const { pdf, W, y: y0 } = nuevoPdf("Cómputo del plano", projectName, `${doc.name} (${doc.discipline}, Rev. ${doc.revision ?? "A"})`);
    let y = y0;
    pdf.setFontSize(9); pdf.setTextColor(120, 120, 120);
    pdf.text("Material", 18, y); pdf.text("Cantidad", W - 70, y, { align: "right" }); pdf.text("Desp.", W - 46, y, { align: "right" }); pdf.text("Confianza", W - 18, y, { align: "right" }); y += 6;
    pdf.setDrawColor(210, 210, 210); pdf.line(18, y - 3, W - 18, y - 3);
    if (items.length === 0) { pdf.setTextColor(70, 70, 70); pdf.text("Este plano todavía no tiene cómputo.", 18, y + 4); }
    for (const it of items) {
      const nombre = pdf.splitTextToSize(it.material + (it.description ? " — " + it.description : ""), W - 100);
      if (y + nombre.length * 4.5 + 3 > 280) { pdf.addPage(); y = 20; }
      pdf.setFontSize(9); pdf.setTextColor(20, 20, 20); pdf.text(nombre, 18, y);
      pdf.text(`${num(it.quantity)} ${it.unit}`, W - 70, y, { align: "right" });
      pdf.text(`${it.waste_percent}%`, W - 46, y, { align: "right" });
      pdf.text(`${it.confidence_score}%`, W - 18, y, { align: "right" });
      y += nombre.length * 4.5 + 2.5;
    }
    pdf.setFontSize(8); pdf.setTextColor(140, 140, 140);
    pdf.text("Cómputo preliminar. No reemplaza el cómputo definitivo de un profesional.", 18, 290);
    await entregar(pdf, base("computo"));
  }

  if (docs.length === 0) return <p className="text-graphite-500 text-xs">Subí un plano en Documentación para analizarlo por separado.</p>;

  const btn = "flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border border-graphite-600 text-graphite-200 hover:bg-graphite-800 transition-colors disabled:opacity-50";

  return (
    <div className="bg-graphite-900 border border-graphite-700 rounded-lg p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={sel} onChange={(e) => setSel(e.target.value)} className="bg-graphite-800 border border-graphite-600 text-graphite-100 text-sm rounded-md px-3 py-2 max-w-full">
          {docs.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.discipline}</option>)}
        </select>
        <button onClick={analizar} disabled={!!busy} className={btn}>{busy === "analisis" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}{busy === "analisis" ? "Analizando…" : findings.length ? "Volver a analizar este plano" : "Analizar este plano"}</button>
        <button onClick={computar} disabled={!!busy} className={btn}>{busy === "computo" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}{busy === "computo" ? "Calculando…" : items.length ? "Volver a calcular el cómputo" : "Calcular cómputo de este plano"}</button>
      </div>
      {msg && <p className="text-xs text-signal-ok">{msg}</p>}
      {err && <p className="text-xs text-signal-critical">{err}</p>}

      <div className="grid md:grid-cols-2 gap-4">
        <div className="border border-graphite-700 rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm text-graphite-100">Informe de la IA · este plano</h3>
            <button onClick={pdfInforme} disabled={!findings.length} className={btn}><FileDown className="w-3.5 h-3.5" />PDF</button>
          </div>
          {findings.length === 0 ? <p className="text-xs text-graphite-500">Todavía no hay informe de este plano.</p> : findings.map((f) => (
            <div key={f.id} className="border-t border-graphite-800 pt-2">
              <p className="text-xs text-graphite-100"><span className="text-signal-high mr-1.5">[{SEV[f.severity] ?? f.severity}]</span>{f.title}</p>
              <p className="text-xs text-graphite-400 mt-1">{f.description}</p>
              {f.recommendation && <p className="text-xs text-blueprint-400 mt-1">{f.recommendation}</p>}
            </div>
          ))}
        </div>
        <div className="border border-graphite-700 rounded-md p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm text-graphite-100">Cómputo · este plano</h3>
            <button onClick={pdfComputo} disabled={!items.length} className={btn}><FileDown className="w-3.5 h-3.5" />PDF</button>
          </div>
          {items.length === 0 ? <p className="text-xs text-graphite-500">Todavía no hay cómputo de este plano.</p> : items.map((it) => (
            <div key={it.id} className="border-t border-graphite-800 pt-2 flex justify-between gap-3">
              <p className="text-xs text-graphite-100">{it.material}{it.description && <span className="block text-graphite-500">{it.description}</span>}</p>
              <p className="text-xs font-mono text-graphite-200 whitespace-nowrap">{num(it.quantity)} {it.unit}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-graphite-500">Todo lo de este plano también suma al cómputo y a los hallazgos generales de la obra.</p>
    </div>
  );
}
