import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter, JetBrains_Mono } from "next/font/google";
import { ProveedorCarrito } from "@/components/Carrito";
import { COLOR_BARRA, SCRIPT_TEMA } from "@/lib/tema";
import "./globals.css";

const bebas = Bebas_Neue({ weight: "400", subsets: ["latin"], variable: "--fuente-bebas", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--fuente-inter", display: "swap" });
const mono = JetBrains_Mono({ weight: ["700"], subsets: ["latin"], variable: "--fuente-mono", display: "swap" });

const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: { default: "Inka Burger · Burgers y sándwiches artesanales", template: "%s · Inka Burger" },
  description:
    "Burgers artesanales solo para delivery y retiro: pan brioche casero, papas al hilo, sándwiches calientes y salsas de autor. Pide en línea, paga con Mercado Pago y recibe o retira.",
  robots: process.env.PERMITIR_INDEXAR === "si" ? undefined : { index: false, follow: false },
  appleWebApp: { capable: true, title: "Inka Burger", statusBarStyle: "default" },
  // La imagen al compartir (WhatsApp, Instagram, Facebook) es app/opengraph-image.jpg: el logo al centro.
  openGraph: { type: "website", locale: "es_CL", siteName: "Inka Burger", url: "/" },
};

export const viewport: Viewport = { themeColor: COLOR_BARRA.claro, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: el script de <head> pone data-tema en <html> antes de hidratar.
    <html lang="es-CL" className={`${bebas.variable} ${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-svh bg-fondo">
        <ProveedorCarrito>{children}</ProveedorCarrito>
      </body>
    </html>
  );
}
