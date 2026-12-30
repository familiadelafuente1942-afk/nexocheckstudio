/* Fichas QR: tipos, lectura de planos en el navegador (pdf.js), recortes, QR y PDFs. Todo corre en el aparato de quien usa la app. */
import jsPDF from "jspdf";

export type Vista = { titulo: string; descripcion: string; img?: string; bbox?: number[] };
export type Ficha = {
  nombre: string; obra?: string; nivel?: string; m2?: string; desc?: string;
  piso?: string; zocalo?: string; paredes?: string; cielorraso?: string; durlock?: string; pintura?: string;
  tomas?: string; tomasTipo?: string; bocas?: string; llaves?: string; electrico?: string;
  sanitaria?: string; gas?: string; aberturas?: string; carpinteria?: string;
  gn?: Record<string, string>; notas?: string; pendientes?: string[]; vistas: Vista[]; planoPdf?: string;
};
export type Campo = [string, string];
export const GREMIOS: { titulo: string; gn: string; campos: Campo[] }[] = [
  { titulo: "Colocador / albañilería", gn: "col", campos: [["Piso", "piso"], ["Zócalo", "zocalo"], ["Paredes y revestimientos", "paredes"]] },
  { titulo: "Durlock", gn: "dur", campos: [["Cielorraso", "cielorraso"], ["Cajones y detalles de Durlock", "durlock"]] },
  { titulo: "Electricista", gn: "ele", campos: [["Cantidad de tomas", "tomas"], ["Tipo de tomas", "tomasTipo"], ["Bocas de luz", "bocas"], ["Llaves", "llaves"], ["Otros eléctricos", "electrico"]] },
  { titulo: "Sanitarista / gasista", gn: "san", campos: [["Sanitaria", "sanitaria"], ["Gas", "gas"]] },
  { titulo: "Carpintería, aberturas y herrería", gn: "car", campos: [["Aberturas", "aberturas"], ["Carpintería", "carpinteria"]] },
  { titulo: "Pintor", gn: "pin", campos: [["Pintura", "pintura"]] },
];
export const val = (f: Ficha, k: string) => ((f as unknown as Record<string, unknown>)[k] as string) || "";

/* ---------- scripts sueltos (pdf.js y generador de QR), copiados en /public/vendor ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type W = any;
const cargados: Record<string, Promise<void>> = {};
function cargarScript(src: string, global: string): Promise<void> {
  const w = window as W;
  if (w[global]) return Promise.resolve();
  return (cargados[src] ??= new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = src; s.onload = () => ok(); s.onerror = () => { delete cargados[src]; ko(new Error("No se pudo cargar " + src)); };
    document.head.appendChild(s);
  }));
}

/* ---------- plano → imagen ---------- */
export async function renderizarPlano(url: string, mime: string | null, pagina: number): Promise<{ canvas: HTMLCanvasElement; paginas: number }> {
  if (mime && mime.startsWith("image/")) {
    const img = new Image(); img.crossOrigin = "anonymous";
    await new Promise<void>((ok, ko) => { img.onload = () => ok(); img.onerror = () => ko(new Error("No se pudo abrir la imagen")); img.src = url; });
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0); return { canvas: c, paginas: 1 };
  }
  await cargarScript("/vendor/pdfjs/pdf.min.js", "pdfjsLib");
  const lib = (window as W).pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.js";
  const pdf = await lib.getDocument({ url }).promise;
  const pg = await pdf.getPage(Math.min(Math.max(1, pagina), pdf.numPages));
  const v1 = pg.getViewport({ scale: 1 });
  const escala = Math.min(4200 / Math.max(v1.width, v1.height), 6);
  const vp = pg.getViewport({ scale: escala });
  const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  await pg.render({ canvasContext: g, viewport: vp }).promise;
  return { canvas: c, paginas: pdf.numPages };
}
export function imagenParaIA(c: HTMLCanvasElement, max = 1800): string {
  const k = Math.min(1, max / Math.max(c.width, c.height));
  const o = document.createElement("canvas"); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
  const g = o.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL("image/jpeg", 0.85);
}
export function recortar(c: HTMLCanvasElement, bbox: number[], maxW = 1600): Promise<Blob> {
  const [a, b, d, e] = bbox.map((n) => Math.min(1, Math.max(0, Number(n) || 0)));
  const mx = 0.006;
  const x0 = Math.max(0, Math.min(a, d) - mx), x1 = Math.min(1, Math.max(a, d) + mx);
  const y0 = Math.max(0, Math.min(b, e) - mx), y1 = Math.min(1, Math.max(b, e) + mx);
  const sw = Math.max(10, Math.round((x1 - x0) * c.width)), sh = Math.max(10, Math.round((y1 - y0) * c.height));
  const k = Math.min(1, maxW / sw);
  const o = document.createElement("canvas"); o.width = Math.round(sw * k); o.height = Math.round(sh * k);
  const g = o.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height);
  g.drawImage(c, Math.round(x0 * c.width), Math.round(y0 * c.height), sw, sh, 0, 0, o.width, o.height);
  return new Promise((ok, ko) => o.toBlob((bl) => (bl ? ok(bl) : ko(new Error("recorte"))), "image/jpeg", 0.88));
}

