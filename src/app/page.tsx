import type { Metadata } from "next";
import Adelanto from "@/components/Adelanto";
import Cabecera from "@/components/Cabecera";
import Nosotros from "@/components/Nosotros";
import Pie from "@/components/Pie";
import Portada from "@/components/Portada";
import Splash from "@/components/Splash";
import { PaginaSitio } from "@/components/Transicion";
import Volvemos from "@/components/Volvemos";
import { obtenerAjustes } from "@/lib/ajustes";
import { obtenerCarta } from "@/lib/carta";
import { sitio } from "@/lib/correo";
import { preventaDe, volviendo } from "@/lib/local";
import { cartaDePreventa } from "@/lib/ofertas";
import { modoDelSitio } from "@/lib/regreso";
import { datosEstructurados, textosDePortada } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const ajustes = await obtenerAjustes();
  const { title, description } = textosDePortada(ajustes);
  const imagen = volviendo(ajustes)
    ? { url: "/marca/volvemos.jpg", width: 1200, height: 630, alt: "Inka Burger: volvemos pronto, solo delivery en La Serena" }
    : { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "Logo de Inka Burger" };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", locale: "es_CL", siteName: "Inka Burger", url: "/", title, description, images: [imagen] },
    twitter: { card: "summary_large_image", title, description, images: [imagen.url] },
  };
}

export default async function Inicio() {
  const [completa, ajustes] = await Promise.all([obtenerCarta(), obtenerAjustes()]);
  const modo = modoDelSitio(ajustes);
  const regreso = volviendo(ajustes);
  const preventa = modo === "preventa" ? preventaDe(ajustes) : null;
  const carta = preventa ? cartaDePreventa(completa, preventa) : completa;
  return (
    <>
      <Splash />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados(carta, ajustes, modo, sitio())).replace(/</g, "\\u003c") }} />
      {modo === "volvemos" && regreso ? (
        <>
          <Cabecera modo={modo} />
          <PaginaSitio>
            <main>
              <Volvemos ajustes={ajustes} r={regreso} modo="volvemos" />
              <Adelanto carta={carta} />
              <Nosotros carta={carta} ajustes={ajustes} modo={modo} />
            </main>
          </PaginaSitio>
          <Pie />
        </>
      ) : (
        <Portada carta={carta} ajustes={ajustes} modo={modo} />
      )}
    </>
  );
}
