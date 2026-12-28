import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { calculadoraDeCostos, margen, nivelDeMargen, type FilaCombo, type FilaReceta, type InsumoCosto } from "@/lib/costos";
import { pesos } from "@/lib/dinero";
import { horaDeChile, inicioDelDia, NEGOCIO } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { todas } from "@/lib/todas";
import { Caja, Cifra, EsqueletoSeccion, Encabezado, Hoja, Insignia, Vacio } from "../../ui";
import Gastos from "./Gastos";
import Margenes, { type FilaMargen } from "./Margenes";

export const metadata: Metadata = { title: "Números · Panel" };

const PERIODOS = { hoy: "Hoy", "7d": "Últimos 7 días", mes: "Este mes", "mes-anterior": "Mes pasado" } as const;
type Periodo = keyof typeof PERIODOS;

type Props = { searchParams: Promise<{ p?: string }> };

export default function PaginaNumeros(props: Props) {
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
            <Contenido {...props} />
          </Revelar>
        </Suspense>
      </Hoja>
    </SeccionPanel>
  );
}

/** Fechas AAAA-MM-DD de Chile sumando días sin depender de la zona del servidor. */
function sumarDias(fecha: string, n: number) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function rango(p: Periodo, hoy: string): { desde: string; hasta: string } {
  const [a, m] = hoy.split("-").map(Number);
  const primero = `${a}-${String(m).padStart(2, "0")}-01`;
  if (p === "hoy") return { desde: hoy, hasta: sumarDias(hoy, 1) };
  if (p === "7d") return { desde: sumarDias(hoy, -6), hasta: sumarDias(hoy, 1) };
  if (p === "mes") return { desde: primero, hasta: sumarDias(hoy, 1) };
  const anterior = m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, "0")}-01`;
  return { desde: anterior, hasta: primero };
}

const diaMes = (f: string) => new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${f}T12:00:00Z`));
const diaCorto = (f: string) => new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "short", day: "numeric" }).format(new Date(`${f}T12:00:00Z`));

/** Un pago que Mercado Pago devolvió o que reclamaron ya no es una venta. */
const seDevolvio = (p: { pagos_por_revisar: { motivo: string }[] }) => p.pagos_por_revisar.some((x) => x.motivo === "devuelto");

type PedidoNum = {
  total: number;
  subtotal: number;
  descuento: number;
  costo_despacho: number;
  pago_repartidor: number | null;
  creado_en: string;
  salsa_incluida: string;
  es_demo: boolean;
  pagos_por_revisar: { motivo: string }[];
  pedido_items: { tipo: "producto" | "salsa_extra" | "agregado"; ref_id: string; nombre: string; cantidad: number; precio_unit: number }[];
};

