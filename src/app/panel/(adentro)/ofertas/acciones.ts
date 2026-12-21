"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string };

function listo() {
  updateTag("carta");
  revalidatePath("/panel/ofertas");
}

async function fallo(donde: string, error: unknown, usuarioId: string): Promise<Resultado> {
  await anotarError({ origen: "servidor", donde, error, usuarioId });
  return { error: "No se pudo guardar. Prueba de nuevo." };
}

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();

const EsquemaOferta = z
  .object({
    id: z.string().uuid().optional(),
    nombre: z.string().trim().min(2, "Ponle un nombre a la oferta (lo ve el cliente).").max(60),
    tipo: z.enum(["precio", "porcentaje", "2x1"]),
    producto_id: z.string().nullable(),
    precio_oferta: z.number().int().positive().nullable(),
    porcentaje: z.number().int().min(1).max(90).nullable(),
    desde: fecha,
    hasta: fecha,
    dias: z.array(z.number().int().min(1).max(7)).nullable(),
    hora_desde: z.number().int().min(0).max(1439).nullable(),
    hora_hasta: z.number().int().min(1).max(1440).nullable(),
  })
  .superRefine((o, ctx) => {
    if ((o.tipo === "precio" || o.tipo === "2x1") && !o.producto_id) ctx.addIssue({ code: "custom", message: "Elige el producto de la oferta." });
    if (o.tipo === "precio" && !o.precio_oferta) ctx.addIssue({ code: "custom", message: "Escribe el precio de oferta." });
    if (o.tipo === "porcentaje" && !o.porcentaje) ctx.addIssue({ code: "custom", message: "Escribe el porcentaje de descuento (1 a 90)." });
    if (o.desde && o.hasta && o.hasta < o.desde) ctx.addIssue({ code: "custom", message: "La fecha de término es anterior a la de inicio." });
    if ((o.hora_desde === null) !== (o.hora_hasta === null)) ctx.addIssue({ code: "custom", message: "Pon las dos horas, o ninguna." });
    if (o.hora_desde !== null && o.hora_hasta !== null && o.hora_desde >= o.hora_hasta) ctx.addIssue({ code: "custom", message: "La hora de término tiene que ser después de la de inicio." });
  });

export async function guardarOferta(datos: z.input<typeof EsquemaOferta>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaOferta.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const { id, ...o } = leido.data;
  const sb = supabaseDeServicioObligatorio();

  if (o.tipo === "precio" && o.producto_id) {
    const { data: p } = await sb.from("productos").select("precio").eq("id", o.producto_id).maybeSingle();
    if (p && o.precio_oferta! >= p.precio) return { error: "El precio de oferta tiene que ser menor que el precio normal." };
  }
  const fila = {
    ...o,
    producto_id: o.tipo === "porcentaje" ? o.producto_id || null : o.producto_id,
    precio_oferta: o.tipo === "precio" ? o.precio_oferta : null,
    porcentaje: o.tipo === "porcentaje" ? o.porcentaje : null,
    dias: o.dias?.length && o.dias.length < 7 ? o.dias : null,
  };
  const { error } = id ? await sb.from("ofertas").update(fila).eq("id", id) : await sb.from("ofertas").insert(fila);
  if (error) return fallo("panel/ofertas/guardar", error, a.user_id);
  listo();
  return {};
}

export async function cambiarOferta(id: string, activo: boolean): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const { error } = await supabaseDeServicioObligatorio().from("ofertas").update({ activo }).eq("id", id);
  if (error) return fallo("panel/ofertas/cambiar", error, a.user_id);
  listo();
  return {};
}

export async function borrarOferta(id: string): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const { error } = await supabaseDeServicioObligatorio().from("ofertas").delete().eq("id", id);
  if (error) return fallo("panel/ofertas/borrar", error, a.user_id);
  listo();
  return {};
}

const EsquemaCupon = z
  .object({
    codigo: z
      .string()
      .trim()
      .transform((c) => c.toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{3,20}$/, "El código va con letras y números, sin espacios (3 a 20).")),
    tipo: z.enum(["porcentaje", "monto"]),
    valor: z.number().int().positive("Escribe cuánto descuenta."),
    minimo: z.number().int().min(0),
    desde: fecha,
    hasta: fecha,
    usos_max: z.number().int().positive().nullable(),
    nuevo: z.boolean(),
  })
  .superRefine((c, ctx) => {
    if (c.tipo === "porcentaje" && c.valor > 90) ctx.addIssue({ code: "custom", message: "El porcentaje no puede pasar de 90." });
    if (c.desde && c.hasta && c.hasta < c.desde) ctx.addIssue({ code: "custom", message: "La fecha de término es anterior a la de inicio." });
  });

export async function guardarCupon(datos: z.input<typeof EsquemaCupon>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaCupon.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const { nuevo, ...c } = leido.data;
  const sb = supabaseDeServicioObligatorio();
  const { error } = nuevo ? await sb.from("cupones").insert(c) : await sb.from("cupones").update(c).eq("codigo", c.codigo);
  if (error) return error.code === "23505" ? { error: "Ya existe un cupón con ese código." } : fallo("panel/cupones/guardar", error, a.user_id);
  revalidatePath("/panel/ofertas");
  return {};
}

export async function cambiarCupon(codigo: string, activo: boolean): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const { error } = await supabaseDeServicioObligatorio().from("cupones").update({ activo }).eq("codigo", codigo);
  if (error) return fallo("panel/cupones/cambiar", error, a.user_id);
  revalidatePath("/panel/ofertas");
  return {};
}
