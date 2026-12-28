import "server-only";

import { after } from "next/server";
import { avisarCambio } from "./avisos";
import { anotarError } from "./errores-servidor";
import { avisarAlQueLleva, ofrecer } from "./reparto";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";
import type { EstadoPedido } from "./tipos";

/**
 * Pasa un pedido de un estado a otro y le avisa al cliente. Solo si sigue en el estado que se vio:
 * entre leer y guardar pudo entrar el pago, o moverlo otra persona. Lo usan el panel y el QR de la bolsa.
 */
export async function moverEstado(pedidoId: string, desde: EstadoPedido, nuevo: EstadoPedido): Promise<"movido" | "cambio" | "error"> {
  const ahora = new Date().toISOString();
  const { data: movido, error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .update({ estado: nuevo, actualizado: ahora, ...(nuevo === "entregado" ? { entregado_en: ahora } : {}) })
    .eq("id", pedidoId)
    .eq("estado", desde)
    .select("id")
    .maybeSingle();
  if (error) {
    await anotarError({ origen: "servidor", donde: "pedido/mover", error, detalle: { nuevo } });
    return "error";
  }
  if (!movido) return "cambio";
  // Después de responder: nadie espera a los avisos. Uno que nunca se pagó se cancela en silencio.
  if (desde !== "pendiente_pago") after(() => avisarCambio(pedidoId, nuevo));
  // Entra a la plancha: los repartidores activos ya pueden tomarlo y llegar mientras se prepara.
  if (nuevo === "en_preparacion") after(() => ofrecer(pedidoId));
  after(() => avisarAlQueLleva(pedidoId, nuevo));
  return "movido";
}
