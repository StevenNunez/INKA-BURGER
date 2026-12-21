"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string };

function listo() {
  updateTag("carta"); // el stock decide qué se agota en la carta
  revalidatePath("/panel/insumos");
  revalidatePath("/panel/carta");
}

async function fallo(donde: string, error: unknown, usuarioId: string): Promise<Resultado> {
  const mensaje = typeof error === "object" && error && "message" in error ? String(error.message) : "";
  // Los errores con explicación vienen de las funciones de la base (raise exception): se muestran tal cual.
  if (/cantidad|costo|stock|insumo/i.test(mensaje) && mensaje.length < 120) return { error: mensaje };
  await anotarError({ origen: "servidor", donde, error, usuarioId });
  return { error: "No se pudo guardar. Prueba de nuevo." };
}

const EsquemaInsumo = z.object({
  id: z.string().uuid().optional(),
  nombre: z.string().trim().min(2, "Ponle nombre.").max(60),
  unidad: z.enum(["unidad", "kg", "g", "litro", "ml"]),
  stock_minimo: z.number().min(0).max(1_000_000),
  activo: z.boolean(),
  // Solo al crear: con cuánto parte y cuánto costó.
  stock_inicial: z.number().min(0).max(1_000_000).optional(),
  costo_inicial: z.number().int().min(0).max(100_000_000).optional(),
});

export async function guardarInsumo(datos: z.input<typeof EsquemaInsumo>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaInsumo.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const d = leido.data;
  const sb = supabaseDeServicioObligatorio();
  const fila = { nombre: d.nombre, unidad: d.unidad, stock_minimo: d.stock_minimo, activo: d.activo, actualizado: new Date().toISOString() };

  if (d.id) {
    const { error } = await sb.from("insumos").update(fila).eq("id", d.id);
    if (error) return error.code === "23505" ? { error: "Ya hay un insumo con ese nombre." } : fallo("panel/insumos/editar", error, a.user_id);
  } else {
    const { data, error } = await sb.from("insumos").insert(fila).select("id").single();
    if (error) return error.code === "23505" ? { error: "Ya hay un insumo con ese nombre." } : fallo("panel/insumos/crear", error, a.user_id);
    if (d.stock_inicial && d.stock_inicial > 0) {
      const { error: e2 } = await sb.rpc("registrar_compra", {
        p_insumo: data.id,
        p_cantidad: d.stock_inicial,
        p_costo_total: d.costo_inicial ?? 0,
        p_nota: "Stock inicial",
        p_usuario: a.user_id,
      });
      if (e2) return fallo("panel/insumos/inicial", e2, a.user_id);
    }
  }
  listo();
  return {};
}

const EsquemaCompra = z.object({
  insumoId: z.string().uuid(),
  cantidad: z.number().positive("Escribe cuánto compraste.").max(1_000_000),
  costoTotal: z.number().int().min(0, "Escribe cuánto pagaste.").max(100_000_000),
  nota: z.string().trim().max(200).optional(),
});

export async function registrarCompra(datos: z.input<typeof EsquemaCompra>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaCompra.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const d = leido.data;
  const { error } = await supabaseDeServicioObligatorio().rpc("registrar_compra", {
    p_insumo: d.insumoId,
    p_cantidad: d.cantidad,
    p_costo_total: d.costoTotal,
    p_nota: d.nota ?? "",
    p_usuario: a.user_id,
  });
  if (error) return fallo("panel/insumos/compra", error, a.user_id);
  listo();
  return {};
}

const EsquemaAjuste = z.object({
  insumoId: z.string().uuid(),
  contado: z.number().min(0, "El stock contado no puede ser negativo.").max(1_000_000),
  tipo: z.enum(["ajuste", "merma"]),
  nota: z.string().trim().max(200).optional(),
});

export async function ajustarStock(datos: z.input<typeof EsquemaAjuste>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaAjuste.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const d = leido.data;
  const { error } = await supabaseDeServicioObligatorio().rpc("ajustar_insumo", {
    p_insumo: d.insumoId,
    p_stock_nuevo: d.contado,
    p_tipo: d.tipo,
    p_nota: d.nota ?? "",
    p_usuario: a.user_id,
  });
  if (error) return fallo("panel/insumos/ajuste", error, a.user_id);
  listo();
  return {};
}
