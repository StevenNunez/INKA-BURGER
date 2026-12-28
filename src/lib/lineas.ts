/** Las líneas de un pedido como se leen en la plancha: cada producto con lo que se le agrega. */
export type Linea = { nombre: string; cantidad: number; nota: string | null; tipo: string; para?: string | null };

export function agrupar<T extends Linea>(items: T[]) {
  const sueltos = items.filter((i) => i.tipo === "agregado");
  const vistos = new Set<string>();
  const productos = items
    .filter((i) => i.tipo === "producto")
    .map((i) => {
      // Un 2x1 deja dos líneas del mismo producto: los agregados van una sola vez, en la primera.
      const base = i.nombre.replace(/ \(2x1\)$/, "");
      const suyos = vistos.has(base) ? [] : sueltos.filter((a) => a.para === base);
      vistos.add(base);
      return { ...i, agregados: suyos };
    });
  return { productos, salsas: items.filter((i) => i.tipo === "salsa_extra") };
}
