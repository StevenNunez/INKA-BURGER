import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sitio } from "@/lib/correo";
import { clienteActual } from "@/lib/cuenta";
import { calzaConElPunto } from "@/lib/direcciones";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { crearPreferencia, mercadoPagoConfigurado } from "@/lib/mercadopago";
import { quienSimula, rutaSimulada } from "@/lib/pago-simulado";
import { veDemo } from "@/lib/panel";
import { PAGO_SIMULADO } from "@/lib/tipos";
import { pesos } from "@/lib/dinero";
import { vencimientoDelPago } from "@/lib/local";
import { armarPedido, ErrorDePedido, EsquemaPedido, hashDe, refrescarCarta, tokenDePedido, urlSeguimiento } from "@/lib/pedidos";
import { personalActual, supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

/**
 * Crea un pedido y su pago en Mercado Pago. Devuelve la URL de pago.
 * El pedido queda en "pendiente_pago" y solo llega a cocina cuando Mercado Pago confirma.
 */
export async function POST(req: Request) {
  if (frenar(`pedido:${ipDe(req)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos seguidos. Espera unos minutos." }, { status: 429 });
  }
  const json = await req.json().catch(() => null);
  const porTransferencia = json?.medio === "transferencia";
  // Sin Mercado Pago solo el equipo del local puede comprar, con un pago simulado.
  const probador = mercadoPagoConfigurado() || porTransferencia ? null : await quienSimula();
  if (!mercadoPagoConfigurado() && !probador && !porTransferencia) {
    return NextResponse.json({ error: "El pago en línea todavía no está activo. Vuelve a intentarlo más tarde." }, { status: 503 });
  }

  const leido = EsquemaPedido.safeParse(json);
  if (!leido.success) {
    const primero = leido.error.issues[0];
    return NextResponse.json({ error: primero?.message ?? "Revisa los datos del pedido.", campo: primero?.path[0] }, { status: 400 });
  }
  const p = leido.data;

  const sb = supabaseDeServicioObligatorio();
  let pedidoId: string | null = null;
  try {
    // Quien prueba con una cuenta demo compra dentro de la demo, también por transferencia.
    const persona = probador ?? (porTransferencia ? await personalActual() : null);
    const demo = !!persona && veDemo(persona);
    const armado = await armarPedido(p, demo, async () => !!(persona ?? (await personalActual())));
    if (porTransferencia && !armado.ajustes.transferencia?.activa) throw new ErrorDePedido("Por ahora no estamos recibiendo transferencias. Elige otra forma de pago.", "medio");
    // Cambió un precio o terminó una promo con la página abierta: nadie paga un total que no vio.
    if (p.totalEsperado !== undefined && p.totalEsperado !== armado.total) {
      refrescarCarta();
      return NextResponse.json(
        { error: `Los precios cambiaron mientras armabas tu pedido: ahora el total es ${pesos(armado.total)}. Revísalo y vuelve a tocar Pagar.`, total: armado.total },
        { status: 409 },
      );
    }
    // El punto lo marca la persona: si no calza con la calle que escribió, el local lo ve antes de despachar.
    const [cliente, calza] = await Promise.all([clienteActual(), calzaConElPunto(p.direccion, p)]);
    const id = randomUUID();
    const token = tokenDePedido(id);

    const { data: pedido, error } = await sb
      .from("pedidos")
      .insert({
        id,
        token_hash: hashDe(token),
        nombre: p.nombre,
        telefono: p.telefono,
        email: p.email ?? null,
        apodo: p.apodo || null,
        entrega: "delivery",
        direccion: p.direccion,
        direccion_detalle: p.direccionDetalle || null,
        zona_id: armado.zonaId,
        lat: p.lat,
        lon: p.lon,
        distancia_km: armado.km,
        direccion_por_revisar: calza === false,
        cuando: p.cuando,
        agendado_para: armado.agendadoPara?.toISOString() ?? null,
        bloque: armado.bloque,
        medio_pago: p.medio,
        es_demo: demo,
        salsa_incluida: p.salsaIncluida,
        notas: p.notas || null,
        subtotal: armado.subtotal,
        descuento: armado.descuento,
        cupon: armado.cupon,
        costo_despacho: armado.costoDespacho,
        total: armado.total,
        acepta_publicidad: p.aceptaPublicidad,
        ...(armado.obsequio ? { obsequio: armado.obsequio } : {}),
        ...(cliente ? { cliente_id: cliente.id } : {}),
        ...(demo ? { insumos_descontados: true, cupon_contado: true } : {}),
        // Una compra de prueba no mueve la bodega ni gasta usos del cupón.
        ...(probador ? { mp_preference_id: PAGO_SIMULADO, insumos_descontados: true, cupon_contado: true } : {}),
      })
      .select("id, numero")
      .single();
    if (error || !pedido) throw error ?? new Error("No se guardó el pedido.");
    pedidoId = pedido.id;

    const { error: errItems } = await sb.from("pedido_items").insert(armado.lineas.map((l) => ({ ...l, nota: l.nota ?? null, oferta: l.oferta ?? null, para: l.para ?? null, pedido_id: pedido.id })));
    if (errItems) throw errItems;

    const seguimiento = urlSeguimiento(pedido.id, token);
    // El pago queda en manos de la persona: el seguimiento le muestra los datos de la cuenta.
    if (porTransferencia) return NextResponse.json({ pago: seguimiento, seguimiento, numero: pedido.numero });
    if (probador) return NextResponse.json({ pago: rutaSimulada(pedido.id, token), seguimiento, numero: pedido.numero });
    const publico = sitio().startsWith("https://");
    const preferencia = await crearPreferencia({
      pedidoId: pedido.id,
      numero: pedido.numero,
      // Mercado Pago no acepta líneas negativas: con cupón se cobra el pedido como una sola línea por el total.
      items: armado.descuento
        ? [{ id: `pedido-${pedido.numero}`, title: `Pedido Inka Burger #${pedido.numero}`, quantity: 1, unit_price: armado.total }]
        : [
            ...armado.lineas
              .filter((l) => l.precio_unit > 0)
              .map((l, i) => ({ id: `${l.ref_id}-${i}`, title: l.nombre, quantity: l.cantidad, unit_price: l.precio_unit })),
            ...(armado.costoDespacho ? [{ id: "despacho", title: "Despacho", quantity: 1, unit_price: armado.costoDespacho }] : []),
          ],
      pagador: { nombre: p.nombre, email: p.email },
      volverA: seguimiento,
      avisarA: publico ? `${sitio()}/api/mercadopago/webhook` : null,
      idempotencia: pedido.id,
      venceEn: vencimientoDelPago(armado.ajustes, p.cuando),
    });
    await sb.from("pedidos").update({ mp_preference_id: preferencia.id }).eq("id", pedido.id);

    return NextResponse.json({ pago: preferencia.init_point, seguimiento, numero: pedido.numero });
  } catch (e) {
    // Un pedido que no alcanzó a tener pago no sirve: se borra para no ensuciar el panel.
    if (pedidoId) await sb.from("pedidos").delete().eq("id", pedidoId);
    if (e instanceof ErrorDePedido) return NextResponse.json({ error: e.message, campo: e.campo }, { status: 400 });
    await anotarError({ origen: "servidor", donde: "api/pedidos", error: e });
    return NextResponse.json({ error: "No pudimos crear tu pedido. Prueba de nuevo en un momento." }, { status: 500 });
  }
}
