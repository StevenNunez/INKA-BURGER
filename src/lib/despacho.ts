import { NEGOCIO } from "./negocio";
import type { Zona } from "./tipos";

/** Reglas del despacho. Sirven en el navegador (mostrar el valor) y en el servidor (cobrarlo). */
export type Punto = { lat: number; lon: number };

/** Kilómetros en línea recta desde el local. */
export function distanciaAlLocal({ lat, lon }: Punto): number {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat - NEGOCIO.ubicacion.lat) * rad) / 2) ** 2 + Math.cos(lat * rad) * Math.cos(NEGOCIO.ubicacion.lat * rad) * Math.sin(((lon - NEGOCIO.ubicacion.lon) * rad) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 100) / 100;
}

/** La zona más chica que alcanza a cubrir la distancia, o null si queda fuera del reparto. */
export function zonaPara(zonas: Zona[], km: number): Zona | null {
  return zonas.filter((z) => z.hasta_km !== null && km <= z.hasta_km).sort((a, b) => a.hasta_km! - b.hasta_km!)[0] ?? null;
}

export const tieneNumero = (direccion: string) => /\d|\bs\/n\b/i.test(direccion);

export const direccionCompleta = (p: { direccion: string | null; direccion_detalle?: string | null }) => [p.direccion, p.direccion_detalle].filter(Boolean).join(", ");

/** El nombre que se escribe en el empaque. */
export const paraQuien = (p: { nombre: string; apodo?: string | null }) => p.apodo || p.nombre;

/** Cuántas bolsas lleva un pedido si nadie dijo otra cosa: una cada cuatro productos. */
export const bolsasDe = (p: { bolsas?: number | null; pedido_items: { tipo: string; cantidad: number }[] }) =>
  p.bolsas ?? Math.min(9, Math.max(1, Math.ceil(p.pedido_items.filter((i) => i.tipo === "producto").reduce((s, i) => s + i.cantidad, 0) / 4)));

export const enlaceMapa = ({ lat, lon }: Punto) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;

export const kmTexto = (km: number) => `${km.toLocaleString("es-CL", { maximumFractionDigits: 1 })} km`;
