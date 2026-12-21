import { NextResponse } from "next/server";
import { sitio } from "@/lib/correo";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { crearPreferencia, mercadoPagoConfigurado } from "@/lib/mercadopago";
import { armarPedido, ErrorDePedido, EsquemaPedido, hashDe, nuevoToken, urlSeguimiento } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";


/**
 * Crea un pedido y su pago en Mercado Pago. Devuelve la URL de pago.
 * El pedido queda en "pendiente_pago" y solo llega a cocina cuando Mercado Pago confirma.
 */
export async function POST(req: Request) {
  if (frenar(`pedido:${ipDe(req)}`, 8, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos seguidos. Espera unos minutos." }, { status: 429 });
  }
  if (!mercadoPagoConfigurado()) {
    return NextResponse.json({ error: "El pago en línea todavía no está activo. Vuelve a intentarlo más tarde." }, { status: 503 });
  }

  const json = await req.json().catch(() => null);
  const leido = EsquemaPedido.safeParse(json);
  if (!leido.success) {
    const primero = leido.error.issues[0];
    return NextResponse.json({ error: primero?.message ?? "Revisa los datos del pedido.", campo: primero?.path[0] }, { status: 400 });
  }
  const p = leido.data;

  const sb = supabaseDeServicioObligatorio();
  let pedidoId: string | null = null;
  try {
    const armado = await armarPedido(p);
    const token = nuevoToken();

    const { data: pedido, error } = await sb
      .from("pedidos")
      .insert({
        token_hash: hashDe(token),
        nombre: p.nombre,
        telefono: p.telefono,
        email: p.email ?? null,
        entrega: p.entrega,
        direccion: p.entrega === "delivery" ? p.direccion : null,
        zona_id: p.entrega === "delivery" ? p.zonaId : null,
        cuando: p.cuando,
        agendado_para: armado.agendadoPara?.toISOString() ?? null,
        salsa_incluida: p.salsaIncluida,
        notas: p.notas || null,
        subtotal: armado.subtotal,
        descuento: armado.descuento,
        cupon: armado.cupon,
        costo_despacho: armado.costoDespacho,
        total: armado.total,
        acepta_publicidad: p.aceptaPublicidad,
      })
      .select("id, numero")
      .single();
    if (error || !pedido) throw error ?? new Error("No se guardó el pedido.");
    pedidoId = pedido.id;

    const { error: errItems } = await sb.from("pedido_items").insert(armado.lineas.map((l) => ({ ...l, nota: l.nota ?? null, oferta: l.oferta ?? null, pedido_id: pedido.id })));
    if (errItems) throw errItems;

    const seguimiento = urlSeguimiento(pedido.id, token);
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
