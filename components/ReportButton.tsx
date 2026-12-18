"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FileDown, Loader2 } from "lucide-react";
import jsPDF from "jspdf";

type ProjectInfo = {
  name: string;
  clientName: string | null;
  location: string | null;
  orgName: string;
};

const SEVERITY_LABELS: Record<string, string> = {
  CRITICA: "CRÍTICA",
  ALTA: "ALTA",
  MEDIA: "MEDIA",
  BAJA: "BAJA",
};

export default function ReportButton({
  projectId,
  project,
}: {
  projectId: string;
  project: ProjectInfo;
}) {
  const supabase = createClient();
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    setGenerating(true);

    const { data: findings } = await supabase
      .from("findings")
      .select("id, document_id, finding_type, severity, title, description, recommendation, source_documents")
      .eq("project_id", projectId);

    const { data: rfis } = await supabase
      .from("rfis")
      .select("code, subject, status, finding_id")
      .eq("project_id", projectId);

    const { data: documents } = await supabase
      .from("documents")
      .select("id, name, discipline, revision, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });

    const { data: quantityItems } = await supabase
      .from("quantity_items")
      .select("material, description, unit, quantity, waste_percent, confidence_score, source_documents")
      .eq("project_id", projectId)
      .order("material", { ascending: true });

    // Cada documento recibe un número fijo (Plano 1, Plano 2…) para poder
    // decir de cuál sale cada hallazgo, aunque haya dos archivos con el mismo nombre.
    const planoIndex = new Map<string, number>();
    (documents ?? []).forEach((d, i) => planoIndex.set(d.id, i + 1));
    const planoLabel = (documentId: string | null, sourceDocs: string | null) => {
      if (documentId && planoIndex.has(documentId)) {
        const d = (documents ?? [])[planoIndex.get(documentId)! - 1];
        return `Plano ${planoIndex.get(documentId)}: ${d.name} (${d.discipline}, Rev. ${d.revision ?? "A"})`;
      }
      if (sourceDocs) return `Planos (análisis conjunto): ${sourceDocs}`;
      return "Plano no identificado";
    };
    const SEV_RANK: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAJA: 3 };
    const sortedFindings = [...(findings ?? [])].sort((a, b) => {
      const pa = a.document_id ? planoIndex.get(a.document_id) ?? 99 : 100;
      const pb = b.document_id ? planoIndex.get(b.document_id) ?? 99 : 100;
      if (pa !== pb) return pa - pb;
      return (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9);
    });
    const findingById = new Map((findings ?? []).map((f) => [f.id, f]));

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginX = 18;
    let y = 20;

    function addPageIfNeeded(spaceNeeded: number) {
      if (y + spaceNeeded > 280) {
        doc.addPage();
        y = 20;
      }
    }

    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    try {
      const resp = await fetch("/livella/icon-192.png");
      const blob = await resp.blob();
      const dataUrl: string = await new Promise((ok) => {
        const fr = new FileReader();
        fr.onload = () => ok(String(fr.result));
        fr.readAsDataURL(blob);
      });
      doc.addImage(dataUrl, "PNG", pageWidth - marginX - 16, 12, 16, 16);
    } catch {
      /* si no carga el logo, el informe sale igual */
    }
    doc.text("LIVELLACHECKSTUDIO", marginX, y);
    y += 14;

    doc.setFontSize(20);
    doc.setTextColor(20, 20, 20);
    doc.text(project.name, marginX, y);
    y += 8;

    doc.setFontSize(11);
    doc.setTextColor(90, 90, 90);
    doc.text(`${project.orgName}`, marginX, y);
    y += 6;
    if (project.clientName || project.location) {
      doc.text(
        `${project.clientName ?? "Sin cliente"}${project.location ? " · " + project.location : ""}`,
        marginX,
        y
      );
      y += 6;
    }
    doc.text(`Generado el ${new Date().toLocaleDateString("es-AR")}`, marginX, y);
    y += 14;

    doc.setDrawColor(200, 200, 200);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 10;

    doc.setFontSize(13);
    doc.setTextColor(20, 20, 20);
    doc.text("Resumen ejecutivo", marginX, y);
    y += 8;

    doc.setFontSize(10);
    doc.setTextColor(70, 70, 70);
    const critCount = (findings ?? []).filter((f) => f.severity === "CRITICA").length;
    const altaCount = (findings ?? []).filter((f) => f.severity === "ALTA").length;
    doc.text(`Documentos analizados: ${documents?.length ?? 0}`, marginX, y);
    y += 6;
    doc.text(`Hallazgos totales: ${findings?.length ?? 0} (${critCount} críticos, ${altaCount} altos)`, marginX, y);
    y += 6;
    doc.text(`RFIs generados: ${rfis?.length ?? 0}`, marginX, y);
    y += 6;
    doc.text(`Ítems de cómputo: ${quantityItems?.length ?? 0}`, marginX, y);
    y += 14;

    if (documents && documents.length > 0) {
      addPageIfNeeded(20);
      doc.setFontSize(13);
      doc.setTextColor(20, 20, 20);
      doc.text("Documentación", marginX, y);
      y += 8;

      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      for (const d of documents) {
        addPageIfNeeded(6);
        doc.text(`Plano ${planoIndex.get(d.id)} — ${d.name} — ${d.discipline} (Rev. ${d.revision ?? "A"})`, marginX, y);
        y += 5.5;
      }
      y += 8;
    }

    if (findings && findings.length > 0) {
      addPageIfNeeded(20);
      doc.setFontSize(13);
      doc.setTextColor(20, 20, 20);
      doc.text("Hallazgos", marginX, y);
      y += 8;

      let lastPlano: string | null = null;
      for (const f of sortedFindings) {
        const planoKey = f.document_id ?? `conj:${f.source_documents ?? ""}`;
        if (planoKey !== lastPlano) {
          addPageIfNeeded(30);
          doc.setFontSize(11);
          doc.setTextColor(30, 60, 120);
          const headLines = doc.splitTextToSize(planoLabel(f.document_id, f.source_documents), pageWidth - marginX * 2);
          doc.text(headLines, marginX, y);
          y += headLines.length * 5 + 3;
          lastPlano = planoKey;
        }
        addPageIfNeeded(24);

        doc.setFontSize(9);
        doc.setTextColor(150, 30, 30);
        doc.text(`[${SEVERITY_LABELS[f.severity] ?? f.severity}]`, marginX, y);

        doc.setFontSize(10);
        doc.setTextColor(20, 20, 20);
        doc.text(f.title, marginX + 22, y);
        y += 6;

        doc.setFontSize(9);
        doc.setTextColor(80, 80, 80);
        const descLines = doc.splitTextToSize(f.description, pageWidth - marginX * 2);
        doc.text(descLines, marginX, y);
        y += descLines.length * 4.5 + 2;

        if (f.recommendation) {
          const recLines = doc.splitTextToSize(`Recomendación: ${f.recommendation}`, pageWidth - marginX * 2);
          doc.setTextColor(100, 100, 100);
          doc.text(recLines, marginX, y);
          y += recLines.length * 4.5 + 2;
        }

        doc.setFontSize(8);
        doc.setTextColor(30, 60, 120);
        const srcFinding = doc.splitTextToSize(
          `Sale de: ${planoLabel(f.document_id, f.source_documents)}`,
          pageWidth - marginX * 2
        );
        doc.text(srcFinding, marginX, y);
        y += srcFinding.length * 4 + 1;

        y += 4;
      }
      y += 6;
    }

    if (quantityItems && quantityItems.length > 0) {
      addPageIfNeeded(20);
      doc.setFontSize(13);
      doc.setTextColor(20, 20, 20);
      doc.text("Cómputo de materiales (preliminar)", marginX, y);
      y += 8;

      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text("Material", marginX, y);
      doc.text("Cantidad", marginX + 90, y);
      doc.text("Desp.", marginX + 130, y);
      doc.text("Confianza", marginX + 155, y);
      y += 5;
      doc.setDrawColor(220, 220, 220);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 5;

      for (const it of quantityItems) {
        addPageIfNeeded(10);

        doc.setFontSize(9);
        doc.setTextColor(30, 30, 30);
        const materialLines = doc.splitTextToSize(it.material, 85);
        doc.text(materialLines, marginX, y);

        doc.setTextColor(70, 70, 70);
        doc.text(`${it.quantity} ${it.unit}`, marginX + 90, y);
        doc.text(`${it.waste_percent}%`, marginX + 130, y);
        doc.text(`${it.confidence_score}%`, marginX + 155, y);

        y += materialLines.length * 4.5;

        if (it.source_documents) {
          doc.setFontSize(7.5);
          doc.setTextColor(140, 140, 140);
          const srcLines = doc.splitTextToSize(`Fuente: ${it.source_documents}`, pageWidth - marginX * 2);
          doc.text(srcLines, marginX, y);
          y += srcLines.length * 3.8;
        }

        y += 4;
      }
      y += 6;
    }

    if (rfis && rfis.length > 0) {
      addPageIfNeeded(20);
      doc.setFontSize(13);
      doc.setTextColor(20, 20, 20);
      doc.text("RFIs recomendados", marginX, y);
      y += 8;

      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      for (const r of rfis) {
        addPageIfNeeded(6);
        const rf = r.finding_id ? findingById.get(r.finding_id) : null;
        const rfLines = doc.splitTextToSize(
          `${r.code ?? "RFI"} — ${r.subject} (${r.status})${
            rf ? " — " + planoLabel(rf.document_id, rf.source_documents).split(" (")[0] : ""
          }`,
          pageWidth - marginX * 2
        );
        doc.text(rfLines, marginX, y);
        y += rfLines.length * 4.5 + 1;
      }
    }

    const pageCount = doc.internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(
        "Sistema inteligente de asistencia preventiva. No reemplaza al profesional responsable de la obra.",
        marginX,
        290
      );
    }

    doc.save(`${project.name.replace(/[^a-zA-Z0-9]/g, "_")}_informe.pdf`);
    setGenerating(false);
  }

  return (
    <button
      onClick={handleGenerate}
      disabled={generating}
      className="flex items-center gap-1.5 bg-graphite-800 hover:bg-graphite-700 border border-graphite-600 disabled:opacity-50 text-graphite-200 text-xs font-medium px-3 py-1.5 rounded-md transition-colors"
    >
      {generating ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <FileDown className="w-3.5 h-3.5" strokeWidth={1.5} />
      )}
      {generating ? "Generando..." : "Descargar informe"}
    </button>
  );
}
