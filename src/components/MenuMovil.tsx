"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import { leerUltimoPedido, suscribirUltimoPedido } from "@/lib/ultimo-pedido";
import CambioTema from "./CambioTema";

const ENLACES: [href: string, texto: string, direccion: "nav-back" | "nav-forward"][] = [
  ["/#burgers", "Burgers", "nav-back"],
  ["/#sandwiches", "Sándwiches", "nav-back"],
  ["/#salsas", "Salsas", "nav-back"],
  ["/promos", "Promos", "nav-forward"],
  ["/#como-pedir", "Cómo pedir", "nav-back"],
  ["/mi-cuenta", "Mis pedidos", "nav-forward"],
];

/**
 * El menú de las tres rayitas, solo en el teléfono. Es un <dialog> del navegador: trae
 * resuelto cerrar con Esc o el botón atrás de Android, y que el foco no se escape.
 * Si hay un pedido en curso hecho en este teléfono, va primero.
 */
export default function MenuMovil() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const pedido = useSyncExternalStore(suscribirUltimoPedido, leerUltimoPedido, () => null);
  const cerrar = () => dialogo.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        aria-label={pedido ? "Abrir el menú. Tienes un pedido en curso" : "Abrir el menú"}
        aria-haspopup="dialog"
        className="relative grid h-11 w-11 shrink-0 place-items-center text-texto transition-colors hover:text-destaque md:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
        {pedido && <span aria-hidden="true" className="absolute top-1 right-0.5 h-3 w-3 rounded-full border-2 border-fondo bg-tomate" />}
      </button>

      <dialog
        ref={dialogo}
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && cerrar()}
        className="menu-movil fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(86vw,360px)] max-w-none overflow-y-auto overscroll-contain border-l border-linea bg-fondo text-texto"
      >
        <div className="flex min-h-full flex-col px-6 pt-[env(safe-area-inset-top)] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex h-16 shrink-0 items-center justify-between">
            <p className="font-display text-[26px] leading-none tracking-[0.04em] text-destaque">INKA BURGER</p>
            <button type="button" onClick={cerrar} aria-label="Cerrar el menú" className="-mr-2 grid h-11 w-11 place-items-center hover:text-destaque">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
          </div>

          {pedido && (
            <Link
              href={pedido}
              onClick={cerrar}
              transitionTypes={["nav-forward"]}
              className="mt-2 flex min-h-14 items-center justify-between border-2 border-tinta bg-corona px-4 font-display text-[24px] tracking-[0.04em] text-carbon"
            >
              Seguir mi pedido
              <span aria-hidden="true">→</span>
            </Link>
          )}

          <nav aria-label="Menú" className="mt-2">
            <ul>
              {ENLACES.map(([href, texto, direccion]) => (
                <li key={href} className="border-b border-linea">
                  <Link href={href} onClick={cerrar} transitionTypes={[direccion]} className="flex min-h-14 items-center font-display text-[32px] leading-none tracking-[0.03em] hover:text-destaque">
                    {texto}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-auto pt-8">
            <div className="flex items-center justify-between text-[15px] font-semibold">
              Modo claro / oscuro
              <CambioTema />
            </div>
            <p className="mt-4 text-[14px] text-texto-2">Solo delivery · sin retiro ni consumo en el local</p>
          </div>
        </div>
      </dialog>
    </>
  );
}
