import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { exigirPersonal } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { todas } from "@/lib/todas";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Inventario, { type InsumoFila, type Movimiento } from "./Inventario";

export const metadata: Metadata = { title: "Insumos y stock · Panel" };

const DIAS_CONSUMO = 14;

export default function PaginaInsumos() {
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
            <Contenido />
          </Revelar>
        </Suspense>
      </Hoja>
    </SeccionPanel>
  );
}

/** Fuera del componente: lee la hora actual. */
async function cargar() {
  const sb = supabaseDeServicioObligatorio();
  const desde = new Date(Date.now() - DIAS_CONSUMO * 86_400_000).toISOString();
  const [i, m, v, r, p, s] = await Promise.all([
    sb.from("insumos").select("id, nombre, unidad, stock, stock_minimo, costo_unitario, activo").order("nombre"),
    sb.from("movimientos_insumo").select("id, insumo_id, tipo, cantidad, costo_total, nota, creado_en, pedido_id").neq("tipo", "venta").order("creado_en", { ascending: false }).limit(60),
    todas((a, b) => sb.from("movimientos_insumo").select("insumo_id, cantidad").eq("tipo", "venta").gte("creado_en", desde).order("id").range(a, b)),
    sb.from("recetas").select("item_tipo, item_id, insumo_id"),
    sb.from("productos").select("id, nombre"),
    sb.from("salsas").select("id, nombre"),
  ]);
  const error = i.error ?? m.error ?? v.error ?? r.error ?? p.error ?? s.error;
  if (error) throw error;

  const nombres = new Map<string, string>([...(p.data ?? []).map((x) => [`producto:${x.id}`, x.nombre] as const), ...(s.data ?? []).map((x) => [`salsa:${x.id}`, `Salsa ${x.nombre}`] as const)]);
  const consumo = new Map<string, number>();
  for (const x of v.data ?? []) consumo.set(x.insumo_id, (consumo.get(x.insumo_id) ?? 0) - Number(x.cantidad));

  const insumos: InsumoFila[] = (i.data ?? []).map((x) => {
    const diario = (consumo.get(x.id) ?? 0) / DIAS_CONSUMO;
    const stock = Number(x.stock);
    return {
      id: x.id,
      nombre: x.nombre,
      unidad: x.unidad,
      stock,
      stock_minimo: Number(x.stock_minimo),
      costo_unitario: Number(x.costo_unitario),
      activo: x.activo,
      consumoDiario: diario,
      alcanzaDias: diario > 0 ? Math.max(0, stock / diario) : null,
      usadoEn: (r.data ?? []).filter((y) => y.insumo_id === x.id).map((y) => nombres.get(`${y.item_tipo}:${y.item_id}`) ?? y.item_id),
    };
  });
  const porId = new Map(insumos.map((x) => [x.id, x]));
  const movimientos: Movimiento[] = (m.data ?? []).map((x) => ({
    ...x,
    cantidad: Number(x.cantidad),
    insumo: porId.get(x.insumo_id)?.nombre ?? "—",
    unidad: porId.get(x.insumo_id)?.unidad ?? "",
  }));

  return { insumos, movimientos };
}

async function Contenido() {
  await exigirPersonal(true);
  const { insumos, movimientos } = await cargar();
  return <Inventario insumos={insumos} movimientos={movimientos} diasConsumo={DIAS_CONSUMO} />;
}
