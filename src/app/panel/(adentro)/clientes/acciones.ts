"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { aQuienes, invitarAVolver, MAXIMO_POR_VEZ } from "@/lib/campana";
import { correoConfigurado } from "@/lib/correo";
import { segmentar, type Cliente } from "@/lib/crm";
import { pesos } from "@/lib/dinero";
import { horaDeChile } from "@/lib/negocio";
import { adminOError, veDemo } from "@/lib/panel";
import { todas } from "@/lib/todas";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const Telefono = z.string().regex(/^\d{8,9}$/);

export type PedidoDeCliente = { numero: number; creado_en: string; total: number; estado: string; entrega: string; items: { nombre: string; cantidad: number }[] };

/** Los últimos pedidos de un cliente (mismo teléfono), para su ficha. */
export async function pedidosDeCliente(telefono: string): Promise<{ error?: string; pedidos?: PedidoDeCliente[] }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  if (!Telefono.safeParse(telefono).success) return { error: "Teléfono no válido." };
  const { data, error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .select("numero, creado_en, total, estado, entrega, pedido_items(nombre, cantidad, tipo)")
    .eq("es_demo", veDemo(a))
    .like("telefono", `%${telefono}`)
    .not("estado", "in", "(pendiente_pago,cancelado)")
    .order("creado_en", { ascending: false })
    .limit(15);
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/clientes/pedidos", error, usuarioId: a.user_id });
    return { error: "No se pudieron leer sus pedidos." };
  }
  return {
    pedidos: (data ?? []).map((p) => ({
      numero: p.numero,
      creado_en: p.creado_en,
      total: p.total,
      estado: p.estado,
      entrega: p.entrega,
      items: (p.pedido_items as { nombre: string; cantidad: number; tipo: string }[]).filter((i) => i.tipo === "producto").map((i) => ({ nombre: i.nombre.replace(/ \(2x1\)$/, ""), cantidad: i.cantidad })),
    })),
  };
}

const EsquemaFicha = z.object({
  telefono: Telefono,
  etiquetas: z.array(z.string().trim().min(1).max(30)).max(12),
  nota: z.string().trim().max(1000),
});

export async function guardarFicha(datos: z.input<typeof EsquemaFicha>): Promise<{ error?: string }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaFicha.safeParse(datos);
  if (!leido.success) return { error: "Revisa las etiquetas y la nota." };
  const f = leido.data;
  const { error } = await supabaseDeServicioObligatorio()
    .from("clientes_fichas")
    .upsert({ telefono: f.telefono, etiquetas: [...new Set(f.etiquetas)], nota: f.nota || null, actualizado: new Date().toISOString() });
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/clientes/ficha", error, usuarioId: a.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath("/panel/clientes");
  return {};
}

/**
 * Escribe a los clientes en riesgo o dormidos que aceptaron publicidad, con un cupón. Con `soloContar` no
 * manda nada: dice a cuántos les llegaría. La cuenta demo nunca manda correos.
 */
export async function invitarDormidos(codigo: string, soloContar: boolean): Promise<{ error?: string; cuantos?: number; quedan?: number }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const demo = veDemo(a);
  try {
    const sb = supabaseDeServicioObligatorio();
    const { data: c } = await sb.from("cupones").select("codigo, tipo, valor, activo, hasta").eq("codigo", String(codigo)).maybeSingle();
    if (!c?.activo || (c.hasta && c.hasta < horaDeChile().fecha)) return { error: "Elige un cupón activo." };
    const { data, error } = await todas((x, y) => sb.from("clientes").select("*").eq("es_demo", demo).order("telefono").range(x, y));
    if (error) throw error;
    const clientes = data as Cliente[];
    const segmentos = segmentar(clientes, Date.now());
    const posibles = clientes.filter((x) => x.acepta_publicidad && x.email && ["en_riesgo", "dormido"].includes(segmentos.get(x.telefono)!));
    const pueden = new Set(await aQuienes(posibles.map((x) => x.email!)));
    // Dos teléfonos con el mismo correo son una sola persona.
    const personas = [...new Map(posibles.filter((x) => pueden.has(x.email!.toLowerCase())).map((x) => [x.email!.toLowerCase(), { nombre: x.nombre, email: x.email!.toLowerCase() }])).values()];
    if (soloContar) return { cuantos: personas.length };
    if (demo) return { error: "Desde la cuenta demo no se mandan correos." };
    if (!correoConfigurado()) return { error: "El correo todavía no está configurado." };
    const tanda = personas.slice(0, MAXIMO_POR_VEZ);
    const cuantos = await invitarAVolver(tanda, { codigo: c.codigo, texto: c.tipo === "porcentaje" ? `${c.valor}% de descuento` : `${pesos(c.valor)} de descuento` });
    return { cuantos, quedan: personas.length - tanda.length };
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "panel/clientes/invitar", error: e, usuarioId: a.user_id });
    return { error: "No se pudo completar. Prueba de nuevo." };
  }
}
