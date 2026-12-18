"use client";

import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-graphite-950">
      <div className="h-14 flex items-center justify-center gap-2.5 border-b border-graphite-700 bg-graphite-900 sticky top-0 z-30">
        <img src="/livella/icon-192.png" alt="Livella" width={28} height={28} className="rounded-lg shadow-lg" />
        <span className="font-display text-sm tracking-wide text-graphite-100">LIVELLACHECKSTUDIO</span>
      </div>
      <div className="max-w-6xl mx-auto pb-28">{children}</div>
      <Sidebar />
    </div>
  );
}
