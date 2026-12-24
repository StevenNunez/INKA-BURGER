import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { leerAjustes } from "@/lib/ajustes";
import { horaDeChile } from "@/lib/negocio";
import { exigirPersonal } from "@/lib/panel";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Local from "./Local";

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
  await exigirPersonal(true);
  return <Local ajustes={await leerAjustes()} hoy={horaDeChile().fecha} />;
}
