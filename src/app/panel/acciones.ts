"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { avisarCambio } from "@/lib/avisos";
import { anotarError } from "@/lib/errores-servidor";
import { vencerPreferencia } from "@/lib/mercadopago";
import { adminOError, veDemo } from "@/lib/panel";
import { confirmarPago } from "@/lib/pedidos";
import { personalActual, supabaseDeServicioObligatorio, supabaseDeSesion } from "@/lib/supabase/servidor";
import { ESTADOS, PAGO_SIMULADO, type EstadoPedido } from "@/lib/tipos";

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
  const { data: p } = await sb.from("pedidos").select("estado, mp_preference_id").eq("id", pedidoId).eq("es_demo", veDemo(persona)).maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  if (!SIGUIENTES[p.estado as EstadoPedido].includes(nuevo)) return { error: "Ese cambio no corresponde. Recarga el panel." };

  // Antes de cancelar uno sin pagar se le pregunta a Mercado Pago: puede haber entrado el pago recién.
  if (p.estado === "pendiente_pago") {
    try {
      if ((await confirmarPago(pedidoId)) === "pagado") {
        revalidatePath("/panel");
        return { error: "Este pedido se acaba de pagar: no se canceló." };
      }
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "panel/cancelar/revisar-pago", error: e, usuarioId: persona.user_id });
    }
  }

  const { data: movido, error } = await sb
    .from("pedidos")
    .update({ estado: nuevo, actualizado: new Date().toISOString() })
    .eq("id", pedidoId)
    .eq("estado", p.estado)
    .select("id")
    .maybeSingle();
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/cambiarEstado", error, usuarioId: persona.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  if (!movido) {
    // Cambió entre que se leyó y se guardó (entró el pago, u otra persona lo movió): no se toca nada más.
    revalidatePath("/panel");
    return { error: "Este pedido cambió recién. Mira su estado nuevo antes de seguir." };
  }
  if (nuevo === "cancelado") {
    if (p.estado === "pendiente_pago" && p.mp_preference_id && p.mp_preference_id !== PAGO_SIMULADO) {
      // Si no se pudo cerrar el enlace y alguien paga igual, queda en "pagos por revisar".
      await vencerPreferencia(p.mp_preference_id).catch((e) => anotarError({ origen: "servidor", donde: "panel/cancelar/vencer-pago", error: e, usuarioId: persona.user_id }));
    }
    const { error: e2 } = await sb.rpc("devolver_insumos", { p_pedido: pedidoId });
    if (e2) await anotarError({ origen: "servidor", donde: "panel/devolverInsumos", error: e2, usuarioId: persona.user_id });
    updateTag("carta");
  }
  // Después de responder: el panel no espera a los avisos. Uno que nunca se pagó se cancela en silencio.
  if (p.estado !== "pendiente_pago") after(() => avisarCambio(pedidoId, nuevo));
  revalidatePath("/panel");
  return {};
}

export async function resolverPago(clave: string): Promise<{ error?: string }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const sb = supabaseDeServicioObligatorio();
  const { data: suyo } = await sb.from("pagos_por_revisar").select("pedidos!inner(es_demo)").eq("clave", String(clave)).eq("pedidos.es_demo", veDemo(a)).maybeSingle();
  if (!suyo) return { error: "Ese pago ya no está en la lista. Recarga el panel." };
  const { error } = await sb
    .from("pagos_por_revisar")
    .update({ resuelto: true, resuelto_por: a.user_id, resuelto_en: new Date().toISOString() })
    .eq("clave", String(clave));
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/resolverPago", error, usuarioId: a.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath("/panel");
  return {};
}

/** Borra todas las compras con pago simulado. Nunca toca un pedido con pago de verdad. */
export async function borrarPruebas(): Promise<{ error?: string }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const { error } = await supabaseDeServicioObligatorio().from("pedidos").delete().eq("mp_preference_id", PAGO_SIMULADO).eq("es_demo", veDemo(a));
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/borrarPruebas", error, usuarioId: a.user_id });
    return { error: "No se pudieron borrar. Prueba de nuevo." };
  }
  revalidatePath("/panel");
  return {};
}

export async function salir() {
  const sb = await supabaseDeSesion();
  await sb.auth.signOut();
}
