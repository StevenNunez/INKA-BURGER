import type { Oferta } from "./tipos";

type ConFoto = { id: string; nombre: string; precio: number; foto: string | null; destacado?: boolean };

/** La foto de una promo: la suya, la del producto o, si es de toda la carta, la de la burger estrella. */
export function fotoDePromo(o: Oferta, productos: ConFoto[]): string | null {
  if (o.foto) return o.foto;
  const suya = productos.find((p) => p.id === o.producto_id)?.foto;
  return suya ?? productos.find((p) => p.destacado && p.foto)?.foto ?? productos.find((p) => p.foto)?.foto ?? null;
}

/**
 * La imagen que sale al compartir el link. WhatsApp la guarda por dirección: la versión cambia
 * cuando cambia algo de lo que muestra, para que no quede pegada la anterior.
 */
export function rutaImagenPromo(o: Oferta, productos: ConFoto[]) {
  const p = productos.find((x) => x.id === o.producto_id);
  let h = 5381;
  for (const c of JSON.stringify([o.nombre, o.tipo, o.precio_oferta, o.porcentaje, !!o.fin, p?.nombre, p?.precio, fotoDePromo(o, productos)])) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return `/promos/${o.slug}/foto.jpg?v=${h.toString(36)}`;
}
