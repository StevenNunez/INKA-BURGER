import type { Metadata } from "next";
import type { ReactNode } from "react";
import Cabecera from "./Cabecera";
import Pie from "./Pie";
import { PaginaSitio } from "./Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { NEGOCIO } from "@/lib/negocio";

/** Mientras falten los datos legales son un borrador, y un borrador no va a Google. */
export async function metadatosLegales(ruta: string, title: string, description: string): Promise<Metadata> {
  const { razonSocial, rut } = await obtenerAjustes();
  return { title, description, alternates: { canonical: ruta }, ...(razonSocial && rut ? {} : { robots: { index: false } }) };
}

/** Marco de las páginas de texto. Mientras falten los datos legales del local, avisa que es un borrador. */
export default async function PaginaLegal({ titulo, bajada, children }: { titulo: string; bajada: string; children: ReactNode }) {
  const { razonSocial, rut } = await obtenerAjustes();
  return (
    <>
      <Cabecera />
      <PaginaSitio>
        <main className="mx-auto max-w-3xl px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
          <h1 className="font-display text-[clamp(44px,9vw,72px)] leading-[0.92]">{titulo}</h1>
          <p className="mt-4 text-[17px] text-texto/85">{bajada}</p>
          {!(razonSocial && rut) && (
            <p className="mt-6 rounded-md border-2 border-dashed border-linea bg-superficie p-4 text-[15px]">
              <b>Borrador.</b> Este sitio todavía no recibe pagos. El texto definitivo, con los datos legales del local, se publica antes de abrir.
            </p>
          )}
          <div className="mt-8 space-y-4 text-[16px] leading-relaxed text-texto/90 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-[30px] [&_h2]:leading-none [&_h2]:text-texto [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
        </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}

/** Sin la calle: por decisión del dueño, la dirección del local no se publica. */
export async function QuienResponde() {
  const { razonSocial, rut, telefono } = await obtenerAjustes();
  return (
    <p>
      {razonSocial && rut ? `${razonSocial}, RUT ${rut}` : NEGOCIO.nombre}, La Serena.{telefono && ` Teléfono ${telefono}.`} Si dejaste tu correo al pedir, también puedes responder el correo de tu pedido.
    </p>
  );
}
