import type { Metadata } from "next";
import { after } from "next/server";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { pesos } from "@/lib/dinero";
import { anotarError } from "@/lib/errores-servidor";
import { leerAjustes } from "@/lib/ajustes";
import { demoraTexto, extraVigente, horarioTexto, textoEstado } from "@/lib/local";
import { fechaLarga, hhmm, horaDeChile, inicioDelDia, NEGOCIO } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { leerOcupados, limpiarSinPagar, reintentarAvisos } from "@/lib/pedidos";
import { disponible } from "@/lib/reparto";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { PAGO_SIMULADO, type EstadoPedido } from "@/lib/tipos";
import TarjetaPedido, { type PedidoPanel, type RepartidorOpcion } from "../TarjetaPedido";
import AvisoPedidos from "../AvisoPedidos";
import BorrarPruebas from "../BorrarPruebas";
import PagosPorRevisar, { type PagoPorRevisar } from "../PagosPorRevisar";
import Pausa from "../Pausa";
import Estacion from "../Estacion";
import ResenasNuevas, { type ResenaNueva } from "../ResenasNuevas";
import Transferencias from "../Transferencias";
import { Encabezado, Hoja } from "../ui";

export const metadata: Metadata = { title: "Panel", robots: { index: false } };

const EN_CURSO: EstadoPedido[] = ["pagado", "en_preparacion", "listo", "en_camino"];

function Columna({ titulo, pedidos, vacio, repartidores }: { titulo: string; pedidos: PedidoPanel[]; vacio: string; repartidores: RepartidorOpcion[] }) {
  return (
    <section>
      <h2 className="flex items-baseline gap-3 font-display text-[34px] leading-none">
        {titulo}
        <span className="rounded-full bg-superficie-2 px-2.5 py-0.5 font-sans text-sm font-bold text-destaque">{pedidos.length}</span>
      </h2>
      <div className="mt-4 space-y-4">
        {pedidos.length ? pedidos.map((p) => <TarjetaPedido key={p.id} p={p} repartidores={repartidores} />) : <p className="rounded-lg border border-dashed border-linea p-6 text-center text-texto-2">{vacio}</p>}
      </div>
    </section>
  );
}

function Esqueleto() {
  return (
    <Hoja>
      <div aria-busy="true">
        <div className="h-14 w-72 animate-pulse rounded bg-superficie" />
        <div className="mt-8 grid gap-10 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-lg bg-superficie" />
          ))}
        </div>
      </div>
    </Hoja>
  );
}

