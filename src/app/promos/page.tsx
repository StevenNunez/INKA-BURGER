import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Cabecera from "@/components/Cabecera";
import CuponDelLink from "@/components/CuponDelLink";
import Pie from "@/components/Pie";
import PildoraPedido from "@/components/PildoraPedido";
import { PaginaSitio } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import { volviendo } from "@/lib/local";
import { rutaImagenPromo } from "@/lib/foto-promo";
import ListaPromos from "./ListaPromos";

/** Al compartir el link fijo sale la imagen de una promo que rija en ese momento; si no hay, el logo. */
export async function generateMetadata(): Promise<Metadata> {
  const carta = await obtenerCarta();
  const vigentes = carta.ofertas.filter((o) => carta.ofertasVigentes?.includes(o.id));
  const o = vigentes.find((x) => x.fin) ?? vigentes[0];
  const imagen = o ? { url: rutaImagenPromo(o, carta.productos), width: 1200, height: 630, type: "image/jpeg", alt: o.nombre } : "/opengraph-image.jpg";
  return {
  title: "Promos de hoy",
  alternates: { canonical: "/promos" },
  description: "Las promos de Inka Burger que rigen ahora: 2x1, precios rebajados y promos flash por pocas horas. Pide en línea y te lo llevamos.",
  openGraph: { title: "Promos de hoy · Inka Burger", url: "/promos", images: [imagen] },
  };
}

/** El link fijo para la bio y las historias: siempre muestra lo que rige en ese momento. */
export default async function Promos() {
  // Antes de abrir no hay promos: el link de la bio lleva al anuncio del regreso.
  if (volviendo(await obtenerAjustes())) redirect("/");
  const carta = await obtenerCarta();
  return (
    <>
      <Cabecera />
      <PaginaSitio>
        <main className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">Solo por la página · solo delivery</p>
          <h1 className="mt-3 font-display text-[clamp(56px,12vw,104px)] leading-[0.88]">Promos Inka</h1>
          <p className="mt-4 max-w-xl text-[17px] text-texto/85">Elige tu promo, súmala al pedido y paga con Mercado Pago. El descuento se aplica solo.</p>
          <CuponDelLink />
          <ListaPromos carta={carta} titulo="Ahora" />
        </main>
      </PaginaSitio>
      <Pie />
      <PildoraPedido carta={carta} />
    </>
  );
}
