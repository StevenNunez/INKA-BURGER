"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError, slug } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string; id?: string };

const FilaReceta = z.object({ insumoId: z.string().uuid(), cantidad: z.number().positive().max(100000) });

const EsquemaProducto = z.object({
  id: z.string().max(60).optional(),
  nombre: z.string().trim().min(2, "Ponle nombre.").max(60),
  categoria: z.enum(["burger", "sandwich", "combo"]),
  descripcion: z.string().trim().max(400),
  precio: z.number().int().min(1, "El precio tiene que ser mayor que cero.").max(1_000_000),
  etiqueta: z.string().trim().max(20).nullable(),
  destacado: z.boolean(),
  orden: z.number().int().min(0).max(9999),
  receta: z.array(FilaReceta).max(40),
  componentes: z.array(z.object({ productoId: z.string().min(1), cantidad: z.number().int().min(1).max(10) })).max(10),
});

function listo() {
  updateTag("carta");
  revalidatePath("/panel/carta");
}

async function fallo(donde: string, error: unknown, usuarioId: string): Promise<Resultado> {
  await anotarError({ origen: "servidor", donde, error, usuarioId });
  return { error: "No se pudo guardar. Prueba de nuevo." };
}

export async function guardarProducto(datos: z.input<typeof EsquemaProducto>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaProducto.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const p = leido.data;
  const sb = supabaseDeServicioObligatorio();

  let id = p.id;
  if (!id) {
    const base = slug(p.nombre) || "producto";
    const { data: ya } = await sb.from("productos").select("id").like("id", `${base}%`);
    const usados = new Set((ya ?? []).map((x) => x.id));
    id = base;
    for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
  }
  if (p.componentes.some((c) => c.productoId === id)) return { error: "Un combo no puede incluirse a sí mismo." };
  if (p.categoria === "combo" && p.componentes.length === 0) return { error: "Elige qué productos trae el combo." };

  const fila = {
    id,
    nombre: p.nombre,
    categoria: p.categoria,
    descripcion: p.descripcion,
    precio: p.precio,
    etiqueta: p.etiqueta || null,
    destacado: p.destacado,
    orden: p.orden,
    actualizado: new Date().toISOString(),
  };
  const { error } = p.id ? await sb.from("productos").update(fila).eq("id", id) : await sb.from("productos").insert(fila);
  if (error) return fallo("panel/carta/guardar", error, a.user_id);

  const componentes = p.categoria === "combo" ? p.componentes : [];
  const c1 = componentes.length
    ? await sb.from("combo_componentes").upsert(componentes.map((c) => ({ combo_id: id, producto_id: c.productoId, cantidad: c.cantidad })), { onConflict: "combo_id,producto_id" })
    : { error: null };
  let sobran = sb.from("combo_componentes").delete().eq("combo_id", id);
  if (componentes.length) sobran = sobran.not("producto_id", "in", `(${componentes.map((c) => `"${c.productoId.replace(/["\\]/g, "")}"`).join()})`);
  const e = (await guardarReceta("producto", id, p.receta)) ?? c1.error ?? (await sobran).error;
  if (e) return fallo("panel/carta/receta", e, a.user_id);

  listo();
  return { id };
}

/** Guarda la receta nueva y después saca lo que sobra: si algo falla en medio, nunca queda sin receta. */
async function guardarReceta(tipo: "producto" | "salsa", id: string, receta: { insumoId: string; cantidad: number }[]) {
  const sb = supabaseDeServicioObligatorio();
  const filas = sumarRepetidos(receta).map((r) => ({ item_tipo: tipo, item_id: id, insumo_id: r.insumoId, cantidad: r.cantidad }));
  if (filas.length) {
    const { error } = await sb.from("recetas").upsert(filas, { onConflict: "item_tipo,item_id,insumo_id" });
    if (error) return error;
  }
  let sobran = sb.from("recetas").delete().eq("item_tipo", tipo).eq("item_id", id);
  if (filas.length) sobran = sobran.not("insumo_id", "in", `(${filas.map((f) => f.insumo_id).join()})`);
  return (await sobran).error;
}

