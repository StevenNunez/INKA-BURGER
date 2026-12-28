"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { moverEstado } from "@/lib/estados";
import { anotarError } from "@/lib/errores-servidor";
import { vencerPreferencia } from "@/lib/mercadopago";
import { adminOError, veDemo } from "@/lib/panel";
import { confirmarPago, confirmarTransferencia, devolverPlata } from "@/lib/pedidos";
import { avisarCuentas } from "@/lib/avisos";
import { pesos } from "@/lib/dinero";
import { ofrecer } from "@/lib/reparto";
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

export async function cambiarEstado(pedidoId: string, nuevo: EstadoPedido): Promise<{ error?: string; aviso?: string }> {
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

  const r = await moverEstado(pedidoId, p.estado as EstadoPedido, nuevo);
  if (r === "error") return { error: "No se pudo guardar. Prueba de nuevo." };
  if (r === "cambio") {
    revalidatePath("/panel");
    return { error: "Este pedido cambió recién. Mira su estado nuevo antes de seguir." };
  }
  let aviso: string | undefined;
  if (nuevo === "cancelado") {
    if (p.estado === "pendiente_pago" && p.mp_preference_id && p.mp_preference_id !== PAGO_SIMULADO) {
      // Si no se pudo cerrar el enlace y alguien paga igual, queda en "pagos por revisar".
      await vencerPreferencia(p.mp_preference_id).catch((e) => anotarError({ origen: "servidor", donde: "panel/cancelar/vencer-pago", error: e, usuarioId: persona.user_id }));
    }
    const { error: e2 } = await sb.rpc("devolver_insumos", { p_pedido: pedidoId });
    if (e2) await anotarError({ origen: "servidor", donde: "panel/devolverInsumos", error: e2, usuarioId: persona.user_id });
    updateTag("carta");
    if (p.estado !== "pendiente_pago") {
      const plata = await devolverPlata(pedidoId);
      if (plata === "devuelto") aviso = "Pedido cancelado. Mercado Pago ya está devolviendo la plata.";
      if (plata === "a-mano") aviso = "Pedido cancelado. Falta devolver la plata a mano: quedó arriba, en pagos por revisar.";
    }
  }
  revalidatePath("/panel");
  return { aviso };
}

type Resultado = { error?: string };
const SIN_SESION = "Tu sesión expiró. Vuelve a entrar.";

/** La plata de una transferencia ya está en la cuenta: el pedido queda pagado y entra a la plancha. */
export async function confirmarLlegada(pedidoId: string): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: SIN_SESION };
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("total, estado").eq("id", pedidoId).eq("es_demo", veDemo(persona)).eq("medio_pago", "transferencia").maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  if (p.estado !== "pendiente_pago") return { error: "Ese pedido ya no espera pago. Recarga el panel." };
  await confirmarTransferencia(pedidoId, p.total);
  revalidatePath("/panel");
  return {};
}

/**
 * Una estación pide imprimir: solo una lo consigue, aunque haya dos computadores con el panel abierto.
 * Si la hoja no alcanzó a cargar, lo suelta para volver a intentar.
 */
export async function tomarImpresion(pedidoId: string, soltar = false): Promise<{ mio: boolean }> {
  const persona = await personalActual();
  if (!persona) return { mio: false };
  const q = supabaseDeServicioObligatorio()
    .from("pedidos")
    .update({ impreso_en: soltar ? null : new Date().toISOString() })
    .eq("id", pedidoId)
    .eq("es_demo", veDemo(persona));
  const { data, error } = await (soltar ? q : q.is("impreso_en", null)).select("id").maybeSingle();
  if (error) await anotarError({ origen: "servidor", donde: "panel/imprimir", error, usuarioId: persona.user_id });
  return { mio: !!data };
}

export async function ponerBolsas(pedidoId: string, bolsas: number): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: SIN_SESION };
  if (!Number.isInteger(bolsas) || bolsas < 1 || bolsas > 9) return { error: "De 1 a 9 bolsas." };
  const { error } = await supabaseDeServicioObligatorio().from("pedidos").update({ bolsas }).eq("id", pedidoId).eq("es_demo", veDemo(persona));
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/bolsas", error, usuarioId: persona.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath("/panel");
  return {};
}

/** Quién lo lleva. Lo que se le paga queda fijo aquí: si después cambia la tarifa, lo ya repartido no se mueve. */
export async function asignarRepartidor(pedidoId: string, repartidorId: string | null): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: SIN_SESION };
  const sb = supabaseDeServicioObligatorio();
  const demo = veDemo(persona);
  const { data: p } = await sb.from("pedidos").select("numero, estado, repartidor_pagado_en, zonas_despacho(pago_repartidor)").eq("id", pedidoId).eq("es_demo", demo).maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  if (p.repartidor_pagado_en) return { error: "Ese despacho ya se le pagó al repartidor." };
  let cuenta: string | null = null;
  if (repartidorId) {
    const { data: r } = await sb.from("repartidores").select("id, user_id").eq("id", repartidorId).eq("es_demo", demo).eq("activo", true).maybeSingle();
    if (!r) return { error: "Ese repartidor ya no está activo." };
    cuenta = r.user_id;
  }
  const pago = (p.zonas_despacho as unknown as { pago_repartidor: number } | null)?.pago_repartidor ?? 0;
  const { error } = await sb.from("pedidos").update({ repartidor_id: repartidorId, pago_repartidor: repartidorId ? pago : null, tomado_en: repartidorId ? new Date().toISOString() : null }).eq("id", pedidoId);
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/asignar", error, usuarioId: persona.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  const avisa = cuenta;
  if (avisa && !["entregado", "cancelado"].includes(p.estado)) after(() => avisarCuentas([avisa], { titulo: `Te asignaron un envío · ganas ${pesos(pago)}`, cuerpo: `Pedido #${p.numero}. Toca para ver a dónde va.`, tag: `envio-${pedidoId}`, url: "/reparto" }));
  revalidatePath("/panel");
  return {};
}

/** Vuelve a ofrecer el envío a los repartidores activos: nadie lo tomó, o recién se conectó alguien. */
export async function ofrecerEnvio(pedidoId: string): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: SIN_SESION };
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("id").eq("id", pedidoId).eq("es_demo", veDemo(persona)).maybeSingle();
  if (!p) return { error: "Ese pedido ya no existe." };
  await ofrecer(pedidoId);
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
