import "server-only";

import { avisarCuentas, avisarEquipo } from "./avisos";
import { correoConfigurado, enviarCorreo, sitio } from "./correo";
import type { Cliente } from "./cuenta";
import { kmTexto } from "./despacho";
import { pesos } from "./dinero";
import { anotarError } from "./errores-servidor";
import { inicioDelDia, horaDeChile } from "./negocio";
import { tokenDeEntrega } from "./pedidos";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";
import type { EstadoPedido } from "./tipos";

/**
 * El reparto: quién puede llevar, qué envíos se ofrecen y quién se queda con cada uno. No sabe nada de
 * pantallas: recibe a la persona y responde datos. Así, el día que otra app necesite lo mismo, una API
 * solo tiene que llamar a estas funciones.
 */

export type Repartidor = {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
  vehiculo: "" | "moto" | "auto" | "bicicleta";
  estado: "postulado" | "aprobado" | "rechazado";
  activo: boolean;
  disponible_hasta: string | null;
  user_id: string | null;
  es_demo: boolean;
};

/** Envíos que una persona puede llevar a la vez: más, y la comida del último llega fría. */
export const MAXIMO_A_LA_VEZ = 2;
const HORAS_ACTIVO = 8;
/** Mientras no sale del local se puede tomar o soltar. */
const POR_SALIR: EstadoPedido[] = ["en_preparacion", "listo"];
const EN_CURSO: EstadoPedido[] = ["pagado", "en_preparacion", "listo", "en_camino"];
const COLUMNAS = "id, nombre, telefono, email, vehiculo, estado, activo, disponible_hasta, user_id, es_demo";

export const habilitado = (r: Repartidor) => r.estado === "aprobado" && r.activo;
export const disponible = (r: Pick<Repartidor, "disponible_hasta">) => !!r.disponible_hasta && Date.parse(r.disponible_hasta) > Date.now();

/* ---------------------------------------------------------------- personas */

/** La ficha de quien tiene la sesión. Si el local la creó con su correo, queda unida la primera vez que entra. */
export async function repartidorDe(c: Cliente): Promise<Repartidor | null> {
  const sb = supabaseDeServicioObligatorio();
  const { data: suya, error } = await sb.from("repartidores").select(COLUMNAS).eq("user_id", c.id).maybeSingle<Repartidor>();
  if (error) throw error;
  if (suya) return suya;
  // El correo está comprobado: entró con el código que le llegó.
  const { data: unida, error: e2 } = await sb.from("repartidores").update({ user_id: c.id }).eq("email", c.email).is("user_id", null).select(COLUMNAS).maybeSingle<Repartidor>();
  if (e2) throw e2;
  return unida;
}

export async function postular(c: Cliente, datos: Pick<Repartidor, "nombre" | "telefono" | "vehiculo">): Promise<void> {
  if (await repartidorDe(c)) return;
  const es_demo = c.email.endsWith(".test");
  const { error } = await supabaseDeServicioObligatorio().from("repartidores").insert({ ...datos, user_id: c.id, email: c.email, estado: "postulado", activo: false, es_demo });
  if (error?.code === "23505") return; // tocó dos veces
  if (error) throw error;
  await avisarEquipo({ titulo: "Alguien quiere repartir 🛵", cuerpo: `${datos.nombre}, en ${datos.vehiculo}. Revisa su postulación.`, tag: `postula-${c.id}`, url: "/panel/repartidores" }, es_demo);
}

/** Aprueba o rechaza una postulación, y si es que sí, se lo cuenta. */
export async function resolverPostulacion(id: string, si: boolean, demo: boolean): Promise<boolean> {
  const { data: r, error } = await supabaseDeServicioObligatorio()
    .from("repartidores")
    .update({ estado: si ? "aprobado" : "rechazado", activo: si })
    .eq("id", id)
    .eq("es_demo", demo)
    .in("estado", ["postulado", "rechazado"])
    .select(COLUMNAS)
    .maybeSingle<Repartidor>();
  if (error) throw error;
  if (!r) return false;
  if (!si) return true;
  if (r.user_id) await avisarCuentas([r.user_id], { titulo: "¡Ya puedes repartir! 🛵", cuerpo: "El local aprobó tu cuenta. Entra y ponte activo.", tag: "reparto-aprobado", url: "/reparto" });
  if (!r.es_demo && r.email && correoConfigurado()) {
    try {
      await enviarCorreo({
        para: r.email,
        asunto: "Ya puedes tomar envíos de Inka Burger 🛵",
        vistaPrevia: "El local aprobó tu cuenta.",
        subtitulo: "Envíos",
        titulo: `¡Todo listo, ${r.nombre.split(" ")[0]}!`,
        resumen: [],
        mensaje: "Cuando quieras repartir, entra y toca «Estoy activo». Activa también los avisos: cada envío nuevo suena en tu teléfono y se lo queda quien lo acepta primero.",
        boton: { texto: "Entrar a repartir", url: `${sitio()}/reparto` },
      });
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "reparto/correo-aprobado", error: e });
    }
  }
  return true;
}

