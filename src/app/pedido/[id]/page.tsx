import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Cabecera from "@/components/Cabecera";
import Pie from "@/components/Pie";
import { EsqueletoQueSale, PaginaSitio, Revelar } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { enlaceWhatsApp } from "@/lib/crm";
import { pesos } from "@/lib/dinero";
import { anotarError } from "@/lib/errores-servidor";
import { fechaLarga, NEGOCIO } from "@/lib/negocio";
import { confirmarPago, tokenValido } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { NOMBRE_ESTADO, type EstadoPedido } from "@/lib/tipos";
import Vigilar from "./Vigilar";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

const PASOS: Record<"delivery" | "retiro", EstadoPedido[]> = {
  delivery: ["pagado", "en_preparacion", "en_camino", "entregado"],
  retiro: ["pagado", "en_preparacion", "listo", "entregado"],
};

/** En qué va, dicho en una frase. Lo agendado que aún no se prepara lleva su propia fecha. */
const QUE_PASA: Partial<Record<EstadoPedido, string>> = {
  pagado: "Tu pedido está pagado y en cola para la plancha.",
  en_preparacion: "Tu pedido está en la plancha.",
  listo: "Tu pedido está listo: ya puedes pasar a buscarlo.",
  en_camino: "Tu pedido va en camino.",
  entregado: "Tu pedido está entregado. ¡Que lo disfrutes!",
};

function Esqueleto() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-24" aria-busy="true">
      <div className="h-6 w-40 animate-pulse rounded bg-superficie" />
      <div className="mt-4 h-20 w-3/4 animate-pulse rounded bg-superficie" />
      <div className="mt-8 h-64 animate-pulse rounded bg-superficie" />
    </main>
  );
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

export default function SeguirPedido(props: Props) {
  return (
    <Suspense
      fallback={
        <EsqueletoQueSale>
          <Esqueleto />
        </EsqueletoQueSale>
      }
    >
      <Revelar>
        <Contenido {...props} />
      </Revelar>
    </Suspense>
  );
}

