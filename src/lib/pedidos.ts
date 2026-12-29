import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { revalidateTag } from "next/cache";
import { avisarCambio, avisarEquipo } from "./avisos";
import { leerCarta } from "./carta";
import { correoConfigurado, enviarCorreo, sitio } from "./correo";
import { direccionCompleta, distanciaAlLocal, kmTexto, paraQuien, tieneNumero, zonaPara } from "./despacho";
import { pesos } from "./dinero";
import { anotarError } from "./errores-servidor";
import { devolverPago, mercadoPagoConfigurado, pagosDelPedido, type PagoMP } from "./mercadopago";
import { cartaDePreventa, cobrar, momentoDeChile } from "./ofertas";
import { leerAjustes } from "./ajustes";
import { abiertoAhora, bloqueDeAgendado, bloqueParaAhora, agendaConEspacio, preventaDe, revisarAgenda, textoEstado, volviendo, type Ocupados } from "./local";
import { fechaDeRegreso, fechaLarga, instanteDeChile, NEGOCIO } from "./negocio";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";
import { todas } from "./todas";
import { AGREGADOS_POR_UNIDAD, PAGO_SIMULADO, type EstadoPedido, type MedioPago } from "./tipos";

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
    /** El nombre que va escrito en el empaque. Vacío: se usa el nombre. */
    apodo: z.string().trim().max(30).optional(),
    direccion: z.string().trim().min(5, "Escribe la dirección de entrega.").max(120).refine(tieneNumero, "Falta el número de la casa. Si no tiene, escribe s/n."),
    direccionDetalle: z.string().trim().max(120).optional(),
    lat: z.number({ error: "Ubica tu dirección en el mapa." }).min(-90).max(90),
    lon: z.number({ error: "Ubica tu dirección en el mapa." }).min(-180).max(180),
    cuando: z.enum(["ahora", "agendado"]),
    fecha: z.string().optional(),
    minutos: z.number().int().min(0).max(1439).optional(),
    salsaIncluida: z.string().min(1, "Elige tu salsa de regalo."),
    notas: z.string().trim().max(300).optional(),
    items: z
      .array(z.object({ productoId: z.string(), cantidad: z.number().int().min(1).max(20), nota: z.string().trim().max(140).optional(), agregados: z.array(z.object({ id: z.string(), cantidad: z.number().int().min(1).max(40) })).max(15).default([]) }))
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
    medio: z.enum(["mercadopago", "transferencia"]).default("mercadopago"),
    /** El total que la persona vio en pantalla: si no es el que se va a cobrar, se le avisa antes de pagar. */
    totalEsperado: z.number().int().optional(),
  })
  .superRefine((p, ctx) => {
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

/**
 * La llave del enlace de seguimiento. Sale del id y de una clave del servidor, así se puede
 * volver a armar para el correo sin guardarla: en la base queda solo su hash.
 */
export const tokenDePedido = (id: string) =>
  createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "")
    .update(`seguimiento:${id}`)
    .digest("base64url");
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
  tipo: "producto" | "salsa_extra" | "agregado";
  ref_id: string;
  nombre: string;
  precio_unit: number;
  cantidad: number;
  nota?: string;
  oferta?: string;
  /** Agregados: a qué producto va. */
  para?: string;
};

/**
 * La llave del código QR de la bolsa. Es otra que la del cliente: quien reparte puede marcar la entrega, pero no ver el pago.
 */
export const tokenDeEntrega = (id: string) =>
  createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "")
    .update(`entrega:${id}`)
    .digest("base64url")
    .slice(0, 24);
export function entregaValida(id: string, token: string | undefined) {
  const a = Buffer.from(token ?? "");
  const b = Buffer.from(tokenDeEntrega(id));
  return a.length === b.length && timingSafeEqual(a, b);
}

type Cupon = { codigo: string; tipo: "porcentaje" | "monto"; valor: number; minimo: number; desde: string | null; hasta: string | null; usos_max: number | null; usos: number; activo: boolean; por_cliente: number | null };

