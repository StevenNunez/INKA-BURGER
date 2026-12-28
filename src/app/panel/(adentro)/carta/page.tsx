import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { calculadoraDeCostos, type FilaCombo, type FilaReceta, type InsumoCosto } from "@/lib/costos";
import { exigirPersonal } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { EsqueletoSeccion, Hoja } from "../../ui";
import EditorCarta, { type AgregadoAdmin, type ProductoAdmin, type SalsaAdmin, type ZonaAdmin } from "./EditorCarta";

export const metadata: Metadata = { title: "Carta · Panel" };

export default function PaginaCarta() {
  return (
    <SeccionPanel>
      <Hoja>
        <Suspense
          fallback={
            <EsqueletoQueSale>
              <EsqueletoSeccion />
            </EsqueletoQueSale>
          }
        >
          <Revelar>
            <Carta />
          </Revelar>
        </Suspense>
      </Hoja>
    </SeccionPanel>
  );
}

async function Carta() {
  await exigirPersonal(true);
  const sb = supabaseDeServicioObligatorio();
  const [p, s, z, i, r, c, g] = await Promise.all([
    sb.from("productos").select("id, categoria, nombre, descripcion, precio, foto, etiqueta, destacado, orden, activo, agotado").order("categoria").order("orden"),
    sb.from("salsas").select("id, nombre, descripcion, color, precio_extra, orden, activo").order("orden"),
    sb.from("zonas_despacho").select("id, nombre, hasta_km, costo, pago_repartidor, orden, activo").order("hasta_km"),
    sb.from("insumos").select("id, nombre, unidad, costo_unitario, stock, stock_minimo").eq("activo", true).order("nombre"),
    sb.from("recetas").select("item_tipo, item_id, insumo_id, cantidad"),
    sb.from("combo_componentes").select("combo_id, producto_id, cantidad"),
    sb.from("agregados").select("id, nombre, precio, activo").order("orden"),
  ]);
  const error = p.error ?? s.error ?? z.error ?? i.error ?? r.error ?? c.error ?? g.error;
  if (error) throw error;

  const insumos = (i.data ?? []).map((x) => ({ ...x, costo_unitario: Number(x.costo_unitario), stock: Number(x.stock), stock_minimo: Number(x.stock_minimo) })) as InsumoCosto[];
  const recetas = (r.data ?? []) as FilaReceta[];
  const combos = (c.data ?? []) as FilaCombo[];
  const { costoDe, tieneReceta } = calculadoraDeCostos(insumos, recetas, combos);

  const receta = (tipo: "producto" | "salsa" | "agregado", id: string) =>
    recetas.filter((x) => x.item_tipo === tipo && x.item_id === id).map((x) => ({ insumoId: x.insumo_id, cantidad: String(Number(x.cantidad)) }));

  const productos: ProductoAdmin[] = (p.data ?? []).map((x) => ({
    ...x,
    costo: tieneReceta("producto", x.id) ? Math.round(costoDe("producto", x.id)) : null,
    receta: receta("producto", x.id),
    componentes: combos.filter((k) => k.combo_id === x.id).map((k) => ({ productoId: k.producto_id, cantidad: k.cantidad })),
  }));
  const salsas: SalsaAdmin[] = (s.data ?? []).map((x) => ({
    ...x,
    costo: tieneReceta("salsa", x.id) ? Math.round(costoDe("salsa", x.id)) : null,
    receta: receta("salsa", x.id),
  }));

  const agregados: AgregadoAdmin[] = (g.data ?? []).map((x) => ({ ...x, costo: tieneReceta("agregado", x.id) ? Math.round(costoDe("agregado", x.id)) : null, receta: receta("agregado", x.id) }));

  return <EditorCarta agregados={agregados} productos={productos} salsas={salsas} zonas={(z.data ?? []) as ZonaAdmin[]} insumos={insumos} />;
}