/** Lee los pedidos de hoy y los reparte en columnas. Fuera del componente: usa la hora actual. */
async function cargarPedidos(demo: boolean) {
  const sb = supabaseDeServicioObligatorio();
  const inicioHoy = inicioDelDia(horaDeChile().fecha);
  const [{ data, error }, porRevisar, pruebas, reparto, opiniones, ocupados] = await Promise.all([
   sb
    .from("pedidos")
    .select("id, numero, nombre, apodo, telefono, email, entrega, direccion, direccion_detalle, lat, lon, distancia_km, direccion_por_revisar, zona_id, cuando, agendado_para, salsa_incluida, notas, total, costo_despacho, estado, creado_en, es_demo, mp_preference_id, medio_pago, bolsas, impreso_en, ofrecido_en, repartidor_id, pago_repartidor, repartidor_pagado_en, obsequio, pedido_items(nombre, cantidad, nota, tipo, para), salsas(nombre)")
    .eq("es_demo", demo)
    .or(`estado.in.(${EN_CURSO.join(",")}),creado_en.gte.${inicioHoy.toISOString()},agendado_para.gte.${inicioHoy.toISOString()}`)
    .order("creado_en", { ascending: false })
    .limit(200),
   sb.from("pagos_por_revisar").select("clave, mp_payment_id, motivo, monto, moneda, pedidos!inner(numero, nombre, telefono, total, es_demo)").eq("resuelto", false).eq("pedidos.es_demo", demo).order("creado_en", { ascending: false }).limit(20),
   sb.from("pedidos").select("id", { head: true, count: "exact" }).eq("mp_preference_id", PAGO_SIMULADO).eq("es_demo", demo),
   sb.from("repartidores").select("id, nombre, disponible_hasta").eq("activo", true).eq("es_demo", demo).order("nombre"),
   sb.from("resenas").select("pedido_id, estrellas, comentario, pedidos!inner(numero, nombre, telefono, es_demo)").eq("vista", false).lte("estrellas", 3).eq("pedidos.es_demo", demo).order("creado_en", { ascending: false }).limit(10),
   leerOcupados(demo),
  ]);
  if (error) throw error;
  // Que falle esta lista no puede dejar al local sin ver sus pedidos.
  if (porRevisar.error) await anotarError({ origen: "servidor", donde: "panel/pagos-por-revisar", error: porRevisar.error });
  if (reparto.error ?? opiniones.error) await anotarError({ origen: "servidor", donde: "panel/repartidores-y-resenas", error: reparto.error ?? opiniones.error });
  const pagos = ((porRevisar.data ?? []) as unknown as PagoPorRevisar[]).map((x) => ({ ...x, monto: Number(x.monto) }));
  const pedidos = (data ?? []) as unknown as PedidoPanel[];

  // Un agendado pasa a "para ahora" 45 minutos antes de su hora.
  const umbral = Date.now() + NEGOCIO.prepararAntes * 60_000;
  const esFuturo = (p: PedidoPanel) => p.cuando === "agendado" && p.agendado_para && new Date(p.agendado_para).getTime() > umbral;
  const porHora = (a: PedidoPanel, b: PedidoPanel) =>
    new Date(a.agendado_para ?? a.creado_en).getTime() - new Date(b.agendado_para ?? b.creado_en).getTime();

  const ahora = pedidos.filter((p) => EN_CURSO.includes(p.estado) && !esFuturo(p)).sort(porHora);
  const agendados = pedidos.filter((p) => EN_CURSO.includes(p.estado) && esFuturo(p)).sort(porHora);
  const cerrados = pedidos.filter((p) => p.estado === "entregado" || p.estado === "cancelado");
  const sinPago = pedidos.filter((p) => p.estado === "pendiente_pago" && p.medio_pago !== "transferencia");
  const transferencias = pedidos
    .filter((p) => p.estado === "pendiente_pago" && p.medio_pago === "transferencia")
    .map((p) => ({ id: p.id, numero: p.numero, nombre: p.nombre, telefono: p.telefono, total: p.total, hace: Math.max(0, Math.round((Date.now() - Date.parse(p.creado_en)) / 60_000)) }));
  const vendidoHoy = pedidos
    .filter((p) => p.estado !== "pendiente_pago" && p.estado !== "cancelado" && new Date(p.creado_en) >= inicioHoy)
    .reduce((s, p) => s + p.total, 0);

  // Un agendado avisa dos veces: al pagarse y cuando pasa a "para ahora".
  const pagados = (lista: PedidoPanel[], columna: string) => lista.filter((p) => p.estado === "pagado").map((p) => `${p.id}:${columna}`);
  const nuevos = [...pagados(ahora, "ahora"), ...pagados(agendados, "agenda")];

  // Se imprime lo que ya hay que preparar: lo de ahora al pagarse, y lo agendado cuando se acerca su hora.
  const porImprimir = ahora.filter((p) => !p.impreso_en && ["pagado", "en_preparacion"].includes(p.estado)).map((p) => p.id);
  const tomados = ocupados[new Date(Math.floor(Date.now() / 900_000) * 900_000).toISOString()] ?? 0;

  return {
    ahora, agendados, cerrados, sinPago, transferencias, vendidoHoy, pagos, nuevos, porImprimir, tomados,
    pruebas: pruebas.count ?? 0,
    repartidores: (reparto.data ?? []).map((r): RepartidorOpcion => ({ id: r.id, nombre: r.nombre, disponible: disponible(r) })).sort((a, b) => Number(b.disponible) - Number(a.disponible)),
    opiniones: (opiniones.data ?? []) as unknown as ResenaNueva[],
  };
}