/** Revisa un cupón contra el subtotal. Devuelve el descuento o lanza el motivo por el que no sirve. */
export async function aplicarCupon(codigo: string, subtotal: number, fecha = momentoDeChile().fecha, quien?: { telefono: string; email?: string }) {
  const { data: c } = await supabaseDeServicioObligatorio().from("cupones").select("*").eq("codigo", codigo.toUpperCase()).maybeSingle<Cupon>();
  if (!c || !c.activo) throw new ErrorDePedido("Ese código no existe o ya no está activo.", "cupon");
  if (c.desde && fecha < c.desde) throw new ErrorDePedido("Ese código todavía no empieza a regir.", "cupon");
  if (c.hasta && fecha > c.hasta) throw new ErrorDePedido("Ese código ya venció.", "cupon");
  if (c.usos_max !== null && c.usos >= c.usos_max) throw new ErrorDePedido("Ese código ya se usó todas las veces que se podía.", "cupon");
  if (subtotal < c.minimo) throw new ErrorDePedido(`Ese código pide una compra mínima de ${pesos(c.minimo)}.`, "cupon");
  if (c.por_cliente !== null && c.por_cliente !== undefined && quien) {
    const usos = await usosDelCupon(c.codigo, quien);
    if (usos >= c.por_cliente) throw new ErrorDePedido(c.por_cliente === 1 ? "Ya usaste ese código: es uno por persona." : `Ya usaste ese código ${usos} veces, que es el máximo por persona.`, "cupon");
  }
  const descuento = Math.min(subtotal, c.tipo === "porcentaje" ? Math.round((subtotal * c.valor) / 100) : c.valor);
  return { codigo: c.codigo, descuento, texto: c.tipo === "porcentaje" ? `${c.valor}% de descuento` : `${pesos(c.valor)} de descuento` };
}

/** Cuántas veces usó el cupón esta persona, por su teléfono o su correo. */
async function usosDelCupon(codigo: string, quien: { telefono: string; email?: string }) {
  const { data, error } = await todas((a, b) => supabaseDeServicioObligatorio().from("pedidos").select("telefono, email").eq("cupon", codigo).not("estado", "in", "(pendiente_pago,cancelado)").order("id").range(a, b));
  if (error) throw error;
  const nueve = (t: string) => t.replace(/\D/g, "").slice(-9);
  return (data ?? []).filter((p) => nueve(p.telefono) === nueve(quien.telefono) || (!!quien.email && p.email === quien.email)).length;
}

/** Los pedidos que ya tiene tomados cada cuarto de hora. Uno sin pagar guarda su lugar una hora. */
export async function leerOcupados(demo = false): Promise<Ocupados> {
  const { data, error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .select("bloque, estado, creado_en")
    .eq("es_demo", demo)
    .gte("bloque", new Date(Date.now() - 3600_000).toISOString())
    .not("estado", "in", "(cancelado)");
  if (error) throw error;
  const ocupados: Ocupados = {};
  for (const p of data ?? []) {
    if (p.estado === "pendiente_pago" && Date.now() - Date.parse(p.creado_en) > 3600_000) continue;
    const b = new Date(p.bloque).toISOString();
    ocupados[b] = (ocupados[b] ?? 0) + 1;
  }
  return ocupados;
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
    const tipo = l.tipo === "salsa_extra" ? "salsa" : l.tipo;
    let ok = usar(tipo, l.ref_id, l.cantidad);
    if (tipo === "producto") for (const m of (c.data ?? []).filter((x) => x.combo_id === l.ref_id)) ok = usar("producto", m.producto_id, l.cantidad * m.cantidad) && ok;
    if (!ok) throw new ErrorDePedido(`No nos alcanza para preparar ${l.cantidad} × ${l.nombre.replace(/ \(2x1\)$/, "")}. Baja la cantidad o elige otra cosa.`);
  }
  if (!usar("salsa", salsaIncluida, 1)) throw new ErrorDePedido("Se nos acabó esa salsa. Elige otra de regalo.", "salsaIncluida");
}

