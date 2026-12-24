"use client";

import Image from "next/image";
import Link from "next/link";
import CambioTema from "./CambioTema";
import { useCarrito } from "./Carrito";
import MenuMovil from "./MenuMovil";

export default function Cabecera() {
  const { unidades, listo } = useCarrito();
  return (
    <header style={{ viewTransitionName: "sitio-cabecera" }} className="sticky top-0 z-40 border-b border-linea bg-fondo/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-4 sm:gap-4 sm:px-6">
        <Link href="/" transitionTypes={["nav-back"]} className="flex items-center gap-2.5" aria-label="Inka Burger, inicio">
          <Image src="/marca/inka-isotipo.png" alt="" width={44} height={35} priority className="h-auto w-11" />
          <span className="hidden font-display text-[26px] leading-none tracking-[0.04em] whitespace-nowrap text-destaque min-[400px]:inline">INKA BURGER</span>
        </Link>
        <nav aria-label="Principal" className="ml-auto hidden items-center gap-6 text-[15px] font-semibold text-texto/85 md:flex">
          <Link href="/#burgers" transitionTypes={["nav-back"]} className="transition-colors hover:text-destaque">Burgers</Link>
          <Link href="/#sandwiches" transitionTypes={["nav-back"]} className="transition-colors hover:text-destaque">Sándwiches</Link>
          <Link href="/#salsas" transitionTypes={["nav-back"]} className="transition-colors hover:text-destaque">Salsas</Link>
          <Link href="/promos" transitionTypes={["nav-forward"]} className="transition-colors hover:text-destaque">Promos</Link>
          <Link href="/#como-pedir" transitionTypes={["nav-back"]} className="transition-colors hover:text-destaque">Cómo pedir</Link>
          <Link href="/mi-cuenta" transitionTypes={["nav-forward"]} className="transition-colors hover:text-destaque">Mis pedidos</Link>
        </nav>
        {/* En el teléfono el modo claro/oscuro va dentro del menú. */}
        <CambioTema className="hidden md:grid" />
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
        <MenuMovil />
      </div>
    </header>
  );
}
