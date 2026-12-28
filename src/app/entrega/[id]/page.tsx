import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { direccionCompleta, paraQuien } from "@/lib/despacho";
import { entregaValida } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";
import Botones from "./Botones";

export const metadata: Metadata = { title: "Entrega", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

/**
 * Lo que abre el repartidor al escanear la bolsa, sin cuenta ni clave: a dónde va, cómo llamar y los dos
 * botones del despacho. Entregado el pedido, los datos del cliente dejan de verse.
 */
export default function PaginaEntrega(props: Props) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 py-8">
      <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse rounded-lg bg-superficie" />}>
        <Contenido {...props} />
      </Suspense>
    </main>
  );
}

const BOTON = "flex h-14 items-center justify-center rounded-md border-2 border-linea px-3 text-[17px] font-semibold";

async function Contenido({ params, searchParams }: Props) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !t || !entregaValida(id, t)) notFound();
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("numero, nombre, apodo, telefono, direccion, direccion_detalle, lat, lon, notas, estado, direccion_por_revisar").eq("id", id).maybeSingle();
  if (!p) notFound();
  const estado = p.estado as EstadoPedido;

  if (["entregado", "cancelado", "pendiente_pago", "pagado"].includes(estado)) {
    const [titulo, texto] =
      estado === "entregado"
        ? ["¡Entregado! 🙌", "Ya quedó anotado. Puedes cerrar esta página."]
        : estado === "cancelado"
          ? ["Pedido cancelado", "No lo entregues. Vuelve al local o pregunta qué hacer."]
          : ["Todavía no sale", "Este pedido aún no entra a la plancha. Vuelve a escanear cuando esté listo."];
    return (
      <div className="pt-16 text-center">
        <p className="font-mono text-[13px] font-bold tracking-[0.18em] text-destaque uppercase">Pedido #{p.numero}</p>
        <h1 className="mt-2 font-display text-[56px] leading-[0.95]">{titulo}</h1>
        <p className="mt-3 text-[17px] text-texto-2">{texto}</p>
        <Link href="/reparto" className="mt-6 inline-flex min-h-12 items-center font-semibold text-destaque underline underline-offset-4">
          Ir a mis envíos
        </Link>
      </div>
    );
  }

  const destino = p.lat !== null && p.lon !== null ? `${p.lat},${p.lon}` : encodeURIComponent(`${p.direccion}, La Serena`);
  return (
    <>
      <p className="font-mono text-[13px] font-bold tracking-[0.18em] text-destaque uppercase">Pedido #{p.numero}</p>
      <h1 className="mt-1 font-display text-[52px] leading-[0.95] break-words">{paraQuien(p)}</h1>
      <p className="mt-4 text-[22px] leading-snug font-semibold">{direccionCompleta(p)}</p>
      {p.direccion_por_revisar && <p className="mt-2 font-semibold text-aviso">El punto del mapa puede no ser exacto: llama antes de salir.</p>}
      {p.notas && <p className="mt-3 rounded-md bg-superficie p-3 text-[17px]">{p.notas}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${destino}`} target="_blank" rel="noopener noreferrer" className={BOTON}>
          Cómo llegar
        </a>
        <a href={`https://waze.com/ul?ll=${destino}&navigate=yes`} target="_blank" rel="noopener noreferrer" className={BOTON}>
          Abrir Waze
        </a>
        <a href={`tel:${p.telefono}`} className={`${BOTON} col-span-2`}>
          Llamar a {p.nombre.split(" ")[0]}
        </a>
      </div>
      <Botones id={id} token={t} siguiente={estado === "en_camino" ? "entregado" : "en_camino"} />
    </>
  );
}