/** Precios y nombres salen SIEMPRE de la carta en la base, nunca de lo que manda el navegador. */
export async function armarPedido(p: EntradaPedido, demo = false, esEquipo: () => Promise<boolean> = async () => false) {
  const [completa, ajustes, ocupados] = await Promise.all([leerCarta(), leerAjustes(), leerOcupados(demo)]);
  const regreso = volviendo(ajustes);
  const preventa = preventaDe(ajustes);
  // Antes de la apertura solo compra el equipo, para probar; en preventa, cualquiera y para ese día.
  if (regreso && !preventa && !(await esEquipo())) throw new ErrorDePedido(`Todavía no estamos recibiendo pedidos: volvemos el ${fechaDeRegreso(regreso.fecha)}.`);
  if (preventa && p.cuando !== "agendado") throw new ErrorDePedido(`Los pedidos anticipados son para el ${fechaDeRegreso(preventa.fecha)}. Elige la hora.`, "fecha");
  if (preventa && p.cupon) throw new ErrorDePedido("La preventa ya trae su descuento: no se suma con cupones.", "cupon");
  const carta = preventa ? cartaDePreventa(completa, preventa) : completa;
  const agregados = new Map(carta.agregados.map((x) => [x.id, x]));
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
    for (const g of i.agregados) {
      const a = agregados.get(g.id);
      if (!a || a.agotado) throw new ErrorDePedido("Uno de los agregados ya no está disponible. Quítalo para seguir.");
      if (g.cantidad > i.cantidad * AGREGADOS_POR_UNIDAD) throw new ErrorDePedido(`Son demasiados agregados de ${a.nombre} para ${prod.nombre}.`);
      lineas.push({ tipo: "agregado", ref_id: a.id, nombre: a.nombre, precio_unit: a.precio, cantidad: g.cantidad, para: prod.nombre });
    }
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

  // El despacho sale de la distancia al local, nunca de algo que elija el navegador.
  const km = distanciaAlLocal(p);
  const zona = zonaPara(carta.zonas, km);
  if (!zona) throw new ErrorDePedido(`Todavía no llegamos a esa dirección: queda a ${kmTexto(km)} del local.`, "direccion");
  const costoDespacho = zona.costo;

  let agendadoPara: Date | null = null;
  let bloque: string;
  if (p.cuando === "agendado") {
    const problema = revisarAgenda(ajustes, p.fecha!, p.minutos!);
    if (problema) throw new ErrorDePedido(problema, "fecha");
    if (!agendaConEspacio(ajustes, ocupados, p.fecha!, p.minutos!)) throw new ErrorDePedido("Esa hora se acaba de llenar. Elige otra, por favor.", "fecha");
    agendadoPara = instanteDeChile(p.fecha!, p.minutos!)!;
    bloque = bloqueDeAgendado(agendadoPara);
  } else {
    if (!abiertoAhora(ajustes)) throw new ErrorDePedido(`${textoEstado(ajustes).texto}.`, "fecha");
    const libre = bloqueParaAhora(ajustes, ocupados);
    if (!libre) throw new ErrorDePedido("Estamos a tope en este momento. Agenda tu pedido para un poco más tarde.", "fecha");
    bloque = libre.bloque;
  }

  const subtotal = lineas.reduce((s, l) => s + l.precio_unit * l.cantidad, 0);
  const cupon = p.cupon ? await aplicarCupon(p.cupon, subtotal, momento.fecha, p) : null;
  const descuento = cupon?.descuento ?? 0;
  const total = subtotal - descuento + costoDespacho;
  if (total <= 0) throw new ErrorDePedido("El total del pedido no puede quedar en cero.", "cupon");
  return { lineas, subtotal, descuento, cupon: cupon?.codigo ?? null, costoDespacho, zonaId: zona.id, km, total, agendadoPara, bloque, salsas, ajustes, obsequio: preventa?.obsequio ?? null };
}

/* ------------------------------------------------------------------ pago */

type FilaPedido = {
  id: string;
  numero: number;
  nombre: string;
  apodo?: string | null;
  telefono: string;
  email: string | null;
  entrega: "delivery" | "retiro";
  direccion: string | null;
  direccion_detalle?: string | null;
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
  token_hash: string;
  mp_payment_id: string | null;
  mp_preference_id: string | null;
  medio_pago?: MedioPago;
  avisado: boolean;
  es_demo: boolean;
  obsequio?: string | null;
};

/**
 * Revisa en Mercado Pago si el pedido ya se pagó y, si es así, lo marca y avisa.
 * Idempotente: la llaman el webhook, la página de seguimiento y quien sea.
 * Un pago solo cuenta si es del pedido, está aprobado y es exactamente el total en CLP.
 * El que no calza con el pedido no se pierde: queda en "pagos por revisar".
 */