async function Contenido({ params, searchParams }: Props) {
  const { id } = await params;
  const { t } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("*").eq("id", id).maybeSingle();
  if (!p || !tokenValido(t, p.token_hash)) notFound();

  // Volviendo de Mercado Pago (o si el aviso no llegó), se revisa el pago aquí mismo.
  let estado = p.estado as EstadoPedido;
  if (estado === "pendiente_pago") {
    try {
      estado = (await confirmarPago(id)) ?? estado;
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "pedido/seguimiento/confirmar", error: e });
    }
  }

  const [{ data: items }, { telefono }] = await Promise.all([sb.from("pedido_items").select("nombre, precio_unit, cantidad, nota, oferta").eq("pedido_id", id).order("id"), obtenerAjustes()]);
  const pasos = PASOS[p.entrega as "delivery" | "retiro"];
  const actual = pasos.indexOf(estado);
  const primerNombre = String(p.nombre).split(" ")[0];

  return (
    <>
      <Cabecera />
      <PaginaSitio>
      <main className="px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <Vigilar estado={estado} />
        <div className="mx-auto max-w-2xl">
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">Pedido #{p.numero}</p>
          {estado === "pendiente_pago" ? (
            <>
              <h1 className="mt-2 font-display text-[clamp(48px,9vw,80px)] leading-[0.9]">Falta el pago</h1>
              <p className="mt-4 text-[17px] text-texto/85">
                Todavía no vemos el pago en Mercado Pago. Si ya pagaste, espera unos segundos: esta página se actualiza sola. Si no alcanzaste a pagar, vuelve a tu pedido y paga de nuevo.
              </p>
              <Link href="/pedir" transitionTypes={["nav-back"]} className="boton-duro mt-6 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[24px] tracking-[0.05em] text-carbon">
                Volver a mi pedido
              </Link>
            </>
          ) : estado === "cancelado" ? (
            <>
              <h1 className="mt-2 font-display text-[clamp(48px,9vw,80px)] leading-[0.9]">Pedido cancelado</h1>
              <p className="mt-4 text-[17px] text-texto/85">Si tienes dudas, {telefono ? `llámanos al ${telefono}` : "responde el correo de tu pedido"}.</p>
            </>
          ) : (
            <>
              <h1 className="mt-2 font-display text-[clamp(48px,9vw,80px)] leading-[0.9]">
                ¡Listo, <span className="text-destaque">{primerNombre}</span>!
              </h1>
              <p className="mt-4 text-[17px] text-texto/85">
                {estado === "pagado" && p.cuando === "agendado" && p.agendado_para
                  ? `Tu pedido está pagado y agendado para el ${fechaLarga(p.agendado_para)}.`
                  : estado === "listo" && p.entrega === "delivery"
                    ? "Tu pedido está listo y por salir."
                    : QUE_PASA[estado]}
                {estado !== "entregado" && " Esta página se actualiza sola."}
              </p>

              <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="En qué va tu pedido">
                {pasos.map((paso, i) => (
                  <li key={paso} className="text-center">
                    <span className={`block h-2 rounded-full transition-colors duration-700 ${i <= actual ? "bg-corona" : "bg-linea"}`} />
                    <span className={`mt-2 block text-[14px] font-semibold transition-colors duration-700 ${i === actual ? "text-destaque" : i < actual ? "text-texto/80" : "text-texto-2"}`}>{NOMBRE_ESTADO[paso]}</span>
                  </li>
                ))}
              </ol>
            </>
          )}

          <div className="mt-10 bg-papel px-5 pt-5 pb-7 text-tinta shadow-[0_16px_18px_var(--sombra-fuerte)]">
            <p className="flex justify-between font-mono text-[12px] font-bold tracking-[0.12em] uppercase">
              <span>Orden #{p.numero}</span>
              <span>{p.entrega === "delivery" ? "Delivery" : "Retiro"}</span>
            </p>
            <hr className="my-3 border-t border-dashed border-tinta/35" />
            <ul className="space-y-1.5 text-[15px]">
              {(items ?? []).map((i, n) => (
                <li key={n} className="flex justify-between gap-3">
                  <span>
                    {i.cantidad} × {i.nombre}
                    {i.oferta ? <span className="block text-[12px] font-semibold text-lechuga-osc">{i.oferta}</span> : null}
                    {i.nota ? <span className="block text-[13px] text-tinta/70">{i.nota}</span> : null}
                  </span>
                  <span className="font-semibold">{pesos(i.precio_unit * i.cantidad)}</span>
                </li>
              ))}
              {p.descuento > 0 && (
                <li className="flex justify-between gap-3 text-lechuga-osc">
                  <span>Descuento{p.cupon ? ` (${p.cupon})` : ""}</span>
                  <span className="font-semibold">−{pesos(p.descuento)}</span>
                </li>
              )}
              {p.costo_despacho > 0 && (
                <li className="flex justify-between gap-3">
                  <span>Despacho</span>
                  <span className="font-semibold">{pesos(p.costo_despacho)}</span>
                </li>
              )}
            </ul>
            <hr className="my-3 border-t border-dashed border-tinta/35" />
            <p className="flex items-baseline justify-between">
              <span className="font-display text-[26px]">Total</span>
              <span className="font-display text-[36px] leading-none text-contorno">{pesos(p.total)}</span>
            </p>
            <p className="mt-3 text-[14px] text-tinta/80">
              {p.entrega === "delivery" ? (
                `Entrega en ${p.direccion}`
              ) : (
                <>
                  Retiro en <a href={NEGOCIO.mapa} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-2 underline-offset-2">{NEGOCIO.direccion}</a> · toca para ver el mapa
                </>
              )}
            </p>
          </div>
          {telefono && p.estado !== "entregado" && p.estado !== "cancelado" && (
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={enlaceWhatsApp(telefono, `Hola Inka Burger, les escribo por mi pedido #${p.numero}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-lechuga-osc px-4 font-semibold text-white"
              >
                Escribir por WhatsApp
              </a>
              <a href={`tel:${telefono.replace(/\s/g, "")}`} className="flex h-12 flex-1 items-center justify-center rounded-md border-2 border-linea px-4 font-semibold">
                Llamar al local
              </a>
            </div>
          )}
          <p className="mt-6 text-[14px] text-texto-2">Guarda esta página: con este enlace puedes ver tu pedido cuando quieras.</p>
        </div>
      </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}
