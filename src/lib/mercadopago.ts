import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Mercado Pago, Checkout Pro, por su API REST (sin SDK).
 *
 * Con credenciales de PRUEBA (las del usuario de prueba vendedor) todo el
 * flujo funciona sin plata real. Para cobrar de verdad basta cambiar
 * MP_ACCESS_TOKEN por el de producción.
 */

const API = "https://api.mercadopago.com";
const token = () => process.env.MP_ACCESS_TOKEN?.trim() ?? "";

export const mercadoPagoConfigurado = () => Boolean(token());

async function llamar<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  });
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status} en ${ruta}: ${JSON.stringify(cuerpo).slice(0, 400)}`);
  return cuerpo as T;
}

export type ItemMP = { id: string; title: string; quantity: number; unit_price: number };

export async function crearPreferencia(p: {
  pedidoId: string;
  numero: number;
  items: ItemMP[];
  pagador: { nombre: string; email?: string | null };
  volverA: string; // URL de seguimiento (con token)
  avisarA: string | null; // URL pública del webhook; null en localhost
  idempotencia: string;
  venceEn: Date;
}) {
  const https = p.volverA.startsWith("https://");
  return llamar<{ id: string; init_point: string; sandbox_init_point?: string }>("/checkout/preferences", {
    method: "POST",
    headers: { "X-Idempotency-Key": p.idempotencia },
    body: JSON.stringify({
      items: p.items.map((i) => ({ ...i, currency_id: "CLP" })),
      payer: { name: p.pagador.nombre, ...(p.pagador.email ? { email: p.pagador.email } : {}) },
      external_reference: p.pedidoId,
      statement_descriptor: "INKA BURGER",
      back_urls: { success: p.volverA, pending: p.volverA, failure: p.volverA },
      // Mercado Pago solo vuelve solo a una URL https; en localhost el cliente toca "Volver al sitio".
      ...(https ? { auto_return: "approved" } : {}),
      ...(p.avisarA ? { notification_url: p.avisarA } : {}),
      metadata: { pedido_numero: p.numero },
      // El pago en efectivo se acredita horas o días después: no sirve para comida.
      payment_methods: { excluded_payment_types: [{ id: "ticket" }] },
      // Un pedido no puede quedar pagable para siempre, ni pagarse con el local cerrado.
      expires: true,
      expiration_date_to: p.venceEn.toISOString(),
    }),
  });
}

/** Cierra el enlace de pago de un pedido cancelado, para que nadie lo pague después. */
export const vencerPreferencia = (id: string) =>
  llamar<unknown>(`/checkout/preferences/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ expires: true, expiration_date_to: new Date().toISOString() }),
  });

/** Devuelve el pago completo. La misma llave en cada intento: tocar dos veces no devuelve dos veces. */
export const devolverPago = (id: string) =>
  llamar<{ id: number; status: string }>(`/v1/payments/${encodeURIComponent(id)}/refunds`, { method: "POST", headers: { "X-Idempotency-Key": `devolucion-${id}` }, body: "{}" });

export type PagoMP = {
  id: number | string; // los simulados llevan texto: "simulado-…"
  status: "approved" | "pending" | "in_process" | "rejected" | "cancelled" | "refunded" | "charged_back" | "authorized";
  status_detail: string;
  external_reference: string | null;
  transaction_amount: number;
  currency_id: string;
  date_approved: string | null;
};

export const obtenerPago = (id: string) => llamar<PagoMP>(`/v1/payments/${encodeURIComponent(id)}`);

/** Los pagos de un pedido, el más reciente primero. Sirve cuando el aviso (webhook) no llega, como en localhost. */
export async function pagosDelPedido(pedidoId: string) {
  const r = await llamar<{ results: PagoMP[] }>(
    `/v1/payments/search?external_reference=${encodeURIComponent(pedidoId)}&sort=date_created&criteria=desc&limit=10`,
  );
  return r.results ?? [];
}

/**
 * Verifica la firma del aviso de Mercado Pago (cabecera x-signature).
 * Sin MP_WEBHOOK_SECRET no se puede verificar: el aviso se trata igual como
 * una simple señal, porque el estado del pago siempre se vuelve a consultar a
 * Mercado Pago con nuestra clave antes de marcar nada.
 */
export function firmaValida(req: Request, dataId: string): boolean | null {
  const secreto = process.env.MP_WEBHOOK_SECRET?.trim();
  if (!secreto) return null;
  const firma = req.headers.get("x-signature") ?? "";
  const requestId = req.headers.get("x-request-id") ?? "";
  const partes = Object.fromEntries(firma.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  if (!partes.ts || !partes.v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifiesto = `id:${id};request-id:${requestId};ts:${partes.ts};`;
  const esperado = createHmac("sha256", secreto).update(manifiesto).digest("hex");
  const a = Buffer.from(esperado);
  const b = Buffer.from(partes.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
