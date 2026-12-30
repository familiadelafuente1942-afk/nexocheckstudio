import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const PROMPT = `Sos un asistente técnico de obra. Recibís un plano (PDF y una imagen de su página) y armás la FICHA que se va a pegar como código QR en la obra, para que el capataz se la pase a cada oficial (colocador, durlock, electricista, sanitarista/gasista, carpintero/herrero, pintor).

Reglas:
- Usá SOLO lo que dice el plano. NUNCA inventes medidas, materiales ni cantidades. Si algo no está, dejá el campo "" (vacío).
- Leé las cotas y los textos del PDF tal cual (números exactos, con coma decimal).
- Todo lo que diga "a definir", "por definir" o que falte definir va en "pendientes".
- Escribí en español rioplatense, claro, para gente de obra, sin explicar de más.
- Devolvé ÚNICAMENTE un JSON válido, sin texto antes ni después, con este formato:

{
 "nombre": "nombre del local, ambiente o elemento que muestra el plano",
 "nivel": "nivel o planta, si dice",
 "m2": "superficie en m², solo número, si figura",
 "desc": "2 o 3 frases: qué es y qué resuelve este plano",
 "piso": "", "zocalo": "", "paredes": "", "cielorraso": "", "durlock": "", "pintura": "",
 "tomas": "cantidad si figura", "tomasTipo": "", "bocas": "", "llaves": "", "electrico": "",
 "sanitaria": "", "gas": "", "aberturas": "", "carpinteria": "",
 "gn": { "col": "", "dur": "", "ele": "", "san": "", "car": "", "pin": "" },
 "notas": "",
 "pendientes": ["cosas que el plano deja a definir o que hay que consultar al Estudio"],
 "vistas": [
  { "titulo": "Planta baja / Corte A-A / Vista 1…", "descripcion": "qué muestra, con cotas, niveles, materiales y referencias que se leen en ESA vista", "bbox": [x0, y0, x1, y1] }
 ]
}

Campos: "col" = colocador/albañilería (pisos, revestimientos, armaduras, losas), "dur" = Durlock/cielorraso, "ele" = electricista, "san" = sanitarista/gasista, "car" = carpintería, aberturas y herrería, "pin" = pintura. Los campos piso/zocalo/paredes/etc. son lo que corresponde a cada gremio; "gn" son notas extra para ese gremio.

Vistas: incluí CADA planta, corte, vista o detalle dibujado en el plano (no el cajetín/rótulo). "bbox" son fracciones entre 0 y 1 de la imagen que te paso (x0,y0 esquina superior izquierda; x1,y1 inferior derecha), ajustadas al dibujo e incluyendo su título y sus cotas. Cada descripción tiene que ser específica de esa vista: no escribas "ver corte", escribí lo que se ve y lo que dice.`;

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { documentId, imageBase64, obra } = await request.json();
  if (!documentId) return NextResponse.json({ error: "Falta documentId" }, { status: 400 });

  const { data: doc } = await supabase.from("documents").select("id, name, file_path, mime_type").eq("id", documentId).single();
  if (!doc) return NextResponse.json({ error: "Plano no encontrado" }, { status: 404 });

  const { data: signed } = await supabase.storage.from("documentos").createSignedUrl(doc.file_path, 60);
  if (!signed) return NextResponse.json({ error: "No se pudo acceder al archivo" }, { status: 500 });
  const buf = Buffer.from(await (await fetch(signed.signedUrl)).arrayBuffer());

  const content: Array<Record<string, unknown>> = [];
  if (doc.mime_type === "application/pdf" && buf.length < 20 * 1024 * 1024) {
    content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") } });
  }
  const img = typeof imageBase64 === "string" ? imageBase64.replace(/^data:image\/\w+;base64,/, "") : "";
  if (img) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: img } });
  else if (doc.mime_type?.startsWith("image/")) content.push({ type: "image", source: { type: "base64", media_type: doc.mime_type, data: buf.toString("base64") } });
  content.push({ type: "text", text: `Armá la ficha de este plano. Archivo: "${doc.name}". Obra: ${obra || "—"}. Los bbox van sobre la imagen.` });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-sonnet-5", max_tokens: 8000, system: PROMPT, messages: [{ role: "user", content }] }),
    });
    if (!r.ok) return NextResponse.json({ error: "Error al analizar con IA", detail: await r.text() }, { status: 500 });
    const out = await r.json();
    const raw = out.content?.find((c: { type: string }) => c.type === "text")?.text ?? "{}";
    const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
    try {
      return NextResponse.json({ ficha: JSON.parse(raw.slice(a, b + 1)) });
    } catch {
      return NextResponse.json({ error: "La IA devolvió un formato inválido" }, { status: 500 });
    }
  } catch (e) {
    return NextResponse.json({ error: "Error inesperado al analizar", detail: String(e) }, { status: 500 });
  }
}
