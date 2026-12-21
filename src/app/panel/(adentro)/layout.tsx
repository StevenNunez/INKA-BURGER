import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { personalActual } from "@/lib/supabase/servidor";
import Menu from "../Menu";

/** Marco de todas las secciones del panel: cabecera fija con el menú. Las secciones cambian debajo. */
export default function MarcoPanel({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh">
      <header style={{ viewTransitionName: "panel-cabecera" }} className="sticky top-0 z-40 border-b border-linea bg-fondo/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-5 sm:px-6">
          <Link href="/panel" className="flex shrink-0 items-center gap-2" aria-label="Panel Inka Burger, pedidos">
            <Image src="/marca/inka-isotipo.png" alt="" width={40} height={32} className="h-auto w-10" />
            <span className="hidden font-display text-[24px] leading-none text-destaque sm:inline">PANEL</span>
          </Link>
          <Suspense fallback={<div className="h-9 flex-1 animate-pulse rounded-md bg-superficie" />}>
            <MenuDeLaPersona />
          </Suspense>
        </div>
      </header>
      {children}
    </div>
  );
}

async function MenuDeLaPersona() {
  const persona = await personalActual();
  if (!persona) return <div className="flex-1" />;
  return <Menu rol={persona.rol} nombre={persona.nombre} />;
}
