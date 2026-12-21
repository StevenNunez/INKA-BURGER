import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { revalidateTag } from "next/cache";
import { leerCarta } from "./carta";
import { correoConfigurado, enviarCorreo, sitio } from "./correo";
import { pesos } from "./dinero";
import { anotarError } from "./errores-servidor";
import { mercadoPagoConfigurado, pagosDelPedido, type PagoMP } from "./mercadopago";
import { cobrar, momentoDeChile } from "./ofertas";
import { abiertoAhora, fechaLarga, horarioTexto, instanteDeChile, NEGOCIO, revisarAgenda } from "./negocio";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";
import type { EstadoPedido } from "./tipos";

/* ------------------------------------------------------------------ entrada */

export const EsquemaPedido = z
  .object({
    nombre: z.string().trim().min(2, "Escribe tu nombre.").max(80),
    telefono: z
      .string()
      .trim()
      .transform((t) => t.replace(/[\s()-]/g, ""))
      .pipe(z.string().regex(/^\+?\d{8,15}$/, "Escribe un teléfono válido, por ejemplo +56 9 1234 5678.")),
    email: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((e) => (e ? e.toLowerCase() : undefined))
      .pipe(z.string().email("Ese correo no se ve bien.").optional()),
    entrega: z.enum(["delivery", "retiro"]),
    zonaId: z.string().optional(),
    direccion: z.string().trim().max(200).optional(),
    cuando: z.enum(["ahora", "agendado"]),
    fecha: z.string().optional(),
    minutos: z.number().int().min(0).max(1439).optional(),
    salsaIncluida: z.string().min(1, "Elige tu salsa de regalo."),
    notas: z.string().trim().max(300).optional(),
    items: z
      .array(z.object({ productoId: z.string(), cantidad: z.number().int().min(1).max(20), nota: z.string().trim().max(140).optional() }))
      .min(1, "Tu pedido está vacío.")
      .max(30),
    extras: z.array(z.object({ salsaId: z.string(), cantidad: z.number().int().min(1).max(10) })).max(10).default([]),
    cupon: z
      .string()
      .trim()
      .max(20)
      .optional()
      .transform((c) => (c ? c.toUpperCase() : undefined)),
    aceptaPublicidad: z.boolean().default(false),
  })
  .superRefine((p, ctx) => {
    if (p.entrega === "delivery") {
      if (!p.zonaId) ctx.addIssue({ code: "custom", path: ["zonaId"], message: "Elige tu zona de despacho." });
      if (!p.direccion || p.direccion.length < 5) ctx.addIssue({ code: "custom", path: ["direccion"], message: "Escribe la dirección de entrega." });
    }
    if (p.cuando === "agendado" && (!p.fecha || p.minutos === undefined))
      ctx.addIssue({ code: "custom", path: ["fecha"], message: "Elige el día y la hora." });
  });

export type EntradaPedido = z.infer<typeof EsquemaPedido>;

export class ErrorDePedido extends Error {
  constructor(
    mensaje: string,
    public campo?: string,
  ) {
    super(mensaje);
  }
}

/* ------------------------------------------------------------------ tokens */

export const nuevoToken = () => randomBytes(24).toString("base64url");
export const hashDe = (token: string) => createHash("sha256").update(token).digest("hex");

