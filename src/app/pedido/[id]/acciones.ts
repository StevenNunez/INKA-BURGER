"use server";

import { revalidatePath } from "next/cache";
import { avisarEquipo } from "@/lib/avisos";
import { clienteActual, esSuyo } from "@/lib/cuenta";
import { anotarError } from "@/lib/errores-servidor";
import { avisarTransferencia, tokenValido } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const FALLO = "No se pudo guardar. Prueba de nuevo.";

/** El pedido, si quien pregunta tiene su enlace privado o la cuenta a la que pertenece. */
async function miPedido(id: string, token?: string) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("*").eq("id", id).maybeSingle();
  return p && (tokenValido(token, p.token_hash) || esSuyo(p, await clienteActual())) ? p : null;
}

export async function yaTransferi(id: string, token?: string): Promise<{ error?: string }> {
  const p = await miPedido(id, token);
  if (!p || p.medio_pago !== "transferencia") return { error: "Ese pedido ya no existe." };
  if (p.estado !== "pendiente_pago") return {};
  // Se avisa una sola vez, aunque toque el botón varias.
  const { data: primera, error } = await supabaseDeServicioObligatorio().from("pedidos").update({ transferencia_avisada_en: new Date().toISOString() }).eq("id", id).is("transferencia_avisada_en", null).select("id").maybeSingle();
  if (error) {
    await anotarError({ origen: "servidor", donde: "pedido/ya-transferi", error });
    return { error: FALLO };
  }
  if (primera) await avisarTransferencia(p as Parameters<typeof avisarTransferencia>[0]);
  revalidatePath(`/pedido/${id}`);
  return {};
}

export async function dejarResena(id: string, token: string | undefined, estrellas: number, comentario: string): Promise<{ error?: string }> {
  const p = await miPedido(id, token);
  if (!p || p.estado !== "entregado") return { error: "La reseña se puede dejar cuando el pedido está entregado." };
  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) return { error: "Elige de 1 a 5 estrellas." };
  const texto = String(comentario).trim().slice(0, 500);
  const { error } = await supabaseDeServicioObligatorio().from("resenas").insert({ pedido_id: id, estrellas, comentario: texto });
  if (error?.code === "23505") return {}; // ya la había dejado
  if (error) {
    await anotarError({ origen: "servidor", donde: "pedido/resena", error });
    return { error: FALLO };
  }
  if (estrellas <= 3) await avisarEquipo({ titulo: `Reseña de ${estrellas} de 5 · Pedido #${p.numero}`, cuerpo: texto || `${p.nombre} no dejó comentario. Llámalo para saber qué pasó.`, tag: `resena-${id}` }, p.es_demo);
  revalidatePath(`/pedido/${id}`);
  return {};
}
