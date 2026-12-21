"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { calcular, useCarrito } from "./Carrito";
import { pesos } from "@/lib/dinero";
import { momentoDeChile } from "@/lib/ofertas";
import type { Carta } from "@/lib/tipos";

/** Píldora flotante abajo al centro: aparece cuando hay algo en el carrito. */
export default function PildoraPedido({ carta }: { carta: Carta }) {
  const { items, extras, unidades, listo, pulso } = useCarrito();
  const ruta = usePathname();
  if (!listo || unidades === 0 || ruta.startsWith("/pedir")) return null;
  const { subtotal } = calcular(carta, items, extras, momentoDeChile());

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] z-50 flex justify-center px-4">
      <Link
        key={pulso}
        href="/pedir"
        transitionTypes={["nav-forward"]}
        className="pointer-events-auto flex h-14 animate-golpe items-center gap-3 rounded-full border-2 border-contorno bg-corona px-6 font-display text-[23px] tracking-[0.05em] text-contorno shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
      >
        Ver mi pedido · {unidades} · {pesos(subtotal)}
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
