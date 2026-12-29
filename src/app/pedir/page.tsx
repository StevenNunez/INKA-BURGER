import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Cabecera from "@/components/Cabecera";
import Pie from "@/components/Pie";
import { PaginaSitio } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import type { Ajustes } from "@/lib/local";
import { mercadoPagoConfigurado } from "@/lib/mercadopago";
import { quienSimula } from "@/lib/pago-simulado";
import { leerOcupados } from "@/lib/pedidos";
import type { Carta } from "@/lib/tipos";
import Pedir from "./Pedir";

export const metadata: Metadata = { title: "Tu pedido" };

/** Cuánta plancha hay tomada, leído en el momento. Si no se puede, se muestra sin tope: al pagar se revisa igual. */
async function ConCupos({ carta, ajustes }: { carta: Carta; ajustes: Ajustes }) {
  await connection();
  const [ocupados, prueba] = await Promise.all([leerOcupados().catch(() => ({})), quienSimula()]);
  const tarjeta = mercadoPagoConfigurado() ? "si" : prueba ? "prueba" : "no";
  return <Pedir carta={carta} ajustes={ajustes} ocupados={ocupados} tarjeta={tarjeta} />;
}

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
          <Suspense fallback={<div aria-busy="true" className="mt-10 h-64 animate-pulse rounded-lg bg-superficie" />}>
            <ConCupos carta={carta} ajustes={ajustes} />
          </Suspense>
        </div>
      </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}