export async function confirmarPago(pedidoId: string, pagoConocido?: PagoMP): Promise<EstadoPedido | null> {
  const sb = supabaseDeServicioObligatorio();
  const leer = async () => (await sb.from("pedidos").select("*").eq("id", pedidoId).maybeSingle<FilaPedido>()).data;
  const pedido = await leer();
  if (!pedido) {
    if (pagoConocido?.status === "approved") await anotarError({ origen: "servidor", donde: "pago/pedido-inexistente", error: new Error("Llegó un pago aprobado de un pedido que ya no está"), detalle: { pedido: pedidoId, pago: pagoConocido.id } });
    return null;
  }
  if (!pagoConocido && !mercadoPagoConfigurado()) return pedido.estado;
  if (pedido.estado !== "pendiente_pago") {
    if (pagoConocido) await revisarPagoTardio(pedido, pagoConocido);
    return pedido.estado;
  }

  const pagos = pagoConocido ? [pagoConocido] : await pagosDelPedido(pedidoId);
  const aprobados = pagos.filter((x) => x.status === "approved" && x.external_reference === pedidoId);
  const pago = aprobados.find((x) => x.currency_id === "CLP" && Math.round(x.transaction_amount) === pedido.total);
  if (!pago) {
    if (aprobados[0]) await anotarPagoPorRevisar(pedido, aprobados[0], "monto");
    return pedido.estado;
  }

  // Solo uno gana: la condición en estado evita marcar dos veces.
  const { data: marcado, error } = await sb
    .from("pedidos")
    .update({ estado: "pagado", mp_payment_id: String(pago.id), pagado_en: pago.date_approved ?? new Date().toISOString(), actualizado: new Date().toISOString() })
    .eq("id", pedidoId)
    .eq("estado", "pendiente_pago")
    .select("id")
    .maybeSingle();
  // Con un error de la base no se puede dar por hecho: que el webhook falle y Mercado Pago reintente.
  if (error) throw error;
  if (marcado) {
    await alPagarse(pedidoId);
    await Promise.all([
      avisarPedidoPagado(pedidoId),
      avisarCambio(pedidoId, "pagado"),
      avisarEquipo({ titulo: `Pedido nuevo #${pedido.numero} 🔔`, cuerpo: `${paraQuien(pedido)} · ${pesos(pedido.total)}${pedido.agendado_para ? ` · para el ${fechaLarga(pedido.agendado_para)}` : ""}`, tag: `equipo-${pedidoId}` }, pedido.es_demo),
    ]);
    return "pagado";
  }
  // Otro proceso lo movió recién: o ya lo marcó pagado con este mismo pago, o el local lo canceló.
  const ahora = await leer();
  if (ahora) await revisarPagoTardio(ahora, pago);
  return ahora?.estado ?? null;
}

type Motivo = "cancelado" | "duplicado" | "monto" | "devuelto" | "devolver";

const QUE_PASO: Record<Motivo, { titulo: string; hacer: string }> = {
  cancelado: { titulo: "Pagaron un pedido cancelado", hacer: "La plata entró, pero el pedido ya estaba cancelado. Devuélvela desde Mercado Pago o llama al cliente para prepararlo igual." },
  duplicado: { titulo: "Pagaron dos veces el mismo pedido", hacer: "Este es un segundo pago. Devuélvelo desde Mercado Pago." },
  monto: { titulo: "Llegó un pago por otro monto", hacer: "No coincide con el total, así que el pedido no se marcó pagado. Revísalo en Mercado Pago y contacta al cliente." },
  devolver: { titulo: "Falta devolver la plata", hacer: "El pedido se canceló y la devolución no salió sola. Hazla a mano (en Mercado Pago, o por transferencia si pagó así) y márcala como resuelta en el panel." },
  devuelto: { titulo: "Se devolvió o reclamaron un pago", hacer: "Mercado Pago ya no tiene este pago a tu favor. Si el pedido no ha salido, no lo despaches sin revisarlo." },
};

