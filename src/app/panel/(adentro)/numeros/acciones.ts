"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const Lista = z.array(z.object({ nombre: z.string().trim().min(2, "Cada gasto necesita un nombre.").max(60), monto: z.number().int().min(0).max(100_000_000) })).max(40);

/** Reemplaza la lista de gastos fijos del mes. */
export async function guardarGastos(datos: z.input<typeof Lista>): Promise<{ error?: string }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = Lista.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los gastos." };
  const sb = supabaseDeServicioObligatorio();
  // Primero entra la lista nueva y después sale la vieja: si algo falla en medio, no se pierde nada.
  const { data: viejos, error: e1 } = await sb.from("gastos_fijos").select("id");
  const { error: e2 } = !e1 && leido.data.length ? await sb.from("gastos_fijos").insert(leido.data.map((g, i) => ({ ...g, orden: i }))) : { error: null };
  const { error: e3 } = !e1 && !e2 && viejos?.length ? await sb.from("gastos_fijos").delete().in("id", viejos.map((x) => x.id)) : { error: null };
  const error = e1 ?? e2 ?? e3;
  if (error) {
    await anotarError({ origen: "servidor", donde: "panel/numeros/gastos", error, usuarioId: a.user_id });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  revalidatePath("/panel/numeros");
  return {};
}
