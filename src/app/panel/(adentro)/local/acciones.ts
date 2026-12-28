"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { rutValido } from "@/lib/local";
import { horaDeChile, inicioDelDia, sumarDias } from "@/lib/negocio";
import { adminOError } from "@/lib/panel";
import { personalActual, supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string };

const Turno = z
  .object({ abre: z.number().int().min(0).max(1439), cierra: z.number().int().min(1).max(1440) })
  .refine((t) => t.cierra - t.abre >= 60, "Revisa el horario: el cierre tiene que ser al menos una hora después de abrir. Lo más tarde es medianoche (00:00).");
const Fecha = z.string().refine((f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)), "Elige la fecha de cada día que no abren.");
const Demora = z.string().trim().regex(/^\d{1,3}( a \d{1,3})?$/, "Escribe los minutos así: 20 a 30.");

const Esquema = z.object({
  horario: z.array(Turno.nullable()).length(7),
  cierres: z
    .array(z.object({ desde: Fecha, hasta: Fecha, motivo: z.string().trim().max(40) }).refine((c) => c.hasta >= c.desde, "Un cierre termina antes de empezar: revisa sus fechas."))
    .max(40, "Son demasiados días cerrados. Junta los seguidos en uno solo."),
  telefono: z.string().trim().refine((t) => !t || /^\+?\d{8,15}$/.test(t.replace(/[\s()-]/g, "")), "Escribe un teléfono válido, por ejemplo +56 9 1234 5678."),
  instagram: z
    .string()
    .trim()
    .transform((t) => t.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, ""))
    .refine((u) => /^[a-zA-Z0-9._]{0,30}$/.test(u), "Escribe el usuario de Instagram, por ejemplo @inkaburger.")
    .transform((u) => (u ? `https://www.instagram.com/${u}/` : "")),
  razonSocial: z.string().trim().max(120),
  rut: z
    .string()
    .trim()
    .refine((r) => !r || rutValido(r) !== null, "Ese RUT no es válido: revisa los números y el dígito final.")
    .transform((r) => (r ? rutValido(r)! : "")),
  demora: z.object({ delivery: Demora }),
  transferencia: z
    .object({
      activa: z.boolean(),
      titular: z.string().trim().max(80),
      rut: z.string().trim().refine((r) => !r || rutValido(r) !== null, "El RUT de la cuenta no es válido.").transform((r) => (r ? rutValido(r)! : "")),
      banco: z.string().trim().max(40),
      tipo: z.string().trim().max(40),
      numero: z.string().trim().max(30).regex(/^[\d\s-]*$/, "El número de cuenta va solo con números."),
      correo: z.string().trim().max(120).refine((c) => !c || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c), "El correo de la cuenta no se ve bien."),
    })
    .refine((t) => !t.activa || (t.titular && t.rut && t.banco && t.tipo && t.numero), "Para recibir transferencias faltan datos de la cuenta: titular, RUT, banco, tipo y número."),
});
export type DatosDelLocal = z.input<typeof Esquema>;

/** Guarda en la fila única y renueva el sitio al tiro. */
async function guardar(cambio: Record<string, unknown>, donde: string, usuarioId: string): Promise<Resultado> {
  const { data, error } = await supabaseDeServicioObligatorio()
    .from("ajustes_local")
    .update({ ...cambio, actualizado: new Date().toISOString() })
    .eq("id", 1)
    .select("id")
    .maybeSingle();
  if (error || !data) {
    await anotarError({ origen: "servidor", donde, error: error ?? new Error("Falta la fila de ajustes_local"), usuarioId });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  updateTag("local");
  revalidatePath("/panel", "layout");
  return {};
}

export async function guardarLocal(datos: DatosDelLocal): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = Esquema.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const d = leido.data;
  const hoy = horaDeChile().fecha;
  return guardar(
    {
      horario: d.horario,
      // Los que ya pasaron no hacen falta.
      cierres: d.cierres.filter((c) => c.hasta >= hoy).sort((x, y) => x.desde.localeCompare(y.desde)),
      telefono: d.telefono,
      instagram: d.instagram,
      razon_social: d.razonSocial,
      rut: d.rut,
      demora_delivery: d.demora.delivery,
      transferencia: d.transferencia,
    },
    "panel/local/guardar",
    a.user_id,
  );
}

export type Pausar = "30" | "60" | "hoy" | "sin-hora" | "reanudar";

/** Pausa o reanuda los pedidos. La usa cualquiera del turno: es quien sabe si no dan abasto. */
export async function pausarPedidos(cuanto: Pausar): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: "Tu sesión expiró. Vuelve a entrar." };
  const hasta: Record<Pausar, () => { hasta: string | null } | null> = {
    "30": () => ({ hasta: new Date(Date.now() + 30 * 60_000).toISOString() }),
    "60": () => ({ hasta: new Date(Date.now() + 60 * 60_000).toISOString() }),
    hoy: () => ({ hasta: inicioDelDia(sumarDias(horaDeChile().fecha, 1)).toISOString() }),
    "sin-hora": () => ({ hasta: null }),
    reanudar: () => null,
  };
  if (!Object.hasOwn(hasta, cuanto)) return { error: "Elige por cuánto rato." };
  return guardar({ pausa: hasta[cuanto]() }, "panel/pausar", persona.user_id);
}

/** Hora peak: suma minutos a la demora que ve el cliente, por una hora. Se quita sola. */
export async function horaPeak(minutos: 0 | 15 | 30): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: "Tu sesión expiró. Vuelve a entrar." };
  if (![0, 15, 30].includes(minutos)) return { error: "Elige cuántos minutos." };
  return guardar({ demora_extra: minutos ? { minutos, hasta: new Date(Date.now() + 3600_000).toISOString() } : null }, "panel/hora-peak", persona.user_id);
}

/** Cuántos pedidos aguanta la plancha cada 15 minutos. Null: sin tope. */
export async function ponerTope(tope: number | null): Promise<Resultado> {
  const persona = await personalActual();
  if (!persona) return { error: "Tu sesión expiró. Vuelve a entrar." };
  if (tope !== null && (!Number.isInteger(tope) || tope < 1 || tope > 200)) return { error: "El tope va de 1 a 200 pedidos." };
  return guardar({ tope_pedidos: tope }, "panel/tope", persona.user_id);
}
