import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const sitio = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  return [
    { url: sitio, changeFrequency: "weekly", priority: 1 },
    { url: `${sitio}/promos`, changeFrequency: "daily", priority: 0.8 },
    { url: `${sitio}/reparto`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${sitio}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${sitio}/terminos`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