/* ---------- QR ---------- */
export async function qrCanvas(texto: string, px: number): Promise<HTMLCanvasElement> {
  await cargarScript("/vendor/qrcode.js", "qrcode");
  const q = (window as W).qrcode(0, "M"); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 4, c = document.createElement("canvas"); c.width = c.height = px;
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, px, px); g.fillStyle = "#000";
  const w = px / (n + 2 * m);
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(Math.floor((k + m) * w), Math.floor((r + m) * w), Math.ceil(w), Math.ceil(w));
  return c;
}

/* ---------- PDFs ---------- */
export async function entregar(pdf: jsPDF, nombre: string) {
  const blob = pdf.output("blob");
  try {
    const f = new File([blob], nombre, { type: "application/pdf" });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (/iPad|iPhone|Android/.test(navigator.userAgent) && nav.canShare && nav.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nombre }); return; }
  } catch (e) { if ((e as Error)?.name === "AbortError") return; }
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const limpio = (s: string) => s.replace(/[^\p{L}\p{N} ._-]/gu, "").trim();

export async function pdfQr(f: Ficha, url: string) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(30);
  pdf.splitTextToSize(f.nombre, 180).slice(0, 2).forEach((l: string, i: number) => pdf.text(l, 105, 30 + i * 12, { align: "center" }));
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(15); pdf.text([f.obra, f.nivel].filter(Boolean).join(" · "), 105, 56, { align: "center" });
  const c = await qrCanvas(url, 1000); pdf.addImage(c.toDataURL("image/png"), "PNG", 25, 70, 160, 160);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.text("Escaneá para ver el detalle", 105, 248, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(12); pdf.text("Planos, cortes, materiales y medidas de este local", 105, 257, { align: "center" });
  await entregar(pdf, limpio(`QR ${f.nombre}`) + ".pdf");
}

async function dataUrl(u: string): Promise<{ d: string; w: number; h: number }> {
  const bl = await (await fetch(u)).blob();
  const d = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(bl); });
  const dim = await new Promise<{ w: number; h: number }>((ok) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => ok({ w: 4, h: 3 }); i.src = d; });
  return { d, ...dim };
}
export async function pdfFicha(f: Ficha, url: string) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 15, CW = W - 2 * M; let y = M;
  const nueva = () => { pdf.addPage(); y = M; };
  const hay = (h: number) => { if (y + h > H - M) nueva(); };
  const titulo = (t: string, sz = 12) => { hay(12); pdf.setFont("helvetica", "bold"); pdf.setFontSize(sz); pdf.setTextColor(20); pdf.text(t, M, y + 4); y += sz > 12 ? 9 : 7; };
  const parr = (t: string, color: [number, number, number] = [40, 40, 40]) => { pdf.setFont("helvetica", "normal"); pdf.setFontSize(10.5); pdf.setTextColor(...color); for (const l of pdf.splitTextToSize(t, CW) as string[]) { hay(5.5); pdf.text(l, M, y + 4); y += 5.5; } y += 2; };
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.setTextColor(20);
  (pdf.splitTextToSize(f.nombre, CW - 30) as string[]).forEach((l) => { pdf.text(l, M, y + 6); y += 9; });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(11); pdf.setTextColor(90);
  pdf.text([f.obra, f.nivel, f.m2 ? f.m2 + " m²" : ""].filter(Boolean).join(" · "), M, y + 4); y += 12;
  const qc = await qrCanvas(url, 500); pdf.addImage(qc.toDataURL("image/png"), "PNG", W - M - 26, M - 2, 26, 26);
  if (f.desc) parr(f.desc);
  if ((f.pendientes || []).length) { titulo("A definir / consultar"); (f.pendientes || []).forEach((p) => parr("• " + p, [170, 30, 30])); }
  for (const g of GREMIOS) {
    const filas = g.campos.filter(([, k]) => val(f, k)), nota = (f.gn || {})[g.gn];
    if (!filas.length && !nota) continue;
    titulo(g.titulo);
    filas.forEach(([t, k]) => parr(`${t}: ${val(f, k)}`));
    if (nota) parr(nota);
  }
  if (f.notas) { titulo("Notas"); parr(f.notas); }
  for (const v of f.vistas || []) {
    nueva(); titulo(v.titulo, 15);
    let ih = 0;
    if (v.img) {
      try {
        const im = await dataUrl(v.img); const maxH = 175; let w = CW, h = (w * im.h) / im.w; if (h > maxH) { h = maxH; w = (h * im.w) / im.h; }
        pdf.addImage(im.d, "JPEG", M, y, w, h); ih = h + 4;
      } catch { /* sin imagen */ }
    }
    y += ih; if (v.descripcion) parr(v.descripcion);
  }
  nueva(); titulo("Escaneá el QR", 16); parr("Ves esta ficha en el celular con todo el detalle, ordenada por gremio, con las imágenes de cada corte y un botón para enviar a cada oficial su parte.");
  const q2 = await qrCanvas(url, 900); pdf.addImage(q2.toDataURL("image/png"), "PNG", (W - 120) / 2, y + 6, 120, 120);
  await entregar(pdf, limpio(`Ficha ${f.nombre}`) + ".pdf");
}
