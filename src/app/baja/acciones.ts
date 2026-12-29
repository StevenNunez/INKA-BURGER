"use server";

import { bajaValida } from "@/lib/campana";
import { anotarError } from "@/lib/errores-servidor";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

export async function darDeBaja(email: string, token: string): Promise<{ error?: string }> {
  if (!bajaValida(String(email), String(token))) return { error: "Este enlace no es válido." };
  const { error } = await supabaseDeServicioObligatorio().from("bajas_publicidad").upsert([{ email: email.toLowerCase(), creado_en: new Date().toISOString() }], { onConflict: "email" });
  if (!error) return {};
  await anotarError({ origen: "servidor", donde: "baja", error });
  return { error: "No se pudo guardar. Prueba de nuevo." };
}
