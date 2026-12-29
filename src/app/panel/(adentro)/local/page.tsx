import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { leerAjustes } from "@/lib/ajustes";
import { horaDeChile } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { modoDelSitio, resumenDeLista } from "@/lib/regreso";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Local from "./Local";
import Regreso from "./Regreso";

export const metadata: Metadata = { title: "Local · Panel" };

export default function PaginaLocal() {
  return (
    <SeccionPanel>
      <Hoja>
        <Suspense
          fallback={
            <EsqueletoQueSale>
              <EsqueletoSeccion />
            </EsqueletoQueSale>
          }
        >
          <Revelar>
            <Contenido />
          </Revelar>
        </Suspense>
      </Hoja>
    </SeccionPanel>
  );
}

async function Contenido() {
  const persona = await exigirPersonal(true);
  const [ajustes, lista] = await Promise.all([leerAjustes(), resumenDeLista(veDemo(persona))]);
  const hoy = horaDeChile().fecha;
  return (
    <>
      <Regreso regreso={ajustes.regreso} modo={modoDelSitio(ajustes)} lista={lista} hoy={hoy} />
      <Local ajustes={ajustes} hoy={hoy} />
    </>
  );
}
