"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError, veDemo } from "@/lib/panel";
import { resolverPostulacion } from "@/lib/reparto";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string };
const FALLO = "No se pudo guardar. Prueba de nuevo.";

const Esquema = z.object({
  id: z.uuid().optional(),
  nombre: z.string().trim().min(2, "Escribe el nombre.").max(60),
  telefono: z.string().trim().max(20).refine((t) => !t || /^\+?\d{8,15}$/.test(t.replace(/[\s()-]/g, "")), "Ese teléfono no se ve bien."),
  email: z.union([z.literal(""), z.email("Ese correo no se ve bien.").max(120)]).transform((e) => e.toLowerCase()),
  activo: z.boolean(),
});

export async function guardarRepartidor(datos: z.input<typeof Esquema>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const { id, ...fila } = leido.data;
  const sb = supabaseDeServicioObligatorio();
  const demo = veDemo(a);
  // Con otro correo entra otra persona: la cuenta anterior deja de ver los envíos.
  const { data: antes } = id ? await sb.from("repartidores").select("email").eq("id", id).eq("es_demo", demo).maybeSingle() : { data: null };
  const suelta = antes && antes.email !== fila.email ? { user_id: null, disponible_hasta: null } : {};
  const { error } = id ? await sb.from("repartidores").update({ ...fila, ...suelta }).eq("id", id).eq("es_demo", demo) : await sb.from("repartidores").insert({ ...fila, es_demo: demo });
  if (error?.code === "23505") return { error: "Ya hay un repartidor con ese correo." };
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/repartidores/guardar", error, usuarioId: a.user_id });
    return { error: FALLO };
  }
  revalidatePath("/panel/repartidores");
  revalidatePath("/panel");
  return {};
}

export async function responderPostulacion(id: string, si: boolean): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  try {
    if (!(await resolverPostulacion(String(id), si === true, veDemo(a)))) return { error: "Esa postulación ya no está. Recarga la página." };
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "panel/repartidores/postulacion", error: e, usuarioId: a.user_id });
    return { error: FALLO };
  }
  revalidatePath("/panel/repartidores");
  revalidatePath("/panel");
  return {};
}

/** Cierra la cuenta de un repartidor: paga solo los despachos entregados que se ven en pantalla, no uno que entró recién. */
export async function pagarRepartidor(repartidorId: string, pedidos: string[]): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const ids = z.array(z.uuid()).min(1).max(500).safeParse(pedidos);
  if (!ids.success) return { error: "No hay despachos que pagar." };
  const ahora = new Date().toISOString();
  const { error } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .update({ repartidor_pagado_en: ahora })
    .in("id", ids.data)
    .eq("repartidor_id", repartidorId)
    .eq("es_demo", veDemo(a))
    .eq("estado", "entregado")
    .is("repartidor_pagado_en", null);
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/repartidores/pagar", error, usuarioId: a.user_id });
    return { error: FALLO };
  }
  revalidatePath("/panel/repartidores");
  return {};
}
