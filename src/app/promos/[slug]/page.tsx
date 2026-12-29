import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Cabecera from "@/components/Cabecera";
import CuponDelLink from "@/components/CuponDelLink";
import Pie from "@/components/Pie";
import PildoraPedido from "@/components/PildoraPedido";
import TarjetaPromo, { detallePromo } from "@/components/TarjetaPromo";
import { PaginaSitio } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import { volviendo } from "@/lib/local";
import { fotoDePromo, rutaImagenPromo } from "@/lib/foto-promo";
import { cuandoRige } from "@/lib/ofertas";
import ListaPromos from "../ListaPromos";

type Props = { params: Promise<{ slug: string }> };

/** La vista previa que sale al pegar el link en Instagram o WhatsApp: nombre, detalle y una imagen con la foto de la promo. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const carta = await obtenerCarta();
  const o = carta.ofertas.find((x) => x.slug === slug);
  if (!o) return { title: "Promos de hoy", openGraph: { title: "Promos de hoy · Inka Burger", url: "/promos", images: ["/opengraph-image.jpg"] } };
  const p = carta.productos.find((x) => x.id === o.producto_id);
  const descripcion = `${detallePromo(o, p)} · ${cuandoRige(o)}. Pide en línea en Inka Burger y te lo llevamos.`;
  return {
    title: o.nombre,
    alternates: { canonical: `/promos/${o.slug}` },
    description: descripcion,
    openGraph: { title: `${o.nombre} · Inka Burger`, description: descripcion, url: `/promos/${o.slug}`, images: [{ url: rutaImagenPromo(o, carta.productos), width: 1200, height: 630, type: "image/jpeg", alt: o.nombre }] },
    twitter: { card: "summary_large_image", title: `${o.nombre} · Inka Burger`, description: descripcion },
  };
}

export default function PromoCompartida(props: Props) {
  return (
    <>
      <Cabecera />
      <PaginaSitio>
        <main className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
          <Suspense fallback={<div className="h-[420px] animate-pulse border-2 border-linea bg-superficie" aria-busy="true" />}>
            <Contenido {...props} />
          </Suspense>
        </main>
      </PaginaSitio>
      <Pie />
      <Suspense>
        <Pildora />
      </Suspense>
    </>
  );
}

async function Pildora() {
  return <PildoraPedido carta={await obtenerCarta()} />;
}

async function Contenido({ params }: Props) {
  if (volviendo(await obtenerAjustes())) redirect("/");
  const { slug } = await params;
  const carta = await obtenerCarta();
  const o = carta.ofertas.find((x) => x.slug === slug);
  const vigente = !!o && !!carta.ofertasVigentes?.includes(o.id);
  const masTarde = !!o && !!carta.ofertasMasTarde?.includes(o.id);
  const p = o?.producto_id ? carta.productos.find((x) => x.id === o.producto_id) : undefined;
  const terminada = !o || !!carta.ofertasTerminadas?.includes(o.id);

  return (
    <>
      {o && (vigente || masTarde) ? (
        <>
          <p className="mb-4 font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">{vigente ? "Promo Inka · pídela ahora" : "Promo Inka · empieza más tarde"}</p>
          <TarjetaPromo o={o} p={p} foto={fotoDePromo(o, carta.productos)} vigente={vigente} grande />
        </>
      ) : (
        <div className="rounded-lg border-2 border-dashed border-linea bg-superficie p-6 text-center sm:p-10">
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">{o ? o.nombre : "Promo"}</p>
          <h1 className="mt-2 font-display text-[clamp(44px,9vw,72px)] leading-[0.9]">{terminada ? "Esta promo ya terminó" : "Hoy no rige"}</h1>
          <p className="mx-auto mt-3 max-w-md text-texto-2">
            {terminada || !o ? "Llegaste tarde a esta, pero mira las que hay ahora." : `Rige: ${cuandoRige(o)}. Guarda el link y vuelve ese día.`}
          </p>
          <Link href="/promos" className="mt-5 inline-flex font-semibold text-destaque underline underline-offset-4">
            Ver todas las promos
          </Link>
        </div>
      )}
      <CuponDelLink />
      <ListaPromos carta={carta} sin={vigente || masTarde ? o?.id : undefined} titulo={o && vigente ? "Más promos de hoy" : "Promos de hoy"} />
    </>
  );
}
