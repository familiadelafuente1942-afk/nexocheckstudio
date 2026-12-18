import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { projectId, messages } = await request.json();
  if (!projectId || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  }

  const { data: project } = await supabase.from("projects").select("name, client_name, location").eq("id", projectId).single();
  if (!project) return NextResponse.json({ error: "Obra no encontrada" }, { status: 404 });

  const { data: documents } = await supabase
    .from("documents").select("id, name, discipline, revision").eq("project_id", projectId).order("created_at", { ascending: true });
  const { data: findings } = await supabase
    .from("findings").select("document_id, severity, title, description, recommendation, source_documents").eq("project_id", projectId);
  const { data: rfis } = await supabase.from("rfis").select("code, subject, status").eq("project_id", projectId);
  const { data: items } = await supabase
    .from("quantity_items").select("material, quantity, unit").eq("project_id", projectId);

  const plano: Record<string, string> = {};
  (documents ?? []).forEach((d, i) => (plano[d.id] = `Plano ${i + 1}: ${d.name}`));

  const contexto = [
    `Obra: ${project.name}${project.client_name ? " · " + project.client_name : ""}${project.location ? " · " + project.location : ""}`,
    `Documentos:\n${(documents ?? []).map((d, i) => `Plano ${i + 1}: ${d.name} (${d.discipline}, Rev. ${d.revision ?? "A"})`).join("\n") || "ninguno"}`,
    `Hallazgos:\n${(findings ?? []).map((f) => `[${f.severity}] ${f.title} — ${f.description}${f.recommendation ? " Recomendación: " + f.recommendation : ""} (Sale de: ${f.document_id ? plano[f.document_id] ?? "plano no identificado" : f.source_documents ?? "plano no identificado"})`).join("\n") || "ninguno"}`,
    `RFIs:\n${(rfis ?? []).map((r) => `${r.code} — ${r.subject} (${r.status})`).join("\n") || "ninguno"}`,
    `Cómputo:\n${(items ?? []).map((i) => `${i.material}: ${i.quantity} ${i.unit}`).join("\n") || "ninguno"}`,
  ].join("\n\n");

  const system = `Sos el asistente técnico de LIVELLACHECKSTUDIO. Respondés en español rioplatense, corto y claro, sobre esta obra, usando SOLO los datos de abajo. Cuando hables de un hallazgo, decí de qué plano sale. Si no está en los datos, decí que no está. No reemplazás al profesional responsable.\n\n${contexto}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 1500,
      system,
      messages: (messages as { role: string; content: string }[]).slice(-12).map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content).slice(0, 4000),
      })),
    }),
  });
  if (!res.ok) return NextResponse.json({ error: "Error de IA" }, { status: 500 });
  const out = await res.json();
  const reply = out.content?.find((c: { type: string }) => c.type === "text")?.text ?? "";
  return NextResponse.json({ reply });
}
