"use client";

import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-graphite-950">
      <header className="bar sticky top-0 z-30 h-14 box-content pt-[env(safe-area-inset-top)] border-b border-graphite-700 grid grid-cols-[1fr_auto_1fr] items-center px-4">
        <div className="flex items-center gap-2.5">
          <img src="/livella/icon-192.png" alt="Livella" width={30} height={30} className="rounded-lg" />
          <span className="font-display text-[12px] tracking-[0.16em] uppercase text-blueprint-500">Livella</span>
        </div>
        <span className="font-display text-2xl text-graphite-100">CheckStudio</span>
        <span />
      </header>
      <div className="max-w-6xl mx-auto pb-28">{children}</div>
      <Sidebar />
    </div>
  );
}
