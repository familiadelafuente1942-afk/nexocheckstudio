"use client";

import { useState } from "react";
import { Send, Loader2 } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

export default function AsistenteChat({ projects }: { projects: { id: string; name: string }[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function enviar() {
    const text = input.trim();
    if (!text || !projectId || loading) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, messages: next }),
      });
      const data = await res.json();
      setMessages([...next, { role: "assistant", content: res.ok ? data.reply : "No pude responder. Probá de nuevo." }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "No pude responder. Probá de nuevo." }]);
    }
    setLoading(false);
  }

  if (projects.length === 0) return <p className="p-6 text-graphite-300 text-sm">Primero creá una obra.</p>;

  return (
    <div className="p-6 max-w-3xl space-y-4">
      <select
        value={projectId}
        onChange={(e) => { setProjectId(e.target.value); setMessages([]); }}
        className="bg-graphite-900 border border-graphite-700 text-graphite-100 text-sm rounded-md px-3 py-2"
      >
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      <div className="space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`rounded-lg p-3.5 text-sm whitespace-pre-wrap ${m.role === "user" ? "bg-graphite-800 text-graphite-100" : "bg-graphite-900 border border-graphite-700 text-graphite-200"}`}>
            {m.content}
          </div>
        ))}
        {loading && <Loader2 className="w-4 h-4 animate-spin text-graphite-400" />}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") enviar(); }}
          placeholder="Preguntá sobre esta obra"
          className="flex-1 bg-graphite-900 border border-graphite-700 text-graphite-100 text-sm rounded-md px-3 py-2"
        />
        <button onClick={enviar} disabled={loading || !input.trim()} className="bg-blueprint-500 hover:bg-blueprint-400 disabled:opacity-50 text-graphite-950 px-3 rounded-md">
          <Send className="w-4 h-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
