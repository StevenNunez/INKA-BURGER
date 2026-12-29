import type { Metadata } from "next";
import { Suspense } from "react";
import Portada from "@/components/Portada";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import { preventaDe } from "@/lib/local";
import { cartaDePreventa } from "@/lib/ofertas";
import { exigirPersonal } from "@/lib/panel";

export const metadata: Metadata = { title: "Vista previa del equipo", robots: { index: false } };

/** El sitio como va a quedar al vender, solo para el equipo: sirve para revisar la carta y hacer compras de prueba antes de abrir. */
export default function VistaPrevia() {
  return (
    <Suspense fallback={<div aria-busy="true" className="min-h-dvh" />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  await exigirPersonal();
  const [carta, ajustes] = await Promise.all([obtenerCarta(), obtenerAjustes()]);
  const preventa = preventaDe(ajustes);
  return (
    <>
      <p className="bg-contorno px-4 py-2 text-center text-[14px] font-semibold text-papel">Vista previa del equipo{preventa ? ": así se verá la preventa cuando haya cómo pagar" : ""}. El público no la ve.</p>
      <Portada carta={preventa ? cartaDePreventa(carta, preventa) : carta} ajustes={ajustes} modo={preventa ? "preventa" : "normal"} />
    </>
  );
}