/** Un pago que llega cuando el pedido ya no espera pago. */
async function revisarPagoTardio(pedido: FilaPedido, pago: PagoMP) {
  if (pago.external_reference !== pedido.id) return;
  const esElSuyo = pedido.mp_payment_id === String(pago.id);
  if (pago.status === "approved") {
    // El mismo pago avisado otra vez: solo sirve para reintentar un correo que no salió.
    if (esElSuyo) await avisarPedidoPagado(pedido.id);
    else await anotarPagoPorRevisar(pedido, pago, pedido.estado === "cancelado" ? "cancelado" : "duplicado");
  } else if (pago.status === "refunded" || pago.status === "charged_back") {
    if (!esElSuyo) {
      // Se devolvió el que estaba por revisar: queda resuelto solo.
      await supabaseDeServicioObligatorio().from("pagos_por_revisar").update({ resuelto: true, resuelto_en: new Date().toISOString() }).eq("mp_payment_id", String(pago.id)).eq("resuelto", false);
    } else if (pedido.estado !== "cancelado") await anotarPagoPorRevisar(pedido, pago, "devuelto");
    else await supabaseDeServicioObligatorio().from("pagos_por_revisar").update({ resuelto: true, resuelto_en: new Date().toISOString() }).eq("clave", `${pago.id}:devolver`);
  }
}

/** Lo deja en el panel y avisa por correo al local, una sola vez por pago y motivo. */
async function anotarPagoPorRevisar(pedido: FilaPedido, pago: PagoMP, motivo: Motivo) {
  const { error } = await supabaseDeServicioObligatorio()
    .from("pagos_por_revisar")
    .insert({ clave: `${pago.id}:${motivo}`, mp_payment_id: String(pago.id), pedido_id: pedido.id, motivo, monto: pago.transaction_amount, moneda: pago.currency_id });
  if (error?.code === "23505") return; // ya estaba anotado y avisado
  if (error) await anotarError({ origen: "servidor", donde: "pago/por-revisar", error, detalle: { pedido: pedido.numero, pago: pago.id, motivo } });
  if (pedido.es_demo || !correoConfigurado()) return;
  const { titulo, hacer } = QUE_PASO[motivo];
  try {
    await enviarCorreo({
      para: PEDIDOS_A(),
      asunto: `Revisar pago · Pedido #${pedido.numero} · ${titulo}`,
      vistaPrevia: hacer,
      subtitulo: `Pedido #${pedido.numero}`,
      titulo,
      resumen: [
        ["Pedido", `#${pedido.numero} por ${pesos(pedido.total)}`],
        ["Pago", `${pago.id} por ${pago.currency_id === "CLP" ? pesos(pago.transaction_amount) : `${pago.transaction_amount} ${pago.currency_id}`}`],
        ["Cliente", `${pedido.nombre} · ${pedido.telefono}`],
      ],
      mensaje: hacer,
      boton: { texto: "Abrir el panel", url: `${sitio()}/panel` },
      responderA: pedido.email ?? undefined,
    });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "pago/por-revisar/correo", error: e, detalle: { pedido: pedido.numero } });
  }
}

/**
 * Devuelve la plata de un pedido recién cancelado. Con Mercado Pago sale sola; si falla, o si pagó por
 * transferencia, queda en "pagos por revisar". Una compra de prueba no tiene nada que devolver.
 */
export async function devolverPlata(pedidoId: string): Promise<"devuelto" | "a-mano" | "nada"> {
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("*").eq("id", pedidoId).maybeSingle<FilaPedido>();
  if (!p?.mp_payment_id || p.mp_preference_id === PAGO_SIMULADO) return "nada";
  if (p.medio_pago !== "transferencia" && mercadoPagoConfigurado()) {
    try {
      await devolverPago(p.mp_payment_id);
      await sb.from("pedidos").update({ reembolsado_en: new Date().toISOString() }).eq("id", pedidoId);
      return "devuelto";
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "pago/devolver", error: e, detalle: { pedido: p.numero } });
    }
  }
  await anotarPagoPorRevisar(p, { id: p.mp_payment_id, status: "approved", status_detail: "", external_reference: p.id, transaction_amount: p.total, currency_id: "CLP", date_approved: null }, "devolver");
  return "a-mano";
}

/** El local vio la plata en su cuenta: desde aquí sigue el mismo camino que un pago con tarjeta. */
export async function confirmarTransferencia(pedidoId: string, total: number) {
  return confirmarPago(pedidoId, { id: `transferencia-${pedidoId}`, status: "approved", status_detail: "", external_reference: pedidoId, transaction_amount: total, currency_id: "CLP", date_approved: null });
}

