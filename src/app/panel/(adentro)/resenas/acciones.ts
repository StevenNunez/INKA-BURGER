"use server";

import { revalidatePath } from "next/cache";
import { anotarError } from "@/lib/errores-servidor";
import { veDemo } from "@/lib/panel";
import { personalActual, supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

export async function resenaVista(pedidoId: string): Promise<{ error?: string }> {
  const persona = await personalActual();
  if (!persona) return { error: "Tu sesión expiró. Vuelve a entrar." };
  const sb = supabaseDeServicioObligatorio();
  const { data: suya } = await sb.from("resenas").select("pedido_id, pedidos!inner(es_demo)").eq("pedido_id", String(pedidoId)).eq("pedidos.es_demo", veDemo(persona)).maybeSingle();
  if (!suya) return { error: "Esa reseña ya no está." };
  const { error } = await sb.from("resenas").update({ vista: true }).eq("pedido_id", String(pedidoId));
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/resenas/vista", error, usuarioId: persona.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath("/panel", "layout");
  return {};
}
