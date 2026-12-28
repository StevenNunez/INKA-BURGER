import type { NextConfig } from "next";

// Las fotos que se suben desde el panel quedan en Supabase Storage (bucket público "carta").
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    qualities: [75],
    remotePatterns: supabase ? [{ protocol: "https", hostname: supabase, pathname: "/storage/v1/object/public/carta/**" }] : [],
  },
  poweredByHeader: false,
  // Las fotos del panel se achican en el navegador; este es el tope si no se pudo.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  outputFileTracingIncludes: { "/promos/[slug]/foto.jpg": ["./src/fuentes/*"] },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Nadie puede meter el sitio (ni el panel) dentro de otra página.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
      ],
    },
    {
      // La hoja que se imprime sola va en un marco dentro del mismo panel; de otro sitio, tampoco.
      source: "/panel/imprimir/:id",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
