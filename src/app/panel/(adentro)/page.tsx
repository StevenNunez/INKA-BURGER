import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { pesos } from "@/lib/dinero";
import { fechaLarga, horaDeChile, horarioTexto, instanteDeChile } from "@/lib/negocio";
import { exigirPersonal } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";
import TarjetaPedido, { type PedidoPanel } from "../TarjetaPedido";
import Refrescar from "../Refrescar";
import { Encabezado, Hoja } from "../ui";

export const metadata: Metadata = { title: "Panel", robots: { index: false } };

const EN_CURSO: EstadoPedido[] = ["pagado", "en_preparacion", "listo", "en_camino"];

function Columna({ titulo, pedidos, vacio }: { titulo: string; pedidos: PedidoPanel[]; vacio: string }) {
  return (
    <section>
      <h2 className="flex items-baseline gap-3 font-display text-[34px] leading-none">
        {titulo}
        <span className="rounded-full bg-superficie-2 px-2.5 py-0.5 font-sans text-sm font-bold text-destaque">{pedidos.length}</span>
      </h2>
      <div className="mt-4 space-y-4">
        {pedidos.length ? pedidos.map((p) => <TarjetaPedido key={p.id} p={p} />) : <p className="rounded-lg border border-dashed border-linea p-6 text-center text-texto-2">{vacio}</p>}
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
async function cargarPedidos() {
  const sb = supabaseDeServicioObligatorio();
  const inicioHoy = instanteDeChile(horaDeChile().fecha, 0) ?? new Date();
  const { data, error } = await sb
    .from("pedidos")
    .select("id, numero, nombre, telefono, email, entrega, direccion, zona_id, cuando, agendado_para, salsa_incluida, notas, total, costo_despacho, estado, creado_en, es_demo, pedido_items(nombre, cantidad, nota, tipo), salsas(nombre)")
    .or(`estado.in.(${EN_CURSO.join(",")}),creado_en.gte.${inicioHoy.toISOString()},agendado_para.gte.${inicioHoy.toISOString()}`)
    .order("creado_en", { ascending: false })
    .limit(200);
  if (error) throw error;
  const pedidos = (data ?? []) as unknown as PedidoPanel[];

  // Un agendado pasa a "para ahora" 45 minutos antes de su hora.
  const umbral = Date.now() + 45 * 60_000;
  const esFuturo = (p: PedidoPanel) => p.cuando === "agendado" && p.agendado_para && new Date(p.agendado_para).getTime() > umbral;
  const porHora = (a: PedidoPanel, b: PedidoPanel) =>
    new Date(a.agendado_para ?? a.creado_en).getTime() - new Date(b.agendado_para ?? b.creado_en).getTime();

  const ahora = pedidos.filter((p) => EN_CURSO.includes(p.estado) && !esFuturo(p)).sort(porHora);
  const agendados = pedidos.filter((p) => EN_CURSO.includes(p.estado) && esFuturo(p)).sort(porHora);
  const cerrados = pedidos.filter((p) => p.estado === "entregado" || p.estado === "cancelado");
  const sinPago = pedidos.filter((p) => p.estado === "pendiente_pago");
  const vendidoHoy = pedidos
    .filter((p) => p.estado !== "pendiente_pago" && p.estado !== "cancelado" && new Date(p.creado_en) >= inicioHoy)
    .reduce((s, p) => s + p.total, 0);

  return { ahora, agendados, cerrados, sinPago, vendidoHoy };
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

  const { ahora, agendados, cerrados, sinPago, vendidoHoy } = await cargarPedidos();

  return (
    <Hoja>
      <Refrescar segundos={20} />
      <Encabezado antetitulo={fechaLarga(new Date())} titulo={`Hola, ${persona.nombre.split(" ")[0]}`} bajada="Los pedidos pagados entran solos. Muévelos de columna a medida que avanzan.">
        <div className="text-right">
          <p className="font-mono text-[12px] font-bold tracking-[0.14em] text-texto-2 uppercase">Vendido hoy</p>
          <p className="font-display text-[34px] leading-none text-destaque">{pesos(vendidoHoy)}</p>
        </div>
      </Encabezado>

      <div className="mt-8 grid gap-10 lg:grid-cols-3">
        <Columna titulo="Para ahora" pedidos={ahora} vacio="Sin pedidos en curso. Cuando entre uno pagado aparece aquí." />
        <Columna titulo="Agendados" pedidos={agendados} vacio={`Nada agendado. Pasan a "Para ahora" 45 minutos antes de su hora.`} />
        <Columna titulo="Cerrados hoy" pedidos={cerrados} vacio="Todavía no se cierra ninguno." />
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
        {horarioTexto()} · La página se actualiza cada 20 segundos.
      </p>
    </Hoja>
  );
}
