import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const MAX_DOCUMENTS = 15;

export async function POST(request: NextRequest) {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { projectId, documentIds } = await request.json();

  if (!projectId) {
    return NextResponse.json({ error: "Falta projectId" }, { status: 400 });
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: "Obra no encontrada" }, { status: 404 });
  }

  const { data: allDocs, error: docsError } = await supabase
    .from("documents")
    .select("id, name, discipline, file_path, mime_type")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });

  if (docsError || !allDocs || allDocs.length === 0) {
    return NextResponse.json({ error: "No hay documentos para calcular el cómputo" }, { status: 400 });
  }

  // Si el usuario eligió planos, se computan solo esos; si no, todos.
  const eligioAlgunos = Array.isArray(documentIds) && documentIds.length > 0;
  const docs = eligioAlgunos ? allDocs.filter((d) => documentIds.includes(d.id)) : allDocs;

  if (docs.length === 0) {
    return NextResponse.json({ error: "No se encontraron los planos elegidos" }, { status: 400 });
  }
  if (docs.length > MAX_DOCUMENTS) {
    return NextResponse.json(
      { error: `Por ahora se pueden procesar hasta ${MAX_DOCUMENTS} planos juntos. Elegiste ${docs.length}.` },
      { status: 400 }
    );
  }

  const systemPrompt = `Sos un asistente técnico de cómputo y presupuesto de obras de construcción. Analizás planos técnicos para identificar y cuantificar materiales y elementos constructivos.

Reglas:
- NUNCA inventes cantidades que no puedas fundamentar en el documento (medidas, superficies, cantidades de elementos visibles).
- Si no hay información suficiente para calcular una cantidad con razonable certeza, NO la incluyas.
- Preferí categorías amplias y útiles: hormigón, mampostería, superficie de pisos, superficie de cielorrasos, pintura, puertas, ventanas, artefactos sanitarios, luminarias, tomas eléctricas, cañerías, etc. — solo las que puedas fundamentar.
- Este sistema es de asistencia preventiva, un cómputo PRELIMINAR. NO reemplaza el cómputo definitivo de un profesional.
- Devolvé SIEMPRE y ÚNICAMENTE un JSON válido, sin texto antes ni después, con este formato exacto:

{
  "items": [
    {
      "material": "nombre del material o elemento",
      "description": "breve aclaración si hace falta",
      "unit": "m2" | "m3" | "ml" | "un" | "kg",
      "quantity": número,
      "waste_percent": número (desperdicio recomendado, ej. 10),
      "confidence_score": número entre 0 y 100,
      "source_documents": ["nombre exacto del documento"]
    }
  ]
}

Si no hay información suficiente para ningún ítem, devolvé { "items": [] }.
Cuantificá TODO lo que sea medible en este plano (no solo un elemento): estructura, superficies, volúmenes, aberturas, instalaciones visibles. Generá como máximo 25 ítems, priorizando los más significativos para el presupuesto de obra.`;

  // Cada plano se computa por separado (así ninguno queda sin computar) y en paralelo.
  async function computarPlano(d: (typeof docs)[number]) {
    const { data: signedUrlData, error: signError } = await supabase.storage
      .from("documentos")
      .createSignedUrl(d.file_path, 120);
    if (signError || !signedUrlData) throw new Error("No se pudo acceder al archivo");

    const fileResponse = await fetch(signedUrlData.signedUrl);
    const base64 = Buffer.from(await fileResponse.arrayBuffer()).toString("base64");
    const esImagen = !!d.mime_type && d.mime_type.startsWith("image/");

    const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5",
        max_tokens: 5000,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: [
              esImagen
                ? { type: "image", source: { type: "base64", media_type: d.mime_type, data: base64 } }
                : { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 }, title: d.name },
              {
                type: "text",
                text: `Calculá el cómputo de materiales de este plano de la obra "${project!.name}". Plano: "${d.name}" (${d.discipline}). En "source_documents" poné exactamente ["${d.name}"].`,
              },
            ],
          },
        ],
      }),
    });
    if (!anthropicResponse.ok) throw new Error("Error de IA");

    const result = await anthropicResponse.json();
    const textBlock = result.content?.find((c: { type: string }) => c.type === "text");
    const cleaned = (textBlock?.text ?? "{}").replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned) as { items?: Array<Record<string, unknown>> };
    return (parsed.items ?? []).map((it) => ({
      project_id: project!.id,
      organization_id: project!.organization_id,
      document_id: d.id,
      material: it.material ?? "Sin especificar",
      description: it.description ?? null,
      unit: it.unit ?? "un",
      quantity: it.quantity ?? 0,
      waste_percent: it.waste_percent ?? 0,
      confidence_score: it.confidence_score ?? 70,
      source_documents: d.name,
    }));
  }

  try {
    const resultados = await Promise.allSettled(docs.map((d) => computarPlano(d)));
    const filas = resultados.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    const fallaron = resultados
      .map((r, i) => (r.status === "rejected" ? docs[i].name : null))
      .filter(Boolean) as string[];

    if (filas.length === 0 && fallaron.length === docs.length) {
      return NextResponse.json({ error: "No se pudo calcular el cómputo de los planos elegidos." }, { status: 500 });
    }

    // Se reemplaza el cómputo anterior de estos planos (y el viejo conjunto, si se computó todo) para no duplicar.
    const okIds = docs.filter((d) => !fallaron.includes(d.name)).map((d) => d.id);
    if (okIds.length > 0) {
      await supabase.from("quantity_items").delete().eq("project_id", project.id).in("document_id", okIds);
      if (!eligioAlgunos && fallaron.length === 0) {
        await supabase.from("quantity_items").delete().eq("project_id", project.id).is("document_id", null);
      }
    }

    if (filas.length > 0) {
      const { error: insertError } = await supabase.from("quantity_items").insert(filas);
      if (insertError) {
        return NextResponse.json(
          { error: "No se pudo guardar el cómputo", detail: insertError.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ success: true, count: filas.length, documentsAnalyzed: docs.length, failed: fallaron });
  } catch (err) {
    return NextResponse.json(
      { error: "Error inesperado al calcular el cómputo", detail: String(err) },
      { status: 500 }
    );
  }
}