async function Contenido({ searchParams }: Props) {
  const demo = veDemo(await exigirPersonal(true));
  const { p: crudo } = await searchParams;
  const periodo: Periodo = crudo && crudo in PERIODOS ? (crudo as Periodo) : "7d";
  const hoy = horaDeChile().fecha;
  const r = rango(periodo, hoy);
  const desde = inicioDelDia(r.desde).toISOString();
  const hasta = inicioDelDia(r.hasta).toISOString();
  const mes = rango("mes", hoy);

  const sb = supabaseDeServicioObligatorio();
  const [pd, i, re, c, pr, g, pm] = await Promise.all([
    todas((a, b) =>
     sb
      .from("pedidos")
      .select("total, subtotal, descuento, costo_despacho, pago_repartidor, creado_en, salsa_incluida, es_demo, pagos_por_revisar(motivo), pedido_items(tipo, ref_id, nombre, cantidad, precio_unit)")
      .eq("es_demo", demo)
      .not("estado", "in", "(pendiente_pago,cancelado)")
      .gte("creado_en", desde)
      .lt("creado_en", hasta)
      .order("creado_en")
      .order("id")
      .range(a, b),
    ),
    sb.from("insumos").select("id, nombre, unidad, costo_unitario, stock, stock_minimo"),
    sb.from("recetas").select("item_tipo, item_id, insumo_id, cantidad"),
    sb.from("combo_componentes").select("combo_id, producto_id, cantidad"),
    sb.from("productos").select("id, nombre, precio, categoria, activo").order("categoria").order("orden"),
    sb.from("gastos_fijos").select("nombre, monto").order("orden"),
    todas((a, b) =>
      sb
        .from("pedidos")
        .select("total, pagos_por_revisar(motivo)")
        .eq("es_demo", demo)
        .not("estado", "in", "(pendiente_pago,cancelado)")
        .gte("creado_en", inicioDelDia(mes.desde).toISOString())
        .order("creado_en")
        .order("id")
        .range(a, b),
    ),
  ]);
  const error = pd.error ?? i.error ?? re.error ?? c.error ?? pr.error ?? g.error ?? pm.error;
  if (error) throw error;

  const insumos = (i.data ?? []).map((x) => ({ ...x, costo_unitario: Number(x.costo_unitario), stock: Number(x.stock), stock_minimo: Number(x.stock_minimo) })) as InsumoCosto[];
  const { costoDe, tieneReceta } = calculadoraDeCostos(insumos, (re.data ?? []) as FilaReceta[], (c.data ?? []) as FilaCombo[]);
  const todosLosPedidos = pd.data as PedidoNum[];
  const pedidos = todosLosPedidos.filter((p) => !seDevolvio(p));
  const devueltos = todosLosPedidos.length - pedidos.length;

  // ---- totales del período
  let ventas = 0,
    despacho = 0,
    descuentos = 0,
    repartidores = 0,
    costoInsumos = 0,
    sinCosto = 0;
  const porProducto = new Map<string, { nombre: string; unidades: number; vendido: number; costo: number }>();
  const porDia = new Map<string, number>();
  for (const p of pedidos) {
    ventas += p.total;
    despacho += p.costo_despacho;
    repartidores += p.pago_repartidor ?? 0;
    descuentos += p.descuento;
    costoInsumos += costoDe("salsa", p.salsa_incluida);
    const dia = horaDeChile(new Date(p.creado_en)).fecha;
    porDia.set(dia, (porDia.get(dia) ?? 0) + p.total);
    for (const it of p.pedido_items) {
      const tipo = it.tipo === "salsa_extra" ? "salsa" : it.tipo;
      const costo = costoDe(tipo, it.ref_id) * it.cantidad;
      costoInsumos += costo;
      if (!tieneReceta(tipo, it.ref_id)) sinCosto += it.cantidad;
      if (it.tipo === "producto") {
        const x = porProducto.get(it.ref_id) ?? { nombre: it.nombre.replace(/ \(2x1\)$/, ""), unidades: 0, vendido: 0, costo: 0 };
        porProducto.set(it.ref_id, { ...x, unidades: x.unidades + it.cantidad, vendido: x.vendido + it.precio_unit * it.cantidad, costo: x.costo + costo });
      }
    }
  }
  const ingresoProductos = ventas - despacho; // lo que entra por comida (ya con descuentos)
  const margenBruto = ingresoProductos - costoInsumos;
  const pctMargen = ingresoProductos > 0 ? (margenBruto / ingresoProductos) * 100 : 0;
  const ticket = pedidos.length ? Math.round(ventas / pedidos.length) : 0;
  const top = [...porProducto.values()].sort((a, b) => b.unidades - a.unidades);
  const hayDemo = pedidos.some((p) => p.es_demo);

  // ---- ventas por día (para 7 días y meses)
  const dias: { fecha: string; total: number }[] = [];
  for (let f = r.desde; f < r.hasta && dias.length < 31; f = sumarDias(f, 1)) dias.push({ fecha: f, total: porDia.get(f) ?? 0 });
  const maxDia = Math.max(1, ...dias.map((d) => d.total));

  // ---- punto de equilibrio del mes
  const gastos = (g.data ?? []) as { nombre: string; monto: number }[];
  const fijos = gastos.reduce((s, x) => s + x.monto, 0);
  const ventasMes = pm.data.filter((p) => !seDevolvio(p)).reduce((s, x) => s + x.total, 0);
  const equilibrio = pctMargen > 0 ? Math.round(fijos / (pctMargen / 100)) : null;

  // ---- márgenes de la carta
  const margenes: FilaMargen[] = (pr.data ?? [])
    .filter((x) => x.activo)
    .map((x) => ({ id: x.id, nombre: x.nombre, categoria: x.categoria, precio: x.precio, costo: tieneReceta("producto", x.id) ? Math.round(costoDe("producto", x.id)) : null }));

  return (
    <div>
      <Encabezado antetitulo="Cómo va el negocio" titulo="Números" bajada="Ventas pagadas, lo que costaron sus insumos (según las recetas y el costo actual de cada insumo) y cuánto queda.">
        <nav aria-label="Período" className="flex flex-wrap gap-1 rounded-md border border-linea p-1 text-[13px]">
          {(Object.keys(PERIODOS) as Periodo[]).map((k) => (
            <Link
              key={k}
              href={`/panel/numeros?p=${k}`}
              scroll={false}
              aria-current={periodo === k ? "page" : undefined}
              className={`rounded px-3 py-1.5 font-semibold transition-colors ${periodo === k ? "bg-corona text-carbon" : "text-texto-2 hover:text-texto"}`}
            >
              {PERIODOS[k]}
            </Link>
          ))}
        </nav>
      </Encabezado>
      {devueltos > 0 && <p className="mt-3 text-[13px] text-texto-2">{devueltos === 1 ? "1 pedido con el pago devuelto no suma." : `${devueltos} pedidos con el pago devuelto no suman.`}</p>}
      {hayDemo && <p className="mt-3 text-[13px] text-texto-2">Incluye pedidos de la cuenta demo.</p>}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Cifra etiqueta="Ventas" valor={pesos(ventas)} detalle={`${pedidos.length} pedidos · ticket ${pesos(ticket)}`} />
        <Cifra etiqueta="Costo de insumos" valor={pesos(Math.round(costoInsumos))} detalle={sinCosto ? `${sinCosto} unidades sin receta no suman costo` : "Según recetas"} tono={sinCosto ? "alerta" : "normal"} />
        <Cifra etiqueta="Margen bruto" valor={pesos(Math.round(margenBruto))} detalle={`${Math.round(pctMargen)}% de lo vendido en comida`} tono={pctMargen >= 60 ? "bueno" : pctMargen < 40 ? "alerta" : "normal"} />
        <Cifra etiqueta="Descuentos y despacho" valor={pesos(descuentos)} detalle={`Descontado con cupones · despacho: ${pesos(despacho)} cobrado y ${pesos(repartidores)} para repartidores`} />
      </div>

      {periodo !== "hoy" && (
        <Caja titulo="Ventas por día" className="mt-6">
          {ventas === 0 ? (
            <Vacio>Sin ventas pagadas en este período.</Vacio>
          ) : (
            <>
              <div className="flex h-48 items-end gap-[2px]" role="img" aria-label={`Ventas por día, de ${diaCorto(r.desde)} a ${diaCorto(dias.at(-1)!.fecha)}. Máximo ${pesos(maxDia)}.`}>
                {dias.map((d) => (
                  <div key={d.fecha} className="group relative flex h-full flex-1 items-end">
                    <div
                      className="w-full origin-bottom rounded-t-[4px] bg-corona transition-[filter] group-hover:brightness-110"
                      style={{ height: `${Math.max(d.total ? 2 : 0, (d.total / maxDia) * 100)}%`, animation: "crecer 0.6s var(--ease-salto) both" }}
                    />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-md border border-linea bg-fondo px-2.5 py-1.5 text-[12px] whitespace-nowrap shadow-lg group-hover:block">
                      <span className="block text-texto-2">{diaCorto(d.fecha)}</span>
                      <b>{pesos(d.total)}</b>
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-linea pt-2 text-[12px] text-texto-2">
                <span>{diaMes(r.desde)}</span>
                <span>Máximo del período: {pesos(maxDia)}</span>
                <span>{diaMes(dias.at(-1)!.fecha)}</span>
              </div>
              <table className="sr-only">
                <caption>Ventas por día</caption>
                <tbody>
                  {dias.map((d) => (
                    <tr key={d.fecha}>
                      <th>{diaCorto(d.fecha)}</th>
                      <td>{pesos(d.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </Caja>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Caja titulo="Lo más vendido">
          {top.length === 0 ? (
            <Vacio>Sin ventas en este período.</Vacio>
          ) : (
            <table className="w-full text-left text-[14px]">
              <thead className="text-[12px] tracking-[0.08em] text-texto-2 uppercase">
                <tr>
                  <th className="pb-2 font-semibold">Producto</th>
                  <th className="pb-2 text-right font-semibold">Unid.</th>
                  <th className="pb-2 text-right font-semibold">Vendido</th>
                  <th className="pb-2 text-right font-semibold">Margen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {top.map((x) => {
                  const m = margen(x.vendido, x.costo);
                  return (
                    <tr key={x.nombre}>
                      <td className="py-2">{x.nombre}</td>
                      <td className="text-right">{x.unidades}</td>
                      <td className="text-right">{pesos(x.vendido)}</td>
                      <td className="text-right">{x.costo ? <Insignia clase={nivelDeMargen(m).clase}>{Math.round(m)}%</Insignia> : <span className="text-texto-2">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Caja>

        <Caja titulo="Punto de equilibrio del mes">
          <p className="text-[14px] text-texto-2">Cuánto hay que vender al mes para pagar los gastos fijos con el margen de este período.</p>
          {fijos === 0 ? (
            <p className="mt-4 text-[14px]">Anota abajo tus gastos fijos (arriendo, sueldos, luz…) para calcularlo.</p>
          ) : equilibrio === null ? (
            <p className="mt-4 text-[14px]">Hace falta un período con ventas y recetas para saber el margen.</p>
          ) : (
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[34px] leading-none">{pesos(ventasMes)}</span>
                <span className="text-[14px] text-texto-2">de {pesos(equilibrio)} necesarios</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-fondo">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ${ventasMes >= equilibrio ? "bg-lechuga" : "bg-corona"}`}
                  style={{ width: `${Math.min(100, (ventasMes / equilibrio) * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-[14px]">
                {ventasMes >= equilibrio
                  ? `✓ Este mes ya se cubrieron los gastos fijos (${pesos(fijos)}). Lo que se venda de aquí en adelante deja ganancia.`
                  : `Faltan ${pesos(equilibrio - ventasMes)} en ventas este mes para cubrir ${pesos(fijos)} de gastos fijos.`}
              </p>
            </div>
          )}
          <div className="mt-6 border-t border-linea pt-4">
            <Gastos iniciales={gastos} />
          </div>
        </Caja>
      </div>

      <div className="mt-6">
        <Margenes filas={margenes} />
      </div>
      <p className="mt-6 text-[12px] text-texto-2">
        Horario de Chile ({NEGOCIO.zonaHoraria}). El margen se calcula sobre el precio cobrado, con IVA incluido; el despacho no entra en el margen.
      </p>
    </div>
  );
}
