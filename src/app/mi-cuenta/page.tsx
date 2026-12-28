import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AlDia from "@/components/AlDia";
import Avisos from "@/components/Avisos";
import Cabecera from "@/components/Cabecera";
import EntrarCuenta from "@/components/EntrarCuenta";
import Pie from "@/components/Pie";
import { EsqueletoQueSale, PaginaSitio, Revelar } from "@/components/Transicion";
import { clienteActual, datosDe, pedidosDe, type Cliente, type PedidoDeCuenta } from "@/lib/cuenta";
import { pesos } from "@/lib/dinero";
import { fechaLarga, NEGOCIO } from "@/lib/negocio";
import { repartidorDe } from "@/lib/reparto";
import { NOMBRE_ESTADO } from "@/lib/tipos";
import { MisDatos, PedirDeNuevo, RecordarDatos } from "./Controles";

export const metadata: Metadata = { title: "Mis pedidos", description: "Mira en qué va tu pedido y vuelve a pedir lo que te gustó.", robots: { index: false } };

const dia = (iso: string) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
const queLleva = (p: PedidoDeCuenta) => p.pedido_items.map((i) => `${i.cantidad} × ${i.nombre}`).join(", ");

export default function MiCuenta() {
  return (
    <>
      <Cabecera />
      <PaginaSitio>
        <main className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
          <h1 className="font-display text-[clamp(48px,9vw,80px)] leading-[0.9]">Mis pedidos</h1>
          <Suspense
            fallback={
              <EsqueletoQueSale>
                <div aria-busy="true" className="mt-8 h-64 animate-pulse rounded-lg bg-superficie" />
              </EsqueletoQueSale>
            }
          >
            <Revelar>
              <Contenido />
            </Revelar>
          </Suspense>
        </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}

async function Contenido() {
  const cliente = await clienteActual();
  return cliente ? <Cuenta cliente={cliente} /> : <SinCuenta />;
}

function SinCuenta() {
  return (
    <div>
      <p className="mt-4 text-[17px] text-texto/85">Entra con tu correo y mira en qué va tu pedido. Si es tu primera vez, tu cuenta se crea sola: no necesitas clave.</p>
      <div className="mt-8 rounded-lg border border-linea bg-superficie p-6">
        <EntrarCuenta />
      </div>
      <p className="mt-6 text-[15px] text-texto-2">Usa el mismo correo con que pediste: así aparecen también tus pedidos anteriores.</p>
      <Link href="/#burgers" transitionTypes={["nav-back"]} className="mt-2 inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">
        Ver la carta
      </Link>
    </div>
  );
}

async function Cuenta({ cliente }: { cliente: Cliente }) {
  const [pedidos, datos, reparte] = await Promise.all([pedidosDe(cliente), datosDe(cliente), repartidorDe(cliente)]);
  const enCurso = pedidos.filter((p) => p.estado !== "entregado" && p.estado !== "cancelado");
  const anteriores = pedidos.filter((p) => !enCurso.includes(p));
  const entrega = pedidos.find((p) => p.entrega === "delivery");

  return (
    <div>
      <AlDia cada={enCurso.length ? 30_000 : 0} />
      {datos.nombre && (
        <RecordarDatos
          datos={{ nombre: datos.nombre, telefono: datos.telefono, email: cliente.email, apodo: entrega?.apodo ?? "", direccion: entrega?.direccion ?? "", detalle: entrega?.direccion_detalle ?? "", lat: entrega?.lat ?? null, lon: entrega?.lon ?? null, confirmada: !!entrega?.lat }}
        />
      )}
      {reparte && reparte.estado !== "rechazado" && (
        <Link href="/reparto" className="mt-6 flex min-h-14 items-center justify-between rounded-lg border-2 border-destaque px-5 text-[17px] font-semibold">
          🛵 Ir a mis envíos <span aria-hidden="true">→</span>
        </Link>
      )}
      {enCurso.length > 0 ? (
        <ul className="mt-8 space-y-4">
          {enCurso.map((p) => (
            <li key={p.id}>
              <Link href={`/pedido/${p.id}`} transitionTypes={["nav-forward"]} className="block border-2 border-tinta bg-corona p-5 text-carbon">
                <span className="flex justify-between gap-3 font-mono text-[12px] font-bold tracking-[0.12em] uppercase">
                  <span>Pedido #{p.numero}</span>
                  {p.entrega === "retiro" && <span>Retiro</span>}
                </span>
                <span className="mt-2 flex items-center justify-between gap-3 font-display text-[36px] leading-none">
                  {p.estado === "pagado" && p.cuando === "agendado" ? "Agendado" : NOMBRE_ESTADO[p.estado]}
                  <span aria-hidden="true">→</span>
                </span>
                {p.estado === "pagado" && p.cuando === "agendado" && p.agendado_para && <span className="mt-1 block text-[15px] font-semibold">Para el {fechaLarga(p.agendado_para)}</span>}
                <span className="mt-2 block text-[14px]">{queLleva(p)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-lg border-2 border-dashed border-linea p-6">
          <p className="text-[17px]">{pedidos.length ? "No tienes pedidos en curso." : "Todavía no hay pedidos en tu cuenta."}</p>
          <Link href="/#burgers" transitionTypes={["nav-back"]} className="boton-duro mt-4 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[24px] tracking-[0.05em] text-carbon">
            Ver la carta
          </Link>
        </div>
      )}

      <Avisos conCuenta />

      {anteriores.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-[34px] leading-none">Anteriores</h2>
          <ul className="mt-3 divide-y divide-linea border-y border-linea">
            {anteriores.map((p) => {
              const items = p.pedido_items.filter((i) => i.tipo === "producto").map((i) => ({ id: i.ref_id, cantidad: i.cantidad }));
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <Link href={`/pedido/${p.id}`} transitionTypes={["nav-forward"]} className="min-w-0 flex-1 basis-60 hover:text-destaque">
                    <span className="block font-semibold">
                      {dia(p.creado_en)} · {pesos(p.total)}
                      {p.estado === "cancelado" && <span className="text-aviso"> · Cancelado</span>}
                    </span>
                    <span className="block text-[14px] text-texto-2">{queLleva(p)}</span>
                  </Link>
                  {items.length > 0 && <PedirDeNuevo items={items} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10 rounded-lg border border-linea bg-superficie p-6">
        <h2 className="mb-3 font-display text-[30px] leading-none">Mis datos</h2>
        <MisDatos email={cliente.email} {...datos} />
      </section>
    </div>
  );
}
