"use client";

import { GREMIOS, val, type Ficha } from "@/lib/fichaqr";

const COLOR = ["#1E8E5A", "#6A5ACD", "#D98E04", "#1E78C2", "#8B5A2B", "#C62828"];

function texto(f: Ficha, i: number) {
  const g = GREMIOS[i];
  const r = [`${f.nombre}${f.obra ? " — " + f.obra : ""}`];
  g.campos.forEach(([t, k]) => { if (val(f, k)) r.push(`${t}: ${val(f, k)}`); });
  if ((f.gn || {})[g.gn]) r.push(`Nota: ${(f.gn || {})[g.gn]}`);
  return `${g.titulo}\n${r.join("\n")}`;
}
async function enviar(t: string) {
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
  if (nav.share) { try { await nav.share({ text: t }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; } }
  window.location.href = "https://wa.me/?text=" + encodeURIComponent(t);
}

export default function FichaPublica({ f }: { f: Ficha }) {
  return (
    <div className="fp">
      <style>{`
        .fp{--bg:#f4f1ec;--card:#fff;--tx:#1b1b1b;--mu:#6b6b6b;--bd:#ddd6ca;min-height:100vh;background:var(--bg);color:var(--tx);font-family:var(--font-livella),Georgia,serif;font-size:18px;line-height:1.4;padding-bottom:40px}
        @media (prefers-color-scheme:dark){.fp{--bg:#121212;--card:#1d1d1d;--tx:#f2f2f2;--mu:#a8a8a8;--bd:#333}}
        .fp header{padding:18px 16px 10px}.fp .ob{color:var(--mu);font-size:14px;margin:0}.fp h1{font-size:28px;margin:2px 0 4px}.fp .meta{color:var(--mu);font-size:15px}
        .fp .sec{background:var(--card);border:1px solid var(--bd);border-left:6px solid #b8893a;border-radius:12px;margin:12px;padding:12px 14px}
        .fp .sec h2{font-size:20px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center;gap:8px}
        .fp dt{color:var(--mu);font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin-top:8px}.fp dd{margin:0;white-space:pre-wrap;font-size:19px}
        .fp button{font:inherit;font-size:14px;padding:6px 10px;border-radius:8px;border:1px solid var(--bd);background:transparent;color:var(--tx)}
        .fp img{max-width:100%;border-radius:8px;border:1px solid var(--bd);margin-top:6px;background:#fff}
        .fp h3{margin:16px 0 2px;font-size:18px}.fp .pend{border-left-color:#C62828}
      `}</style>
      <header>
        <p className="ob">{f.obra}</p>
        <h1>{f.nombre}</h1>
        <div className="meta">{[f.nivel, f.m2 ? f.m2 + " m²" : ""].filter(Boolean).join(" · ")}</div>
        {f.desc && <p>{f.desc}</p>}
      </header>
      {(f.pendientes || []).length > 0 && (
        <section className="sec pend"><h2><span>A definir / consultar</span></h2>
          <dl>{(f.pendientes || []).map((p, i) => <dd key={i}>• {p}</dd>)}</dl></section>
      )}
      {GREMIOS.map((g, i) => {
        const filas = g.campos.filter(([, k]) => val(f, k)), nota = (f.gn || {})[g.gn];
        if (!filas.length && !nota) return null;
        return (
          <section className="sec" key={g.gn} style={{ borderLeftColor: COLOR[i] }}>
            <h2><span>{g.titulo}</span><button onClick={() => enviar(texto(f, i))}>Enviar</button></h2>
            <dl>
              {filas.map(([t, k]) => <div key={k}><dt>{t}</dt><dd>{val(f, k)}</dd></div>)}
              {nota && <div><dt>Nota</dt><dd>{nota}</dd></div>}
            </dl>
          </section>
        );
      })}
      {(f.vistas || []).length > 0 && (
        <section className="sec"><h2><span>Plano, cortes y vistas</span></h2>
          {f.vistas.map((v, i) => (
            <div key={i}>
              <h3>{v.titulo}</h3>
              {v.descripcion && <dd>{v.descripcion}</dd>}
              {v.img && <a href={v.img} target="_blank" rel="noopener noreferrer"><img src={v.img} alt={v.titulo} /></a>}
            </div>
          ))}
          {f.planoPdf && <p><a href={f.planoPdf} target="_blank" rel="noopener noreferrer">Abrir el plano completo (PDF)</a></p>}
        </section>
      )}
      {f.notas && <section className="sec"><h2><span>Notas</span></h2><dd>{f.notas}</dd></section>}
    </div>
  );
}
