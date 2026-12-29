import type { MetadataRoute } from "next";
import { obtenerAjustes } from "@/lib/ajustes";
import { sitio } from "@/lib/correo";
import { volviendo } from "@/lib/local";

/** Solo lo que sirve en Google: sin promos antes de abrir y sin los textos legales mientras sean borrador. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const a = await obtenerAjustes();
  const base = sitio();
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...(volviendo(a) ? [] : [{ url: `${base}/promos`, changeFrequency: "daily" as const, priority: 0.8 }]),
    { url: `${base}/reparto`, changeFrequency: "monthly", priority: 0.4 },
    ...(a.razonSocial && a.rut ? ["privacidad", "terminos"].map((x) => ({ url: `${base}/${x}`, changeFrequency: "yearly" as const, priority: 0.2 })) : []),
  ];
}
