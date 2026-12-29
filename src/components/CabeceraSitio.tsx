"use client";

import Image from "next/image";
import Link from "next/link";
import CambioTema from "./CambioTema";
import { useCarrito } from "./Carrito";
import { enlacesDe } from "@/lib/enlaces";
import type { ModoSitio } from "@/lib/regreso";
import LetrasInka from "./LetrasInka";
import MenuMovil from "./MenuMovil";

export default function CabeceraSitio({ modo }: { modo: ModoSitio }) {
  const { unidades, listo } = useCarrito();
  return (
    <header style={{ viewTransitionName: "sitio-cabecera" }} className="sticky top-0 z-40 border-b border-linea bg-fondo/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-4 sm:gap-4 sm:px-6">
        <Link href="/" transitionTypes={["nav-back"]} className="flex shrink-0 items-center gap-1.5 sm:gap-2.5" aria-label="Inka Burger, inicio">
          <Image src="/marca/inka-isotipo.png" alt="" width={44} height={35} priority className="h-auto w-10 sm:w-11" />
          <LetrasInka className="w-[clamp(68px,calc(100vw-250px),170px)] sm:w-[190px] lg:w-[150px] xl:w-[190px]" />
        </Link>
        <nav aria-label="Principal" className="ml-auto hidden items-center gap-5 text-[15px] font-semibold whitespace-nowrap text-texto/85 lg:flex xl:gap-6">
          {enlacesDe(modo).map(([href, texto, direccion]) => (
            <Link key={href} href={href} transitionTypes={[direccion]} className="transition-colors hover:text-destaque">{texto}</Link>
          ))}
        </nav>
        {/* En el teléfono y la tablet el modo claro/oscuro va dentro del menú. */}
        <CambioTema className="hidden lg:grid" />
        {modo === "volvemos" ? (
          <Link href="/#avisame" transitionTypes={["nav-back"]} className="ml-auto flex h-11 shrink-0 items-center border-2 border-tinta bg-corona px-3 font-display text-[21px] tracking-[0.05em] text-carbon transition-transform hover:-translate-y-0.5 sm:px-4 lg:ml-0">
            Avísame
          </Link>
        ) : (
          <Link
            href="/pedir"
            transitionTypes={["nav-forward"]}
            className="ml-auto flex h-11 shrink-0 items-center gap-2 border-2 border-tinta bg-corona px-3 whitespace-nowrap sm:px-4 lg:ml-0 font-display text-[21px] tracking-[0.05em] text-carbon transition-transform hover:-translate-y-0.5"
          >
            <span><span className="max-sm:sr-only">Mi </span>pedido</span>
            <span
              key={listo ? unidades : 0}
              aria-label={`${unidades} productos`}
              className={`grid h-6 min-w-6 place-items-center rounded-full bg-carbon px-1.5 font-sans text-xs font-bold text-corona ${listo && unidades ? "animate-golpe" : "opacity-60"}`}
            >
              {listo ? unidades : 0}
            </span>
          </Link>
        )}
        <MenuMovil modo={modo} />
      </div>
    </header>
  );
}
