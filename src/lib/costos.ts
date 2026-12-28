/**
 * Costo de cada producto según su receta y el costo actual de sus insumos,
 * y su margen. Sin base de datos: recibe las filas ya leídas.
 */

export type InsumoCosto = { id: string; nombre: string; unidad: string; costo_unitario: number; stock: number; stock_minimo: number };
export type FilaReceta = { item_tipo: "producto" | "salsa" | "agregado"; item_id: string; insumo_id: string; cantidad: number };
export type FilaCombo = { combo_id: string; producto_id: string; cantidad: number };

export function calculadoraDeCostos(insumos: InsumoCosto[], recetas: FilaReceta[], combos: FilaCombo[]) {
  const costoInsumo = new Map(insumos.map((i) => [i.id, Number(i.costo_unitario)]));
  const memo = new Map<string, number>();

  const costoDe = (tipo: "producto" | "salsa" | "agregado", id: string, visitados = new Set<string>()): number => {
    const clave = `${tipo}:${id}`;
    if (memo.has(clave)) return memo.get(clave)!;
    if (visitados.has(clave)) return 0; // un combo que se incluye a sí mismo no suma dos veces
    visitados.add(clave);
    let total = 0;
    for (const r of recetas) if (r.item_tipo === tipo && r.item_id === id) total += Number(r.cantidad) * (costoInsumo.get(r.insumo_id) ?? 0);
    if (tipo === "producto") for (const c of combos) if (c.combo_id === id) total += c.cantidad * costoDe("producto", c.producto_id, visitados);
    memo.set(clave, total);
    return total;
  };

  const tieneReceta = (tipo: "producto" | "salsa" | "agregado", id: string) =>
    recetas.some((r) => r.item_tipo === tipo && r.item_id === id) || (tipo === "producto" && combos.some((c) => c.combo_id === id));

  return { costoDe, tieneReceta };
}

/** Margen sobre el precio de venta (el precio publicado, con IVA incluido). */
export const margen = (precio: number, costo: number) => (precio > 0 ? ((precio - costo) / precio) * 100 : 0);

/** Precio para lograr un margen, redondeado a la decena (los precios terminan en 0). */
export const precioParaMargen = (costo: number, pct: number) => (pct >= 100 || costo <= 0 ? 0 : Math.ceil(costo / (1 - pct / 100) / 10) * 10);

export function nivelDeMargen(pct: number): { texto: string; clase: string } {
  if (pct < 0) return { texto: "Pérdida", clase: "bg-tomate text-white" };
  if (pct < 40) return { texto: "Bajo", clase: "bg-aviso/20 text-aviso" };
  if (pct < 60) return { texto: "Justo", clase: "bg-pan/20 text-ambar" };
  if (pct < 70) return { texto: "Bueno", clase: "bg-lechuga/20 text-exito" };
  return { texto: "Muy bueno", clase: "bg-lechuga text-carbon" };
}

const UNIDADES: Record<string, { corta: string; decimales: number }> = {
  unidad: { corta: "u", decimales: 0 },
  kg: { corta: "kg", decimales: 3 },
  g: { corta: "g", decimales: 0 },
  litro: { corta: "L", decimales: 3 },
  ml: { corta: "ml", decimales: 0 },
};

/** "1,25 kg" · "12 u" */
export function cantidadConUnidad(n: number, unidad: string) {
  const u = UNIDADES[unidad] ?? { corta: unidad, decimales: 2 };
  return `${new Intl.NumberFormat("es-CL", { maximumFractionDigits: u.decimales }).format(n)} ${u.corta}`;
}

/** Costo por unidad con los decimales que importan: $0,52 por g · $1.250 por u. */
export function costoPorUnidad(costo: number, unidad: string) {
  const u = UNIDADES[unidad] ?? { corta: unidad, decimales: 2 };
  const f = new Intl.NumberFormat("es-CL", { maximumFractionDigits: costo < 10 ? 2 : 0 }).format(costo);
  return `$${f} / ${u.corta}`;
}
