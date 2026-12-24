"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError, veDemo } from "@/lib/panel";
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
