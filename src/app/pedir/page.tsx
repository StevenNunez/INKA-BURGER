import type { Metadata } from "next";
import Cabecera from "@/components/Cabecera";
import Pie from "@/components/Pie";
import { PaginaSitio } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import Pedir from "./Pedir";

export const metadata: Metadata = { title: "Tu pedido" };

export default async function PaginaPedir() {
  const [carta, ajustes] = await Promise.all([obtenerCarta(), obtenerAjustes()]);
  return (
    <>
      <Cabecera />
      <PaginaSitio>
      <main className="px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <div className="mx-auto max-w-6xl">
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">Último paso</p>
          <h1 className="mt-2 font-display text-[clamp(52px,10vw,92px)] leading-[0.9]">Tu pedido</h1>
          <Pedir carta={carta} ajustes={ajustes} />
        </div>
      </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}
