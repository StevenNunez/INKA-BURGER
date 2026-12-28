"use server";

import { redirect } from "next/navigation";
import { quienSimula } from "@/lib/pago-simulado";
import { confirmarPago, tokenValido } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { PAGO_SIMULADO } from "@/lib/tipos";

/** Hace de Mercado Pago: entrega un pago aprobado por el total, y de ahí sigue el camino de siempre. */
export async function aprobarPago(id: string, token: string) {
  if (!(await quienSimula())) redirect("/pedir");
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("total, token_hash, mp_preference_id").eq("id", String(id)).maybeSingle();
  if (!p || p.mp_preference_id !== PAGO_SIMULADO || !tokenValido(String(token), p.token_hash)) redirect("/pedir");
  await confirmarPago(id, {
    id: `simulado-${id}`,
    status: "approved",
    status_detail: "simulado",
    external_reference: id,
    transaction_amount: p.total,
    currency_id: "CLP",
    date_approved: new Date().toISOString(),
  });
  redirect(`/pedido/${id}?t=${encodeURIComponent(token)}`);
}
