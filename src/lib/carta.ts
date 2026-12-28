import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { momentoDeChile, ofertaMasTardeHoy, ofertaTerminada, ofertaVigente, precioDeVitrina } from "./ofertas";
import type { Agregado, Carta, Oferta, Producto, Salsa } from "./tipos";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";

/** La carta para mostrar: guardada unos minutos. Se invalida (tag "carta") al venderse algo o al editarla. */
export async function obtenerCarta(): Promise<Carta> {
  "use cache";
  cacheLife("minutes");
  cacheTag("carta");
  const carta = await leerCarta();
  // Dentro de la caché se puede mirar el reloj: el precio con oferta queda fijo hasta que la carta se renueva (cada minuto).
  const m = momentoDeChile();
  return {
    ...carta,
    productos: carta.productos.map((p) => ({ ...p, vitrina: precioDeVitrina(p, carta.ofertas, m) })),
    ofertasVigentes: carta.ofertas.filter((o) => ofertaVigente(o, m)).map((o) => o.id),
    ofertasMasTarde: carta.ofertas.filter((o) => ofertaMasTardeHoy(o, m)).map((o) => o.id),
    ofertasTerminadas: carta.ofertas.filter((o) => ofertaTerminada(o, m)).map((o) => o.id),
  };
}

type FilaProducto = Omit<Producto, "agotado" | "incluye"> & { agotado: boolean };
type FilaSalsa = Omit<Salsa, "agotado">;

/** La carta recién leída de la base: la que se usa para cobrar. */
export async function leerCarta(): Promise<Carta> {
  const sb = supabaseDeServicioObligatorio();
  const [p, s, z, o, c, i, r, g] = await Promise.all([
    sb.from("productos").select("id, categoria, nombre, descripcion, precio, foto, etiqueta, destacado, orden, agotado").eq("activo", true).order("orden"),
    sb.from("salsas").select("id, nombre, descripcion, color, precio_extra, orden").eq("activo", true).order("orden"),
    sb.from("zonas_despacho").select("id, nombre, detalle, hasta_km, costo, orden").eq("activo", true).order("orden"),
    sb.from("ofertas").select("*").eq("activo", true),
    sb.from("combo_componentes").select("combo_id, producto_id, cantidad"),
    sb.from("insumos").select("id, stock"),
    sb.from("recetas").select("item_tipo, item_id, insumo_id, cantidad"),
    sb.from("agregados").select("id, nombre, precio, orden").eq("activo", true).order("orden"),
  ]);
  const error = p.error ?? s.error ?? z.error ?? o.error ?? c.error ?? i.error ?? r.error ?? g.error;
  if (error) throw new Error(`No se pudo leer la carta: ${error.message}`);

  const filas = (p.data ?? []) as FilaProducto[];
  const componentes = (c.data ?? []) as { combo_id: string; producto_id: string; cantidad: number }[];
  const stock = new Map((i.data ?? []).map((x) => [x.id as string, Number(x.stock)]));
  const recetas = (r.data ?? []) as { item_tipo: "producto" | "salsa" | "agregado"; item_id: string; insumo_id: string; cantidad: number }[];

  const faltaInsumo = (tipo: "producto" | "salsa" | "agregado", id: string, veces = 1, acumulado = new Map<string, number>()) => {
    for (const x of recetas) if (x.item_tipo === tipo && x.item_id === id) acumulado.set(x.insumo_id, (acumulado.get(x.insumo_id) ?? 0) + Number(x.cantidad) * veces);
    return acumulado;
  };
  const alcanza = (necesita: Map<string, number>) => [...necesita].every(([insumo, cant]) => (stock.get(insumo) ?? 0) >= cant);

  const porId = new Map(filas.map((f) => [f.id, f]));
  const productos: Producto[] = filas.map((f) => {
    const mios = componentes.filter((x) => x.combo_id === f.id);
    const necesita = faltaInsumo("producto", f.id);
    for (const m of mios) faltaInsumo("producto", m.producto_id, m.cantidad, necesita);
    const componenteFuera = mios.some((m) => !porId.has(m.producto_id) || porId.get(m.producto_id)!.agotado);
    return {
      ...f,
      agotado: f.agotado || componenteFuera || !alcanza(necesita),
      ...(f.categoria === "combo"
        ? { incluye: mios.map((m) => ({ productoId: m.producto_id, nombre: porId.get(m.producto_id)?.nombre ?? "—", cantidad: m.cantidad })) }
        : {}),
    };
  });
  const salsas: Salsa[] = ((s.data ?? []) as FilaSalsa[]).map((x) => ({ ...x, agotado: !alcanza(faltaInsumo("salsa", x.id)) }));

  const agregados: Agregado[] = ((g.data ?? []) as Omit<Agregado, "agotado">[]).map((x) => ({ ...x, agotado: !alcanza(faltaInsumo("agregado", x.id)) }));

  return { productos, salsas, agregados, zonas: z.data ?? [], ofertas: (o.data ?? []) as Oferta[] } as Carta;
}
