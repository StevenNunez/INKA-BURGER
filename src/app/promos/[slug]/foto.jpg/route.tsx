import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { detallePromo, precioPromo, selloPromo } from "@/components/TarjetaPromo";
import { obtenerCarta } from "@/lib/carta";
import { pesos } from "@/lib/dinero";
import { anotarError } from "@/lib/errores-servidor";
import { fotoDePromo } from "@/lib/foto-promo";

const ANCHO = 1200;
const ALTO = 630;
const ANCHO_FOTO = 640;

/**
 * La imagen que sale al pegar el link de una promo en WhatsApp o Instagram: su foto, el nombre y el
 * precio. En JPG y liviana, porque WhatsApp no muestra las imágenes pesadas.
 */
export async function GET(peticion: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const carta = await obtenerCarta();
  const o = carta.ofertas.find((x) => x.slug === slug);
  const ruta = o && fotoDePromo(o, carta.productos);
  const generica = Response.redirect(new URL("/opengraph-image.jpg", peticion.url), 302);
  if (!o || !ruta) return generica;

  try {
    const r = await fetch(new URL(ruta, peticion.url), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`La foto de la promo respondió ${r.status}`);
    const foto = await sharp(Buffer.from(await r.arrayBuffer()))
      .rotate()
      .resize(ANCHO_FOTO, ALTO, { fit: "cover" })
      .flatten({ background: "#24140c" })
      .toBuffer();

    const p = carta.productos.find((x) => x.id === o.producto_id);
    const { precio, antes } = precioPromo(o, p);
    const bebas = await readFile(join(process.cwd(), "src/fuentes/bebas-neue.woff"));
    const textos = await new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", fontFamily: "Bebas", color: "#24140c" }}>
          <div style={{ width: ANCHO_FOTO, height: "100%", display: "flex", alignItems: "flex-start", padding: 32 }}>
            <div style={{ display: "flex", background: "#c41a0e", color: "#fff", fontSize: 100, lineHeight: 1, padding: "14px 26px 4px", border: "5px solid #24140c", transform: "rotate(-6deg)" }}>{selloPromo(o, p)}</div>
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#fbf1dc", borderLeft: "8px solid #24140c", padding: "44px 40px 36px" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 32, letterSpacing: 4, color: "#9a3a08" }}>{o.fin ? "PROMO FLASH · INKA BURGER" : "PROMO · INKA BURGER"}</div>
              <div style={{ display: "flex", fontSize: o.nombre.length > 34 ? 62 : o.nombre.length > 20 ? 82 : 104, lineHeight: 0.95, marginTop: 14, color: "#5a1e00" }}>{o.nombre}</div>
              <div style={{ display: "flex", fontSize: 36, lineHeight: 1.1, marginTop: 18 }}>{detallePromo(o, p)}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {precio !== null && (
                <div style={{ display: "flex", alignItems: "flex-end" }}>
                  <div style={{ display: "flex", fontSize: 116, lineHeight: 0.9, color: "#c41a0e" }}>{pesos(precio)}</div>
                  {antes !== null && <div style={{ display: "flex", fontSize: 46, marginLeft: 18, textDecoration: "line-through", color: "#5e4636" }}>{pesos(antes)}</div>}
                </div>
              )}
              <div style={{ display: "flex", alignSelf: "flex-start", background: "#f1c600", border: "4px solid #24140c", fontSize: 38, lineHeight: 1, padding: "12px 20px 6px", marginTop: 22 }}>Pide en inkaburger.cl</div>
            </div>
          </div>
        </div>
      ),
      { width: ANCHO, height: ALTO, fonts: [{ name: "Bebas", data: bebas, style: "normal", weight: 400 }] },
    ).arrayBuffer();

    const imagen = await sharp({ create: { width: ANCHO, height: ALTO, channels: 3, background: "#24140c" } })
      .composite([{ input: foto, left: 0, top: 0 }, { input: Buffer.from(textos), left: 0, top: 0 }])
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    // La dirección lleva la versión (?v=): si la promo cambia, cambia la dirección.
    return new Response(new Uint8Array(imagen), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "promos/imagen", error: e, detalle: { oferta: slug } });
    return generica;
  }
}