export async function ponerDisponible(r: Repartidor, si: boolean) {
  if (si && !habilitado(r)) return;
  const { error } = await supabaseDeServicioObligatorio()
    .from("repartidores")
    .update({ disponible_hasta: si ? new Date(Date.now() + HORAS_ACTIVO * 3600_000).toISOString() : null })
    .eq("id", r.id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ envíos */

const ganaDe = (p: { zonas_despacho: unknown }) => (p.zonas_despacho as { pago_repartidor: number } | null)?.pago_repartidor ?? 0;

/** Cuántos envíos lleva ahora cada uno de estos repartidores. */
async function cargaDe(ids: string[]) {
  const { data, error } = await supabaseDeServicioObligatorio().from("pedidos").select("repartidor_id").in("repartidor_id", ids).in("estado", EN_CURSO);
  if (error) throw error;
  const carga = new Map<string, number>();
  for (const p of data ?? []) carga.set(p.repartidor_id, (carga.get(p.repartidor_id) ?? 0) + 1);
  return carga;
}

/**
 * Ofrece el envío a todos los que están activos. Se llama cuando el pedido entra a la plancha, para que
 * lleguen mientras se prepara. No hace nada si ya tiene repartidor. Nunca lanza.
 */
export async function ofrecer(pedidoId: string): Promise<void> {
  try {
    const sb = supabaseDeServicioObligatorio();
    const { data: p, error } = await sb
      .from("pedidos")
      .update({ ofrecido_en: new Date().toISOString(), sin_repartidor_en: null })
      .eq("id", pedidoId)
      .eq("entrega", "delivery")
      .is("repartidor_id", null)
      .in("estado", POR_SALIR)
      .select("id, distancia_km, es_demo, zonas_despacho(pago_repartidor)")
      .maybeSingle();
    if (error) throw error;
    if (!p) return;
    const { data: todos, error: e2 } = await sb.from("repartidores").select(COLUMNAS).eq("es_demo", p.es_demo).eq("activo", true).eq("estado", "aprobado").gte("disponible_hasta", new Date().toISOString());
    if (e2) throw e2;
    const activos = (todos ?? []) as Repartidor[];
    if (!activos.length) return;
    const carga = await cargaDe(activos.map((r) => r.id));
    const cuentas = activos.filter((r) => r.user_id && (carga.get(r.id) ?? 0) < MAXIMO_A_LA_VEZ).map((r) => r.user_id!);
    await avisarCuentas(cuentas, {
      titulo: `Envío disponible · ganas ${pesos(ganaDe(p))}`,
      cuerpo: `${p.distancia_km !== null ? `A ${kmTexto(Number(p.distancia_km))} del local. ` : ""}Se lo queda quien lo acepta primero.`,
      tag: `envio-${p.id}`,
      url: "/reparto",
    });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "reparto/ofrecer", error: e, detalle: { pedidoId } });
  }
}

/** Le avisa a quien lo lleva que ya puede retirarlo, o que se canceló y no hace falta que vaya. Nunca lanza. */
export async function avisarAlQueLleva(pedidoId: string, estado: EstadoPedido): Promise<void> {
  if (estado !== "listo" && estado !== "cancelado") return;
  try {
    const { data: p, error } = await supabaseDeServicioObligatorio().from("pedidos").select("numero, repartidores(user_id)").eq("id", pedidoId).maybeSingle();
    if (error) throw error;
    const cuenta = (p?.repartidores as unknown as { user_id: string | null } | null)?.user_id;
    if (!p || !cuenta) return;
    const [titulo, cuerpo] = estado === "listo" ? [`El pedido #${p.numero} está listo`, "Pasa a buscarlo al local."] : [`Se canceló el pedido #${p.numero}`, "Ya no hace falta que lo lleves."];
    await avisarCuentas([cuenta], { titulo, cuerpo, tag: `envio-${pedidoId}`, url: "/reparto" });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "reparto/avisar", error: e, detalle: { pedidoId, estado } });
  }
}

export type Oferta = { id: string; km: number | null; gana: number; desde: string };

