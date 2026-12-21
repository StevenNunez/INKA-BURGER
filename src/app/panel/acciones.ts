"use server";

import { revalidatePath, updateTag } from "next/cache";
import { anotarError } from "@/lib/errores-servidor";
import { personalActual, supabaseDeServicioObligatorio, supabaseDeSesion } from "@/lib/supabase/servidor";
import { ESTADOS, type EstadoPedido } from "@/lib/tipos";

/** Qué estados puede tomar un pedido desde cada uno (el pago lo marca solo Mercado Pago). */
const SIGUIENTES: Record<EstadoPedido, EstadoPedido[]> = {
  pendiente_pago: ["cancelado"],
  pagado: ["en_preparacion", "cancelado"],
  en_preparacion: ["listo", "en_camino", "cancelado"],
  listo: ["entregado", "en_camino"],
  en_camino: ["entregado"],
  entregado: [],
  cancelado: [],
};

export async function cambiarEstado(pedidoId: string, nuevo: EstadoPedido): Promise<{ error?: string }> {
  const persona = await personalActual();
  if (!persona) return { error: "Tu sesión expiró. Vuelve a entrar." };
  if (!ESTADOS.includes(nuevo)) return { error: "Estado no válido." };

  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("estado").eq("id", pedidoId).maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  if (!SIGUIENTES[p.estado as EstadoPedido].includes(nuevo)) return { error: "Ese cambio no corresponde. Recarga el panel." };

  const { error } = await sb
    .from("pedidos")
    .update({ estado: nuevo, actualizado: new Date().toISOString() })
    .eq("id", pedidoId)
    .eq("estado", p.estado);
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/cambiarEstado", error, usuarioId: persona.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  if (nuevo === "cancelado") {
    const { error: e2 } = await sb.rpc("devolver_insumos", { p_pedido: pedidoId });
    if (e2) await anotarError({ origen: "servidor", donde: "panel/devolverInsumos", error: e2, usuarioId: persona.user_id });
    updateTag("carta");
  }
  revalidatePath("/panel");
  return {};
}

export async function salir() {
  const sb = await supabaseDeSesion();
  await sb.auth.signOut();
}
