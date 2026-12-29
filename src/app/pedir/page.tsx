import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Cabecera from "@/components/Cabecera";
import Pie from "@/components/Pie";
import { PaginaSitio } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import { preventaDe, volviendo, type Ajustes } from "@/lib/local";
import { mercadoPagoConfigurado } from "@/lib/mercadopago";
import { fechaDeRegreso } from "@/lib/negocio";
import { cartaDePreventa } from "@/lib/ofertas";
import { leerOcupados } from "@/lib/pedidos";
import { modoDelSitio } from "@/lib/regreso";
import { personalActual } from "@/lib/supabase/servidor";
import type { Carta } from "@/lib/tipos";
import Pedir from "./Pedir";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

/** Cuánta plancha hay tomada, leído en el momento. Si no se puede, se muestra sin tope: al pagar se revisa igual. */
async function ConCupos({ carta, ajustes }: { carta: Carta; ajustes: Ajustes }) {
  await connection();
  const [ocupados, equipo] = await Promise.all([leerOcupados().catch(() => ({})), personalActual()]);
  const regreso = volviendo(ajustes);
  if (regreso && !equipo && modoDelSitio(ajustes) === "volvemos")
    return (
      <div className="mt-8 max-w-lg rounded-lg border border-linea bg-superficie p-6 sm:p-8">
        <p className="font-display text-[40px] leading-none">Volvemos el {fechaDeRegreso(regreso.fecha)}</p>
        <p className="mt-3 text-[17px] text-texto-2">Todavía no estamos recibiendo pedidos. Deja tu correo y te avisamos apenas se pueda.</p>
        <Link href="/#avisame" transitionTypes={["nav-back"]} className="boton-duro mt-6 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[24px] tracking-[0.05em] text-carbon">
          Avísame
        </Link>
      </div>
    );
  // Sin Mercado Pago, el equipo compra con el pago simulado.
  const tarjeta = mercadoPagoConfigurado() ? "si" : equipo ? "prueba" : "no";
  const preventa = preventaDe(ajustes);
  return <Pedir carta={preventa ? cartaDePreventa(carta, preventa) : carta} ajustes={ajustes} ocupados={ocupados} tarjeta={tarjeta} />;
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
