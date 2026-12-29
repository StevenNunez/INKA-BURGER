import type { MetadataRoute } from "next";

// Mientras el sitio sea propuesta (precios y datos provisorios) no se indexa.
// Al lanzar: PERMITIR_INDEXAR=si en Vercel.
// Los robots que arman la vista previa al compartir un enlace (Facebook, Instagram, WhatsApp,
// Telegram, X…) pasan siempre: no indexan, solo leen el título y la imagen.
const VISTA_PREVIA = ["facebookexternalhit", "Facebot", "WhatsApp", "TelegramBot", "Twitterbot", "LinkedInBot", "Slackbot", "Discordbot"];

export default function robots(): MetadataRoute.Robots {
  const indexar = process.env.PERMITIR_INDEXAR === "si";
  const sitio = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const previa = { userAgent: VISTA_PREVIA, allow: "/", disallow: ["/panel", "/pedido/", "/pago-de-prueba/", "/vista-previa", "/api/"] };
  return indexar
    ? { rules: [{ userAgent: "*", allow: "/", disallow: ["/panel", "/pedido/", "/pago-de-prueba/", "/vista-previa", "/api/"] }], host: sitio, sitemap: `${sitio}/sitemap.xml` }
    : { rules: [previa, { userAgent: "*", disallow: "/" }] };
}
