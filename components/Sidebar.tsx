"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard, FileStack, Boxes, ShieldAlert, ListChecks, Package, Calculator,
  FileCheck2, GitCompareArrows, FileQuestion, Bot, FileBarChart, BookMarked, Users,
  Settings, LogOut, X, Image as ImageIcon, Sun, Moon,
} from "lucide-react";

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void; }) {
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

  const NAV_ITEMS: { label: string; href: string; icon: typeof LayoutDashboard; active: boolean; etapa?: string }[] = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, active: true },
    { label: "Planos", href: "/planos", icon: FileStack, active: true },
    { label: "Modelo BIM", href: "/bim", icon: Boxes, active: false, etapa: "5" },
    { label: "Interferencias", href: "/interferencias", icon: ShieldAlert, active: true },
    { label: "Hallazgos", href: `${base}#hallazgos`, icon: ListChecks, active: true },
    { label: "Materiales", href: `${base}#computo`, icon: Package, active: true },
    { label: "Cómputo", href: `${base}#computo`, icon: Calculator, active: true },
    { label: "Documentación", href: `${base}#documentos`, icon: FileCheck2, active: true },
    { label: "Renders", href: `${base}#renders`, icon: ImageIcon, active: true },
    { label: "Comparador", href: `${base}#documentos`, icon: GitCompareArrows, active: true },
    { label: "RFIs", href: `${base}#rfis`, icon: FileQuestion, active: true },
    { label: "Asistente IA", href: "/asistente", icon: Bot, active: true },
    { label: "Informes", href: "/informes", icon: FileBarChart, active: true },
    { label: "Biblioteca Técnica", href: "/biblioteca", icon: BookMarked, active: false, etapa: "próx." },
    { label: "Equipo", href: "/equipo", icon: Users, active: true },
    { label: "Configuración", href: "/configuracion", icon: Settings, active: true },
  ];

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

  return (
    <>
      {mobileOpen && <div onClick={onClose} className="fixed inset-0 bg-black/60 z-40 md:hidden" />}
      <aside className={`w-60 shrink-0 h-screen bg-graphite-900 border-r border-graphite-700 flex flex-col fixed md:sticky top-0 z-50 transition-transform duration-200 ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}>
        <div className="h-16 flex items-center justify-between gap-2 px-5 border-b border-graphite-700">
          <div className="flex items-center gap-2">
            <img src="/livella/icon-192.png" alt="Livella" width={28} height={28} className="rounded-lg shadow-lg" />
            <span className="font-display text-sm tracking-tight text-graphite-100">LIVELLACHECKSTUDIO</span>
          </div>
          <button onClick={onClose} className="md:hidden text-graphite-400 p-1">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isCurrent = pathname === item.href.split("#")[0] && !item.href.includes("#");
            return (
              <Link key={item.label} href={item.active ? item.href : "#"} onClick={onClose} aria-disabled={!item.active}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${isCurrent ? "bg-graphite-800 text-graphite-100" : item.active ? "text-graphite-300 hover:bg-graphite-800 hover:text-graphite-100" : "text-graphite-500 cursor-default"}`}>
                <span className="ico-glass"><Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} /></span>
                <span className="truncate">{item.label}</span>
                {!item.active && item.etapa && <span className="ml-auto text-[10px] font-mono text-graphite-600">ETAPA {item.etapa}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-graphite-700">
          <button onClick={cambiarTema} className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-graphite-400 hover:bg-graphite-800 hover:text-graphite-100 w-full transition-colors">
            <span className="ico-glass">{claro ? <Moon className="w-4 h-4" strokeWidth={1.5} /> : <Sun className="w-4 h-4" strokeWidth={1.5} />}</span> {claro ? "Modo oscuro" : "Modo claro"}
          </button>
          <button onClick={handleLogout} className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm text-graphite-400 hover:bg-graphite-800 hover:text-graphite-100 w-full transition-colors">
            <span className="ico-glass"><LogOut className="w-4 h-4" strokeWidth={1.5} /></span> Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  );
}
