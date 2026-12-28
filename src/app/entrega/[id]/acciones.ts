"use server";

import { revalidatePath } from "next/cache";
import { moverEstado } from "@/lib/estados";
import { entregaValida } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";

/** Desde el QR solo se puede avanzar el despacho: sale, y se entrega. Nada más. */
const DESDE: Record<"en_camino" | "entregado", EstadoPedido[]> = { en_camino: ["en_preparacion", "listo"], entregado: ["en_camino"] };

export async function avanzar(id: string, token: string, nuevo: "en_camino" | "entregado"): Promise<{ error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(String(id)) || !entregaValida(String(id), String(token)) || !Object.hasOwn(DESDE, nuevo)) return { error: "Ese código no es válido. Pide ayuda en el local." };
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("estado").eq("id", id).maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  const estado = p.estado as EstadoPedido;
  if (estado !== nuevo) {
    if (!DESDE[nuevo].includes(estado)) return { error: "Este pedido cambió. Recarga la página para ver en qué está." };
    if ((await moverEstado(id, estado, nuevo)) !== "movido") return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath(`/entrega/${id}`);
  return {};
}
