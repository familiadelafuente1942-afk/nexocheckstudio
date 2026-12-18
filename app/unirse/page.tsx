"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function Unirse() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const org = params.get("o");
    if (!org) { setError("El link de invitación no es válido."); return; }
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(`/unirse?o=${org}`)}`);
        return;
      }
      const { error: e } = await supabase
        .from("organization_members")
        .insert({ organization_id: org, profile_id: user.id, role: "PROJECT_MANAGER" });
      // Si ya era miembro, también está bien.
      if (e && !/duplicate|unique/i.test(e.message)) {
        setError("No se pudo unir al equipo. Pedí un link nuevo.");
        return;
      }
      router.replace("/dashboard");
    })();
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <p className="text-graphite-200 text-sm">{error ?? "Entrando al equipo..."}</p>
    </main>
  );
}

export default function UnirsePage() {
  return (
    <Suspense>
      <Unirse />
    </Suspense>
  );
}