export default function PaginaPanel() {
  return (
    <SeccionPanel>
      <Suspense
        fallback={
          <EsqueletoQueSale>
            <Esqueleto />
          </EsqueletoQueSale>
        }
      >
        <Revelar>
          <Panel />
        </Revelar>
      </Suspense>
    </SeccionPanel>
  );
}

async function Panel() {
  const persona = await exigirPersonal();

  const [{ ahora, agendados, cerrados, sinPago, transferencias, vendidoHoy, pagos, nuevos, porImprimir, tomados, pruebas, repartidores, opiniones }, ajustes] = await Promise.all([cargarPedidos(veDemo(persona)), leerAjustes()]);
  const estado = textoEstado(ajustes);
  const minutosExtra = extraVigente(ajustes);
  after(reintentarAvisos);
  after(limpiarSinPagar);

  return (
    <Hoja>
      <AvisoPedidos nuevos={nuevos} />
      <Encabezado antetitulo={fechaLarga(new Date())} titulo={`Hola, ${persona.nombre.split(" ")[0]}`} bajada="Los pedidos pagados entran solos. Muévelos de columna a medida que avanzan.">
        <div className="text-right">
          <p className="font-mono text-[12px] font-bold tracking-[0.14em] text-texto-2 uppercase">Vendido hoy</p>
          <p className="font-display text-[34px] leading-none text-destaque">{pesos(vendidoHoy)}</p>
        </div>
      </Encabezado>

      <Pausa abierto={estado.abierto} texto={estado.texto} enPausa={!!ajustes.pausa && (!ajustes.pausa.hasta || new Date(ajustes.pausa.hasta) > new Date())}
        demora={demoraTexto(ajustes)}
        extra={minutosExtra ? { minutos: minutosExtra, hasta: hhmm(horaDeChile(new Date(ajustes.extra!.hasta)).minutos) } : null}
        tope={ajustes.tope}
        tomados={tomados}
      />
      <Estacion porImprimir={porImprimir} />
      <Transferencias pedidos={transferencias} />
      <PagosPorRevisar pagos={pagos} puedeResolver={persona.rol === "admin"} />
      <ResenasNuevas resenas={opiniones} />
      {pruebas > 0 && persona.rol === "admin" && <BorrarPruebas cuantas={pruebas} />}

      <div className="mt-8 grid gap-10 lg:grid-cols-3">
        <Columna titulo="Para ahora" pedidos={ahora} repartidores={repartidores} vacio="Sin pedidos en curso. Cuando entre uno pagado aparece aquí." />
        <Columna titulo="Agendados" pedidos={agendados} repartidores={repartidores} vacio={`Nada agendado. Pasan a "Para ahora" 45 minutos antes de su hora.`} />
        <Columna titulo="Cerrados hoy" pedidos={cerrados} repartidores={repartidores} vacio="Todavía no se cierra ninguno." />
      </div>

      {sinPago.length > 0 && (
        <details className="mt-10 rounded-lg border border-linea p-4">
          <summary className="cursor-pointer text-[15px] text-texto-2">
            {sinPago.length} pedido(s) de hoy esperando pago (no se preparan hasta que Mercado Pago confirme)
          </summary>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {sinPago.map((p) => (
              <TarjetaPedido key={p.id} p={p} />
            ))}
          </div>
        </details>
      )}
      <p className="mt-10 text-[13px] text-texto-2">
        {horarioTexto(ajustes)} · La página se actualiza sola.
      </p>
    </Hoja>
  );
}