/** Alguien dijo que va a transferir: el local tiene que mirar su cuenta. */
export async function avisarTransferencia(p: { id: string; numero: number; total: number; nombre: string; telefono: string; email: string | null; es_demo: boolean }) {
  await avisarEquipo({ titulo: `Transferencia por confirmar · #${p.numero}`, cuerpo: `${p.nombre} · ${pesos(p.total)}. Revisa la cuenta y confírmala en el panel.`, tag: `equipo-${p.id}` }, p.es_demo);
  if (p.es_demo || !correoConfigurado()) return;
  try {
    await enviarCorreo({
      para: PEDIDOS_A(),
      asunto: `Transferencia por confirmar · Pedido #${p.numero} · ${pesos(p.total)}`,
      vistaPrevia: `${p.nombre} dice que ya transfirió`,
      subtitulo: `Pedido #${p.numero}`,
      titulo: "Revisa si llegó la transferencia",
      resumen: [["Monto", pesos(p.total)], ["Cliente", `${p.nombre} · ${p.telefono}`]],
      mensaje: "Mira tu cuenta del banco. Si la plata llegó, confírmala en el panel: recién ahí el pedido entra a la plancha y le llega su comprobante al cliente.",
      boton: { texto: "Abrir el panel", url: `${sitio()}/panel` },
      responderA: p.email ?? undefined,
    });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "pedido/aviso-transferencia", error: e, detalle: { pedido: p.numero } });
  }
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

/**
 * Los correos de "pedido pagado", al local y al cliente. Primero se toma el aviso
 * (avisado = true) para que dos procesos no lo manden a la vez; si el del local no
 * sale, se suelta y el panel lo reintenta.
 */
async function avisarPedidoPagado(pedidoId: string) {
  if (!correoConfigurado()) return;
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").update({ avisado: true }).eq("id", pedidoId).eq("avisado", false).eq("es_demo", false).select("*").maybeSingle<FilaPedido>();
  if (!p) return;
  const { data: items } = await sb.from("pedido_items").select("nombre, precio_unit, cantidad, nota, tipo, para").eq("pedido_id", pedidoId).order("id");
  const { data: salsa } = await sb.from("salsas").select("nombre").eq("id", p.salsa_incluida).maybeSingle();

  const lineas: [string, string][] = [
    ...(items ?? []).map((i) => [`${i.tipo === "agregado" ? `+ ${i.cantidad} × ${i.nombre} en ${i.para}` : `${i.cantidad} × ${i.nombre}`}${i.nota ? ` (${i.nota})` : ""}`, pesos(i.precio_unit * i.cantidad)] as [string, string]),
    [`1 × Salsa de regalo: ${salsa?.nombre ?? p.salsa_incluida}`, pesos(0)],
    ...(p.obsequio ? [[`🎁 ${p.obsequio}`, pesos(0)] as [string, string]] : []),
    ...(p.descuento ? [[`Descuento${p.cupon ? ` (${p.cupon})` : ""}`, `−${pesos(p.descuento)}`] as [string, string]] : []),
    ...(p.costo_despacho ? [["Despacho", pesos(p.costo_despacho)] as [string, string]] : []),
    ["Total pagado", pesos(p.total)],
  ];
  const cuando = p.cuando === "agendado" && p.agendado_para ? fechaLarga(p.agendado_para) : "Lo antes posible";
  const entrega = p.entrega === "delivery" ? direccionCompleta(p) : `Retiro en ${NEGOCIO.direccion}`;
  const resumen: [string, string][] = [
    ["Pedido", `#${p.numero}`],
    ["Entrega", entrega],
    ["Para", cuando],
  ];

  const prueba = p.mp_preference_id === PAGO_SIMULADO;
  try {
    await enviarCorreo({
      para: PEDIDOS_A(),
      asunto: `${prueba ? "[PRUEBA] " : ""}Pedido pagado #${p.numero} · ${pesos(p.total)}`,
      vistaPrevia: `${p.nombre} · ${cuando}`,
      subtitulo: `Pedido #${p.numero}`,
      titulo: prueba ? "Compra de prueba" : "Entró un pedido pagado",
      resumen: [...resumen, ["En el empaque", paraQuien(p)], ["Cliente", `${p.nombre} · ${p.telefono}`], ...(p.notas ? [["Notas", p.notas] as [string, string]] : [])],
      lineas,
      mensaje: prueba
        ? "El pago fue simulado: no entró plata y no hay que prepararlo. Sirve para recorrer el panel; al terminar, bórralo ahí mismo."
        : `Ya está pagado ${p.medio_pago === "transferencia" ? "por transferencia" : "con Mercado Pago"}. Cámbialo de estado desde el panel a medida que avanza.`,
      boton: { texto: "Abrir el panel", url: `${sitio()}/panel` },
      responderA: p.email ?? undefined,
    });
  } catch (e) {
    await sb.from("pedidos").update({ avisado: false, actualizado: new Date().toISOString() }).eq("id", pedidoId);
    await anotarError({ origen: "servidor", donde: "pedido/aviso-local", error: e, detalle: { pedido: p.numero } });
    return;
  }

  if (p.email) {
    // Los pedidos anteriores al 22-12-2026 tienen otra llave: a esos no se les pone un enlace que no abriría.
    const token = tokenDePedido(p.id);
    const conEnlace = tokenValido(token, p.token_hash);
    try {
      await enviarCorreo({
        para: p.email,
        asunto: `¡Tu pedido #${p.numero} está pagado! 🍔`,
        vistaPrevia: `Ya lo tenemos. ${p.cuando === "agendado" ? `Lo preparamos para ${cuando}.` : "Ya va a la plancha."}`,
        subtitulo: `Pedido #${p.numero}`,
        titulo: `¡Listo, ${p.apodo || p.nombre.split(" ")[0]}! Ya lo tenemos.`,
        resumen: [...resumen, ["Pago", `${p.medio_pago === "transferencia" ? "Transferencia recibida" : "Mercado Pago, aprobado"} · ${pesos(p.total)}`]],
        lineas,
        mensaje: `${conEnlace ? "Con el botón puedes ver en qué va tu pedido y tu comprobante cuando quieras. " : ""}${p.medio_pago === "transferencia" ? "Este correo es tu comprobante de compra; no es una boleta tributaria. " : ""}Si necesitas algo, responde este correo.`,
        boton: conEnlace ? { texto: "Ver mi pedido", url: urlSeguimiento(p.id, token) } : undefined,
        responderA: PEDIDOS_A(),
      });
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "pedido/aviso-cliente", error: e, detalle: { pedido: p.numero } });
    }
  }
}

