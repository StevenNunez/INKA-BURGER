"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { appInstalada } from "@/lib/app";

/** La deja el seguimiento cuando hay un pedido pagado: solo a quien ya compró se le ofrece la app en la portada. */
const COMPRO = "inka:compro";
const CERRADA = "inka:franja-app";
const oyentes = new Set<() => void>();

export function anotarCompra() {
  try {
    localStorage.setItem(COMPRO, "1");
  } catch {}
}
function mostrar() {
  try {
    return !!localStorage.getItem(COMPRO) && !localStorage.getItem(CERRADA) && !appInstalada();
  } catch {
    return false;
  }
}
/** Al entrar o al cerrarla no vuelve a aparecer. */
function noMas() {
  try {
    localStorage.setItem(CERRADA, "1");
  } catch {}
  oyentes.forEach((o) => o());
}

export default function FranjaApp() {
  const visible = useSyncExternalStore((o) => (oyentes.add(o), () => void oyentes.delete(o)), mostrar, () => false);
  if (!visible) return null;
  return (
    <aside aria-label="La app de Inka Burger" className="flex items-center gap-2 border-b border-linea bg-superficie-2 pl-4 text-[15px] md:justify-center">
      <Link href="/mi-cuenta" onClick={noMas} transitionTypes={["nav-forward"]} className="flex min-h-12 flex-1 items-center py-2 md:flex-none">
        <span>
          Lleva Inka en tu teléfono y recibe avisos de tu pedido. <b className="text-destaque underline underline-offset-4">Ver cómo</b>
        </span>
      </Link>
      <button type="button" onClick={noMas} aria-label="Cerrar" className="grid h-12 w-12 shrink-0 place-items-center text-[20px] text-texto-2 hover:text-texto">
        ✕
      </button>
    </aside>
  );
}
