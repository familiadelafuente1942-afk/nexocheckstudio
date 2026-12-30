"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard, FileStack, Boxes, ShieldAlert, ListChecks, Package, Calculator,
  FileCheck2, GitCompareArrows, FileQuestion, Bot, FileBarChart, BookMarked, Users,
  Settings, LogOut, X, Image as ImageIcon, Sun, Moon, MoreHorizontal, QrCode,
} from "lucide-react";

type Item = { label: string; href: string; icon: typeof LayoutDashboard };

// Barra de navegación abajo, como en las demás apps de Livella.
export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const projectMatch = pathname.match(/^\/proyectos\/([^/]+)$/);
  const projectIdActual = projectMatch ? projectMatch[1] : null;

  // Fuera de una obra, los atajos a secciones de obra llevan a la última obra trabajada.
  const [ultimaObra, setUltimaObra] = useState<string | null>(null);
  useEffect(() => {
    if (projectIdActual) return;
    supabase
      .from("projects")
      .select("id")
      .order("updated_at", { ascending: false })
      .limit(1)
      .then(({ data }) => setUltimaObra(data?.[0]?.id ?? null));
  }, [projectIdActual]);
  const projectId = projectIdActual ?? ultimaObra;
  const base = projectId ? `/proyectos/${projectId}` : "/proyectos/nuevo";

  const [mas, setMas] = useState(false);
  const [claro, setClaro] = useState(false);
  useEffect(() => {
    setClaro(document.documentElement.getAttribute("data-tema") === "claro");
  }, []);
  function cambiarTema() {
    const nuevo = claro ? "oscuro" : "claro";
    document.documentElement.setAttribute("data-tema", nuevo);
    try { localStorage.setItem("lcs_tema", nuevo); } catch {}
    setClaro(!claro);
  }
  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const PRINCIPALES: Item[] = [
    { label: "Inicio", href: "/dashboard", icon: LayoutDashboard },
    { label: "Planos", href: "/planos", icon: FileStack },
    { label: "Fichas QR", href: "/fichas", icon: QrCode },
    { label: "Hallazgos", href: `${base}#hallazgos`, icon: ListChecks },
    { label: "Asistente", href: "/asistente", icon: Bot },
  ];
  const MAS: Item[] = [
    { label: "Modelo BIM", href: "/bim", icon: Boxes },
    { label: "Interferencias", href: "/interferencias", icon: ShieldAlert },
    { label: "Materiales", href: `${base}#computo`, icon: Package },
    { label: "Cómputo", href: `${base}#computo`, icon: Calculator },
    { label: "Documentación", href: `${base}#documentos`, icon: FileCheck2 },
    { label: "Renders", href: `${base}#renders`, icon: ImageIcon },
    { label: "Comparador", href: `${base}#documentos`, icon: GitCompareArrows },
    { label: "RFIs", href: `${base}#rfis`, icon: FileQuestion },
    { label: "Informes", href: "/informes", icon: FileBarChart },
    { label: "Biblioteca Técnica", href: "/biblioteca", icon: BookMarked },
    { label: "Equipo", href: "/equipo", icon: Users },
    { label: "Configuración", href: "/configuracion", icon: Settings },
  ];
  const actual = (href: string) => !href.includes("#") && pathname === href;

  return (
    <>
      {mas && (
        <div className="fixed inset-0 z-40" onClick={() => setMas(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-1/2 -translate-x-1/2 bottom-24 w-[min(94vw,560px)] max-h-[70vh] overflow-y-auto bg-graphite-900 border border-graphite-700 rounded-lg p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="font-display text-sm text-graphite-100">Más</p>
              <button onClick={() => setMas(false)} className="text-graphite-300 p-1"><X className="w-4 h-4" strokeWidth={1.5} /></button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {MAS.map((it) => {
                const Icon = it.icon;
                return (
                  <Link key={it.label} href={it.href} onClick={() => setMas(false)} className="flex flex-col items-center gap-1.5 py-2 text-center">
                    <span className="inline-flex text-graphite-100"><Icon className="w-5 h-5" strokeWidth={1.5} /></span>
                    <span className="text-[11px] text-graphite-100 leading-tight">{it.label}</span>
                  </Link>
                );
              })}
              <button onClick={cambiarTema} className="flex flex-col items-center gap-1.5 py-2 text-center">
                <span className="inline-flex text-graphite-100">{claro ? <Moon className="w-5 h-5" strokeWidth={1.5} /> : <Sun className="w-5 h-5" strokeWidth={1.5} />}</span>
                <span className="text-[11px] text-graphite-100 leading-tight">{claro ? "Modo oscuro" : "Modo claro"}</span>
              </button>
              <button onClick={handleLogout} className="flex flex-col items-center gap-1.5 py-2 text-center">
                <span className="inline-flex text-graphite-100"><LogOut className="w-5 h-5" strokeWidth={1.5} /></span>
                <span className="text-[11px] text-graphite-100 leading-tight">Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-3 left-0 right-0 z-50 flex justify-center pointer-events-none" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="nav-bottom pointer-events-auto">
          {PRINCIPALES.map((it) => {
            const Icon = it.icon;
            const on = actual(it.href);
            return (
              <Link key={it.label} href={it.href} className={`nav-item ${on ? "on" : ""}`}>
                <span className="inline-flex"><Icon className="w-[22px] h-[22px]" strokeWidth={1.5} /></span>
                <span>{it.label}</span>
              </Link>
            );
          })}
          <button onClick={() => setMas(!mas)} className={`nav-item ${mas ? "on" : ""}`}>
            <span className="inline-flex"><MoreHorizontal className="w-[22px] h-[22px]" strokeWidth={1.5} /></span>
            <span>Más</span>
          </button>
        </div>
      </nav>
    </>
  );
}