/** Si la misma fila de insumo viene dos veces, se suma en una. */
function sumarRepetidos(filas: { insumoId: string; cantidad: number }[]) {
  const m = new Map<string, number>();
  for (const f of filas) m.set(f.insumoId, (m.get(f.insumoId) ?? 0) + f.cantidad);
  return [...m].map(([insumoId, cantidad]) => ({ insumoId, cantidad }));
}

export async function cambiarProducto(id: string, campo: "activo" | "agotado" | "destacado", valor: boolean): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const { error } = await supabaseDeServicioObligatorio()
    .from("productos")
    .update({ [campo]: valor, actualizado: new Date().toISOString() })
    .eq("id", id);
  if (error) return fallo("panel/carta/cambiar", error, a.user_id);
  listo();
  return {};
}

const TIPOS_FOTO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function subirFoto(formulario: FormData): Promise<Resultado & { url?: string }> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const archivo = formulario.get("foto");
  const productoId = String(formulario.get("productoId") ?? "");
  if (!(archivo instanceof File) || !productoId) return { error: "Elige una foto." };
  const ext = TIPOS_FOTO[archivo.type];
  if (!ext) return { error: "La foto tiene que ser JPG, PNG o WEBP." };
  if (archivo.size > 4 * 1024 * 1024) return { error: "La foto pesa más de 4 MB. Achícala un poco." };

  const sb = supabaseDeServicioObligatorio();
  const ruta = `productos/${slug(productoId)}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("carta").upload(ruta, archivo, { contentType: archivo.type, cacheControl: "31536000" });
  if (error) return fallo("panel/carta/foto", error, a.user_id);
  const url = sb.storage.from("carta").getPublicUrl(ruta).data.publicUrl;
  const { error: e2 } = await sb.from("productos").update({ foto: url, actualizado: new Date().toISOString() }).eq("id", productoId);
  if (e2) return fallo("panel/carta/foto-guardar", e2, a.user_id);
  listo();
  return { url };
}

const EsquemaSalsa = z.object({
  id: z.string().max(60).optional(),
  nombre: z.string().trim().min(2, "Ponle nombre.").max(40),
  descripcion: z.string().trim().max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elige un color."),
  precio_extra: z.number().int().min(0).max(100000),
  activo: z.boolean(),
  receta: z.array(FilaReceta).max(20),
});

export async function guardarSalsa(datos: z.input<typeof EsquemaSalsa>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaSalsa.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const s = leido.data;
  const sb = supabaseDeServicioObligatorio();
  const id = s.id ?? (slug(s.nombre) || `salsa-${Date.now()}`);
  const fila = { id, nombre: s.nombre, descripcion: s.descripcion, color: s.color, precio_extra: s.precio_extra, activo: s.activo };
  const { error } = s.id ? await sb.from("salsas").update(fila).eq("id", id) : await sb.from("salsas").insert({ ...fila, orden: 100 });
  if (error) return fallo("panel/carta/salsa", error, a.user_id);
  const e2 = await guardarReceta("salsa", id, s.receta);
  if (e2) return fallo("panel/carta/salsa-receta", e2, a.user_id);
  listo();
  return { id };
}

const EsquemaZona = z.object({
  id: z.string().max(60).optional(),
  nombre: z.string().trim().min(2, "Ponle nombre.").max(40),
  hastaKm: z.number({ error: "Escribe hasta cuántos kilómetros llega." }).positive("Escribe hasta cuántos kilómetros llega.").max(50),
  costo: z.number().int().min(0).max(100000),
  activo: z.boolean(),
});

export async function guardarZona(datos: z.input<typeof EsquemaZona>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = EsquemaZona.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const z0 = leido.data;
  const sb = supabaseDeServicioObligatorio();
  const id = z0.id ?? (slug(z0.nombre) || `zona-${Date.now()}`);
  const fila = { id, nombre: z0.nombre, detalle: `Hasta ${z0.hastaKm.toLocaleString("es-CL")} km del local`, hasta_km: z0.hastaKm, costo: z0.costo, activo: z0.activo };
  const { error } = z0.id ? await sb.from("zonas_despacho").update(fila).eq("id", id) : await sb.from("zonas_despacho").insert({ ...fila, orden: 100 });
  if (error) return fallo("panel/carta/zona", error, a.user_id);
  listo();
  return { id };
}
