"use client";

import Image from "next/image";
import Link from "next/link";
import CambioTema from "./CambioTema";
import { useCarrito } from "./Carrito";
import { enlacesDe } from "@/lib/enlaces";
import type { ModoSitio } from "@/lib/regreso";
import MenuMovil from "./MenuMovil";

export default function CabeceraSitio({ modo }: { modo: ModoSitio }) {
  const { unidades, listo } = useCarrito();
  return (
    <header style={{ viewTransitionName: "sitio-cabecera" }} className="sticky top-0 z-40 border-b border-linea bg-fondo/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-4 sm:gap-4 sm:px-6">
        <Link href="/" transitionTypes={["nav-back"]} className="flex items-center gap-2.5" aria-label="Inka Burger, inicio">
          <Image src="/marca/inka-isotipo.png" alt="" width={44} height={35} priority className="h-auto w-11" />
          <span className="hidden font-display text-[26px] leading-none tracking-[0.04em] whitespace-nowrap text-destaque min-[400px]:inline">INKA BURGER</span>
        </Link>
        <nav aria-label="Principal" className="ml-auto hidden items-center gap-6 text-[15px] font-semibold text-texto/85 md:flex">
          {enlacesDe(modo).map(([href, texto, direccion]) => (
            <Link key={href} href={href} transitionTypes={[direccion]} className="transition-colors hover:text-destaque">{texto}</Link>
          ))}
        </nav>
        {/* En el teléfono el modo claro/oscuro va dentro del menú. */}
        <CambioTema className="hidden md:grid" />
        {modo === "volvemos" ? (
          <Link href="/#avisame" transitionTypes={["nav-back"]} className="ml-auto flex h-11 shrink-0 items-center border-2 border-tinta bg-corona px-4 font-display text-[21px] tracking-[0.05em] text-carbon transition-transform hover:-translate-y-0.5 md:ml-0">
            Avísame
          </Link>
        ) : (
          <Link
            href="/pedir"
            transitionTypes={["nav-forward"]}
            className="ml-auto flex h-11 md:ml-0 shrink-0 items-center gap-2 border-2 border-tinta bg-corona px-4 whitespace-nowrap font-display text-[21px] tracking-[0.05em] text-carbon transition-transform hover:-translate-y-0.5"
          >
            Mi pedido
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
