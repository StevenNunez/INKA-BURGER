import type { MetadataRoute } from "next";
import { COLOR_BARRA } from "@/lib/tema";

/** Lo que permite instalar Inka Burger como app en el teléfono. Abre en los pedidos de la persona. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Inka Burger",
    short_name: "Inka Burger",
    description: "Pide tus burgers y mira en qué va tu pedido.",
    lang: "es-CL",
    start_url: "/mi-cuenta",
    scope: "/",
    display: "standalone",
    background_color: COLOR_BARRA.claro,
    theme_color: COLOR_BARRA.claro,
    icons: [
      { src: "/iconos/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