export function tokenValido(token: string | undefined, hash: string) {
  if (!token) return false;
  const a = Buffer.from(hashDe(token));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const urlSeguimiento = (id: string, token: string) => `${sitio()}/pedido/${id}?t=${encodeURIComponent(token)}`;

/* ------------------------------------------------------------------ armar */

export type LineaPedido = {
  tipo: "producto" | "salsa_extra";
  ref_id: string;
  nombre: string;
  precio_unit: number;
  cantidad: number;
  nota?: string;
  oferta?: string;
};

type Cupon = { codigo: string; tipo: "porcentaje" | "monto"; valor: number; minimo: number; desde: string | null; hasta: string | null; usos_max: number | null; usos: number; activo: boolean };

/** Revisa un cupón contra el subtotal. Devuelve el descuento o lanza el motivo por el que no sirve. */
export async function aplicarCupon(codigo: string, subtotal: number, fecha = momentoDeChile().fecha) {
  const { data: c } = await supabaseDeServicioObligatorio().from("cupones").select("*").eq("codigo", codigo.toUpperCase()).maybeSingle<Cupon>();
  if (!c || !c.activo) throw new ErrorDePedido("Ese código no existe o ya no está activo.", "cupon");
  if (c.desde && fecha < c.desde) throw new ErrorDePedido("Ese código todavía no empieza a regir.", "cupon");
  if (c.hasta && fecha > c.hasta) throw new ErrorDePedido("Ese código ya venció.", "cupon");
  if (c.usos_max !== null && c.usos >= c.usos_max) throw new ErrorDePedido("Ese código ya se usó todas las veces que se podía.", "cupon");
  if (subtotal < c.minimo) throw new ErrorDePedido(`Ese código pide una compra mínima de ${pesos(c.minimo)}.`, "cupon");
  const descuento = Math.min(subtotal, c.tipo === "porcentaje" ? Math.round((subtotal * c.valor) / 100) : c.valor);
  return { codigo: c.codigo, descuento, texto: c.tipo === "porcentaje" ? `${c.valor}% de descuento` : `${pesos(c.valor)} de descuento` };
}

/** ¿Alcanzan los insumos para todo el pedido? Lanza qué producto no se puede preparar. */
async function revisarStock(lineas: LineaPedido[], salsaIncluida: string) {
  const sb = supabaseDeServicioObligatorio();
  const [r, i, c] = await Promise.all([
    sb.from("recetas").select("item_tipo, item_id, insumo_id, cantidad"),
    sb.from("insumos").select("id, stock"),
    sb.from("combo_componentes").select("combo_id, producto_id, cantidad"),
  ]);
  const recetas = r.data ?? [];
  if (!recetas.length) return;
  const queda = new Map((i.data ?? []).map((x) => [x.id as string, Number(x.stock)]));
  const usar = (tipo: string, id: string, veces: number) => {
    let ok = true;
    for (const x of recetas) {
      if (x.item_tipo !== tipo || x.item_id !== id) continue;
      const resto = (queda.get(x.insumo_id) ?? 0) - Number(x.cantidad) * veces;
      queda.set(x.insumo_id, resto);
      if (resto < 0) ok = false;
    }
    return ok;
  };
  for (const l of lineas) {
    const tipo = l.tipo === "producto" ? "producto" : "salsa";
    let ok = usar(tipo, l.ref_id, l.cantidad);
    if (tipo === "producto") for (const m of (c.data ?? []).filter((x) => x.combo_id === l.ref_id)) ok = usar("producto", m.producto_id, l.cantidad * m.cantidad) && ok;
    if (!ok) throw new ErrorDePedido(`No nos alcanza para preparar ${l.cantidad} × ${l.nombre.replace(/ \(2x1\)$/, "")}. Baja la cantidad o elige otra cosa.`);
  }
  if (!usar("salsa", salsaIncluida, 1)) throw new ErrorDePedido("Se nos acabó esa salsa. Elige otra de regalo.", "salsaIncluida");
}

/** Precios y nombres salen SIEMPRE de la carta en la base, nunca de lo que manda el navegador. */
export async function armarPedido(p: EntradaPedido) {
  const carta = await leerCarta();
  const productos = new Map(carta.productos.map((x) => [x.id, x]));
  const salsas = new Map(carta.salsas.map((x) => [x.id, x]));
  const momento = momentoDeChile();

  const lineas: LineaPedido[] = [];
  for (const i of p.items) {
    const prod = productos.get(i.productoId);
    if (!prod) throw new ErrorDePedido("Uno de los productos ya no está en la carta. Revisa tu pedido.");
    if (prod.agotado) throw new ErrorDePedido(`${prod.nombre} se nos agotó por hoy. Quítalo de tu pedido para seguir.`);
    const c = cobrar(prod, i.cantidad, carta.ofertas, momento);
    lineas.push({ tipo: "producto", ref_id: prod.id, nombre: prod.nombre, precio_unit: c.precioUnit, cantidad: c.cantidadPagada, nota: i.nota || undefined, oferta: c.oferta ?? undefined });
    if (c.gratis) lineas.push({ tipo: "producto", ref_id: prod.id, nombre: `${prod.nombre} (2x1)`, precio_unit: 0, cantidad: c.gratis, nota: i.nota || undefined, oferta: c.oferta ?? undefined });
  }
  for (const e of p.extras) {
    const s = salsas.get(e.salsaId);
    if (!s || s.agotado) throw new ErrorDePedido("Una de las salsas ya no está disponible.");
    lineas.push({ tipo: "salsa_extra", ref_id: s.id, nombre: `Salsa extra ${s.nombre}`, precio_unit: s.precio_extra, cantidad: e.cantidad });
  }
  const incluida = salsas.get(p.salsaIncluida);
  if (!incluida) throw new ErrorDePedido("Elige tu salsa de regalo.", "salsaIncluida");
  if (incluida.agotado) throw new ErrorDePedido("Se nos acabó esa salsa. Elige otra de regalo.", "salsaIncluida");
  await revisarStock(lineas, p.salsaIncluida);

  let costoDespacho = 0;
  if (p.entrega === "delivery") {
    const zona = carta.zonas.find((z) => z.id === p.zonaId);
    if (!zona) throw new ErrorDePedido("Elige una zona de despacho válida.", "zonaId");
    costoDespacho = zona.costo;
  }

  let agendadoPara: Date | null = null;
  if (p.cuando === "agendado") {
    const problema = revisarAgenda(p.fecha!, p.minutos!);
    if (problema) throw new ErrorDePedido(problema, "fecha");
    agendadoPara = instanteDeChile(p.fecha!, p.minutos!);
  } else if (!abiertoAhora()) {
    throw new ErrorDePedido(`Ahora estamos cerrados (${horarioTexto().toLowerCase()}). Agenda tu pedido para más tarde.`, "cuando");
  }

  const subtotal = lineas.reduce((s, l) => s + l.precio_unit * l.cantidad, 0);
  const cupon = p.cupon ? await aplicarCupon(p.cupon, subtotal, momento.fecha) : null;
  const descuento = cupon?.descuento ?? 0;
  const total = subtotal - descuento + costoDespacho;
  if (total <= 0) throw new ErrorDePedido("El total del pedido no puede quedar en cero.", "cupon");
  return { lineas, subtotal, descuento, cupon: cupon?.codigo ?? null, costoDespacho, total, agendadoPara, salsas };
}

/* ------------------------------------------------------------------ pago */

type FilaPedido = {
  id: string;
  numero: number;
  nombre: string;
  telefono: string;
  email: string | null;
  entrega: "delivery" | "retiro";
  direccion: string | null;
  cuando: "ahora" | "agendado";
  agendado_para: string | null;
  salsa_incluida: string;
  notas: string | null;
  subtotal: number;
  descuento: number;
  cupon: string | null;
  costo_despacho: number;
  total: number;
  estado: EstadoPedido;
  avisado: boolean;
  es_demo: boolean;
};

/**
 * Revisa en Mercado Pago si el pedido ya se pagó y, si es así, lo marca y avisa.
 * Idempotente: la llaman el webhook, la página de seguimiento y quien sea.
 * Un pago solo cuenta si es del pedido, está aprobado y es exactamente el total en CLP.
 */
export async function confirmarPago(pedidoId: string, pagoConocido?: PagoMP): Promise<EstadoPedido | null> {
  const sb = supabaseDeServicioObligatorio();
  const { data: pedido } = await sb.from("pedidos").select("*").eq("id", pedidoId).maybeSingle<FilaPedido>();
  if (!pedido) return null;
  if (pedido.estado !== "pendiente_pago" || !mercadoPagoConfigurado()) return pedido.estado;

  const pagos = pagoConocido ? [pagoConocido] : await pagosDelPedido(pedidoId);
  const pago = pagos.find(
    (x) => x.status === "approved" && x.external_reference === pedidoId && x.currency_id === "CLP" && Math.round(x.transaction_amount) === pedido.total,
  );
  if (!pago) {
    const raro = pagos.find((x) => x.status === "approved" && x.external_reference === pedidoId);
    if (raro) await anotarError({ origen: "servidor", donde: "pago/monto-distinto", error: new Error(`Pago ${raro.id} aprobado por ${raro.transaction_amount} ${raro.currency_id}, el pedido es ${pedido.total}`) });
    return pedido.estado;
  }

  // Solo uno gana: la condición en estado evita marcar dos veces.
  const { data: marcado } = await sb
    .from("pedidos")
    .update({ estado: "pagado", mp_payment_id: String(pago.id), pagado_en: pago.date_approved ?? new Date().toISOString(), actualizado: new Date().toISOString() })
    .eq("id", pedidoId)
    .eq("estado", "pendiente_pago")
    .select("id")
    .maybeSingle();
  if (marcado) {
    await alPagarse(pedidoId);
    await avisarPedidoPagado(pedidoId);
  }
  return "pagado";
}

/** Lo que pasa una sola vez cuando un pedido queda pagado: baja el stock y cuenta el cupón. */
export async function alPagarse(pedidoId: string) {
  const sb = supabaseDeServicioObligatorio();
  const [stock, cupon] = await Promise.all([sb.rpc("descontar_insumos", { p_pedido: pedidoId }), sb.rpc("contar_cupon", { p_pedido: pedidoId })]);
  const error = stock.error ?? cupon.error;
  if (error) await anotarError({ origen: "servidor", donde: "pedido/al-pagarse", error, detalle: { pedidoId } });
  refrescarCarta();
}

/** La carta guardada se vence para que los agotados se vean al tiro. Fuera de una acción o ruta no se puede: se ignora. */
export function refrescarCarta() {
  try {
    revalidateTag("carta", { expire: 0 });
  } catch {
    // Llamado durante el render de una página: la carta se renueva sola en unos minutos.
  }
}

/* ------------------------------------------------------------------ avisos */

const PEDIDOS_A = () => process.env.PEDIDOS_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim() || "hola@teolabs.app";

async function avisarPedidoPagado(pedidoId: string) {
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("*").eq("id", pedidoId).single<FilaPedido>();
  if (!p || p.avisado || p.es_demo || !correoConfigurado()) return;
  const { data: items } = await sb.from("pedido_items").select("nombre, precio_unit, cantidad, nota").eq("pedido_id", pedidoId).order("id");
  const { data: salsa } = await sb.from("salsas").select("nombre").eq("id", p.salsa_incluida).maybeSingle();

  const lineas: [string, string][] = [
    ...(items ?? []).map((i) => [`${i.cantidad} × ${i.nombre}${i.nota ? ` (${i.nota})` : ""}`, pesos(i.precio_unit * i.cantidad)] as [string, string]),
    [`1 × Salsa de regalo: ${salsa?.nombre ?? p.salsa_incluida}`, pesos(0)],
    ...(p.descuento ? [[`Descuento${p.cupon ? ` (${p.cupon})` : ""}`, `−${pesos(p.descuento)}`] as [string, string]] : []),
    ...(p.costo_despacho ? [["Despacho", pesos(p.costo_despacho)] as [string, string]] : []),
    ["Total pagado", pesos(p.total)],
  ];
  const cuando = p.cuando === "agendado" && p.agendado_para ? fechaLarga(p.agendado_para) : "Lo antes posible";
  const entrega = p.entrega === "delivery" ? `Delivery a ${p.direccion}` : `Retiro en ${NEGOCIO.direccion}`;
  const resumen: [string, string][] = [
    ["Pedido", `#${p.numero}`],
    ["Entrega", entrega],
    ["Para", cuando],
  ];

  const tareas: Promise<unknown>[] = [
    enviarCorreo({
      para: PEDIDOS_A(),
      asunto: `Pedido pagado #${p.numero} · ${pesos(p.total)} · ${p.entrega === "delivery" ? "Delivery" : "Retiro"}`,
      vistaPrevia: `${p.nombre} · ${cuando}`,
      subtitulo: `Pedido #${p.numero}`,
      titulo: "Entró un pedido pagado",
      resumen: [...resumen, ["Cliente", `${p.nombre} · ${p.telefono}`], ...(p.notas ? [["Notas", p.notas] as [string, string]] : [])],
      lineas,
      mensaje: "Ya está pagado con Mercado Pago. Cámbialo de estado desde el panel a medida que avanza.",
      boton: { texto: "Abrir el panel", url: `${sitio()}/panel` },
      responderA: p.email ?? undefined,
    }),
  ];
  if (p.email) {
    tareas.push(
      enviarCorreo({
        para: p.email,
        asunto: `¡Tu pedido #${p.numero} está pagado! 🍔`,
        vistaPrevia: `Ya lo tenemos. ${p.cuando === "agendado" ? `Lo preparamos para ${cuando}.` : "Ya va a la plancha."}`,
        subtitulo: `Pedido #${p.numero}`,
        titulo: `¡Listo, ${p.nombre.split(" ")[0]}! Ya lo tenemos.`,
        resumen,
        lineas,
        mensaje: "Puedes ver en qué va tu pedido desde el mismo enlace donde pagaste. Si necesitas algo, responde este correo.",
        responderA: PEDIDOS_A(),
      }),
    );
  }
  const resultados = await Promise.allSettled(tareas);
  const fallo = resultados.find((r) => r.status === "rejected");
  if (fallo && fallo.status === "rejected") {
    await anotarError({ origen: "servidor", donde: "pedido/aviso-pagado", error: fallo.reason, detalle: { pedido: p.numero } });
  }
  await sb.from("pedidos").update({ avisado: true }).eq("id", pedidoId);
}
