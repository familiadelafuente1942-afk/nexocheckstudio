import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import FichaPublica from "@/components/FichaPublica";
import type { Ficha } from "@/lib/fichaqr";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ficha del local", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: { token: string } }) {
  const supabase = createClient();
  const { data } = await supabase.rpc("ficha_publica", { p_token: params.token });
  if (!data) {
    return <p style={{ padding: "40px 20px", textAlign: "center", fontSize: 18 }}>Este código ya no es válido. Pedí uno nuevo.</p>;
  }
  return <FichaPublica f={data as Ficha} />;
}
