import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter, JetBrains_Mono } from "next/font/google";
import { ProveedorCarrito } from "@/components/Carrito";
import { SCRIPT_SPLASH } from "@/lib/splash";
import { COLOR_BARRA, SCRIPT_TEMA } from "@/lib/tema";
import "./globals.css";

const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--fuente-bebas", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--fuente-inter", display: "swap" });
const mono = JetBrains_Mono({ weight: ["700"], subsets: ["latin"], variable: "--fuente-mono", display: "swap" });

const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Inka Burger · Hamburguesas a domicilio en La Serena", template: "%s · Inka Burger" },
  description:
    "Hamburguesas artesanales y sándwiches con sabor peruano, solo por delivery en La Serena.",
  robots: process.env.PERMITIR_INDEXAR === "si" ? undefined : { index: false, follow: false },
  appleWebApp: { capable: true, title: "Inka Burger", statusBarStyle: "default" },
  // La imagen al compartir (WhatsApp, Instagram, Facebook) es public/opengraph-image.jpg: el logo al centro.
  openGraph: { type: "website", locale: "es_CL", siteName: "Inka Burger", images: [{ url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "Logo de Inka Burger" }] },
};

export const viewport: Viewport = { themeColor: COLOR_BARRA.claro, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: los scripts de <head> ponen data-tema y data-splash en <html> antes de hidratar.
    <html lang="es-CL" className={`${bebas.variable} ${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${SCRIPT_TEMA};${SCRIPT_SPLASH}` }} />
      </head>
      <body className="min-h-svh bg-fondo">
        <ProveedorCarrito>{children}</ProveedorCarrito>
      </body>
    </html>
  );
}