const DIAS_SIN_PAGAR = 7;
let ultimaLimpieza = 0;

/**
 * Borra los pedidos que nunca se pagaron: guardan nombre, teléfono y dirección sin motivo.
 * Una semana deja margen de sobra: el enlace de pago dura 30 minutos y un pago en revisión, un par de días.
 * No toca los de la demo, los que tienen un pago por revisar ni los que avisaron una transferencia que nadie ha confirmado. Lo llama el panel, como mucho una vez por hora.
 */
export async function limpiarSinPagar() {
  if (Date.now() - ultimaLimpieza < 3600_000) return;
  ultimaLimpieza = Date.now();
  try {
    const sb = supabaseDeServicioObligatorio();
    const { data, error } = await sb
      .from("pedidos")
      .select("id, transferencia_avisada_en, pagos_por_revisar(clave)")
      .eq("estado", "pendiente_pago")
      .eq("es_demo", false)
      .lt("creado_en", new Date(Date.now() - DIAS_SIN_PAGAR * 86_400_000).toISOString())
      .limit(200);
    if (error) throw error;
    const ids = (data ?? []).filter((p) => !p.pagos_por_revisar?.length && !p.transferencia_avisada_en).map((p) => p.id);
    if (!ids.length) return;
    const { error: e2 } = await sb.from("pedidos").delete().in("id", ids).eq("estado", "pendiente_pago");
    if (e2) throw e2;
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "pedido/limpiar-sin-pagar", error: e });
  }
}

/** Reintenta los avisos al local que no salieron. Lo llama el panel; cada pedido se intenta como mucho cada 2 minutos. */
export async function reintentarAvisos() {
  try {
    const { data } = await supabaseDeServicioObligatorio()
      .from("pedidos")
      .select("id")
      .eq("avisado", false)
      .eq("es_demo", false)
      .in("estado", ["pagado", "en_preparacion"])
      .lt("actualizado", new Date(Date.now() - 2 * 60_000).toISOString())
      .limit(5);
    for (const p of data ?? []) await avisarPedidoPagado(p.id);
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "pedido/reintentar-avisos", error: e });
  }
}
