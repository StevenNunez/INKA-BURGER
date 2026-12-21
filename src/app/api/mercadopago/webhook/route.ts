import { anotarError } from "@/lib/errores-servidor";
import { firmaValida, obtenerPago } from "@/lib/mercadopago";
import { confirmarPago } from "@/lib/pedidos";


/**
 * Aviso de Mercado Pago cuando cambia un pago. No se le cree al aviso: con el
 * id se vuelve a consultar el pago a Mercado Pago con nuestra clave, y recién
 * ahí se marca el pedido. Responde 200 rápido para que no reintente de más.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const cuerpo = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const tipo = cuerpo.type ?? cuerpo.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const dataId = String(cuerpo.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");

  if (tipo !== "payment" || !dataId) return new Response(null, { status: 200 });
  if (firmaValida(req, dataId) === false) return new Response(null, { status: 401 });

  try {
    const pago = await obtenerPago(dataId);
    if (pago.external_reference) await confirmarPago(pago.external_reference, pago);
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/mercadopago/webhook", error: e, detalle: { dataId } });
    return new Response(null, { status: 500 }); // Mercado Pago reintenta
  }
  return new Response(null, { status: 200 });
}