/** Lo que se puede tomar ahora. Sin dirección, nombre ni teléfono: eso es solo para quien lo lleva. */
export async function ofertasPara(r: Repartidor): Promise<Oferta[]> {
  if (!habilitado(r) || !disponible(r)) return [];
  const { data, error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .select("id, distancia_km, ofrecido_en, zonas_despacho(pago_repartidor)")
    .eq("es_demo", r.es_demo)
    .eq("entrega", "delivery")
    .is("repartidor_id", null)
    .in("estado", POR_SALIR)
    .gte("ofrecido_en", new Date(Date.now() - 6 * 3600_000).toISOString())
    .order("ofrecido_en")
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id, km: p.distancia_km === null ? null : Number(p.distancia_km), gana: ganaDe(p), desde: p.ofrecido_en }));
}

/** Se queda con el envío si todavía está libre: aunque dos toquen a la vez, la base se lo da a uno solo. */
export async function tomar(r: Repartidor, pedidoId: string): Promise<{ error?: string }> {
  if (!habilitado(r)) return { error: "Tu cuenta no está habilitada para repartir." };
  if (!disponible(r)) return { error: "Ponte activo para aceptar envíos." };
  if (((await cargaDe([r.id])).get(r.id) ?? 0) >= MAXIMO_A_LA_VEZ) return { error: `Ya llevas ${MAXIMO_A_LA_VEZ} envíos. Entrega uno antes de tomar otro.` };
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("zonas_despacho(pago_repartidor)").eq("id", pedidoId).eq("es_demo", r.es_demo).maybeSingle();
  const { data: mio, error } = p
    ? await sb
        .from("pedidos")
        .update({ repartidor_id: r.id, pago_repartidor: ganaDe(p), tomado_en: new Date().toISOString() })
        .eq("id", pedidoId)
        .eq("es_demo", r.es_demo)
        .is("repartidor_id", null)
        .not("ofrecido_en", "is", null)
        .in("estado", POR_SALIR)
        .select("id")
        .maybeSingle()
    : { data: null, error: null };
  if (error) throw error;
  return mio ? {} : { error: "Otra persona lo tomó primero. Ya vendrá el próximo." };
}

/** Ya no puede llevarlo: vuelve a ofrecerse a los demás y el local se entera. Solo antes de salir. */
export async function soltar(r: Repartidor, pedidoId: string): Promise<{ error?: string }> {
  const { data: p, error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .update({ repartidor_id: null, pago_repartidor: null, tomado_en: null })
    .eq("id", pedidoId)
    .eq("repartidor_id", r.id)
    .in("estado", POR_SALIR)
    .select("id, numero")
    .maybeSingle();
  if (error) throw error;
  if (!p) return { error: "Ese envío ya salió: llama al local si tienes un problema." };
  await avisarEquipo({ titulo: `Pedido #${p.numero}: ${r.nombre} no puede llevarlo`, cuerpo: "Lo estamos ofreciendo de nuevo a los repartidores activos.", tag: `equipo-${p.id}` }, r.es_demo);
  await ofrecer(pedidoId);
  return {};
}

export type Envio = { id: string; numero: number; quien: string; direccion: string; km: number | null; gana: number; estado: EstadoPedido; enlace: string };

/** Lo que lleva ahora, y lo que ha ganado hoy y falta que le paguen. */
export async function enviosDe(r: Repartidor): Promise<{ llevando: Envio[]; hoy: { cuantos: number; gana: number }; porPagar: number }> {
  const sb = supabaseDeServicioObligatorio();
  const [a, b, c] = await Promise.all([
    sb.from("pedidos").select("id, numero, nombre, apodo, direccion, direccion_detalle, distancia_km, pago_repartidor, estado").eq("repartidor_id", r.id).in("estado", EN_CURSO).order("creado_en"),
    sb.from("pedidos").select("pago_repartidor").eq("repartidor_id", r.id).eq("estado", "entregado").gte("entregado_en", inicioDelDia(horaDeChile().fecha).toISOString()),
    sb.from("pedidos").select("pago_repartidor").eq("repartidor_id", r.id).eq("estado", "entregado").is("repartidor_pagado_en", null),
  ]);
  const error = a.error ?? b.error ?? c.error;
  if (error) throw error;
  const suma = (l: { pago_repartidor: number | null }[]) => l.reduce((s, p) => s + (p.pago_repartidor ?? 0), 0);
  return {
    llevando: (a.data ?? []).map((p) => ({
      id: p.id,
      numero: p.numero,
      quien: p.apodo || p.nombre.split(" ")[0],
      direccion: [p.direccion, p.direccion_detalle].filter(Boolean).join(", "),
      km: p.distancia_km === null ? null : Number(p.distancia_km),
      gana: p.pago_repartidor ?? 0,
      estado: p.estado,
      enlace: `/entrega/${p.id}?t=${tokenDeEntrega(p.id)}`,
    })),
    hoy: { cuantos: (b.data ?? []).length, gana: suma(b.data ?? []) },
    porPagar: suma(c.data ?? []),
  };
}
