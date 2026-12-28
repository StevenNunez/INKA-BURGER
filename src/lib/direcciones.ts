import "server-only";

import type { Punto } from "./despacho";
import { NEGOCIO } from "./negocio";

/**
 * Buscador de direcciones sobre OpenStreetMap (servicio Photon, sin clave). Conoce las calles, pero no
 * todos los números: cuando falta el número la persona ajusta el punto en el mapa. Se consulta desde
 * el servidor para no exponer a cada cliente ante el servicio.
 */
export type Sugerencia = Punto & { texto: string; sector: string; exacta: boolean };

type Lugar = { geometry: { coordinates: [number, number] }; properties: { osm_key?: string; name?: string; street?: string; housenumber?: string; district?: string; locality?: string; city?: string } };

/** Cuánto se busca alrededor del local, en grados (unos 15 km): más allá no hay reparto. */
const ALREDEDOR = 0.14;

const limpio = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TIPO = /^(calle|pasaje|pje|psje|psj|avenida|avda|av)\.?\s+/i;

/** "Calle Tiaca 1584, depto 3" → { calle: "Tiaca", numero: "1584" }. Un número al principio es parte del nombre ("18 de Septiembre 40"). */
export function partir(direccion: string) {
  const base = direccion.split(",")[0].trim().replace(TIPO, "").replace(/\s+(?:n[°º]|nro\.?|#)\s*(?=\d)/i, " ");
  const m = base.match(/^(.*?\D)\s*(\d{1,5}(?:-?[a-z])?)$/i);
  return m ? { calle: m[1].trim(), numero: m[2] } : { calle: base, numero: "" };
}

/** Comparten alguna palabra del nombre ("Balmaceda" y "Avenida José Manuel Balmaceda"). */
function seParecen(calle: string, otra: string) {
  const nombre = limpio(otra);
  return limpio(calle).split(/\s+/).some((x) => x.length > 2 && nombre.includes(x));
}

async function consultar(q: string, centro: Punto, radio: number): Promise<Lugar[]> {
  const u = new URL("https://photon.komoot.io/api/");
  u.search = new URLSearchParams({ q, lat: String(centro.lat), lon: String(centro.lon), limit: "15", bbox: [centro.lon - radio, centro.lat - radio, centro.lon + radio, centro.lat + radio].join(",") }).toString();
  for (let intento = 0; ; intento++) {
    const r = await fetch(u, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (r.ok) return ((await r.json()) as { features?: Lugar[] }).features ?? [];
    if (intento || r.status < 500) throw new Error(`Buscador de direcciones: ${r.status}`);
  }
}

const calleDe = (l: Lugar) => l.properties.street ?? (l.properties.osm_key === "highway" ? l.properties.name : undefined);

export async function buscarDireccion(texto: string): Promise<Sugerencia[]> {
  const { calle, numero } = partir(texto);
  if (calle.length < 3) return [];
  const { ubicacion } = NEGOCIO;
  let lugares = await consultar(numero ? `${calle} ${numero}` : calle, ubicacion, ALREDEDOR);
  if (numero && !lugares.some(calleDe)) lugares = await consultar(calle, ubicacion, ALREDEDOR);

  const porCalle = new Map<string, Sugerencia>();
  for (const l of lugares) {
    const nombre = calleDe(l);
    if (!nombre) continue;
    const sector = [l.properties.district ?? l.properties.locality, l.properties.city].filter(Boolean).join(", ");
    const exacta = !!numero && limpio(l.properties.housenumber ?? "") === limpio(numero);
    const clave = limpio(`${nombre}|${l.properties.city ?? ""}`);
    const ya = porCalle.get(clave);
    // Una avenida viene en varios tramos: queda uno, y manda el que tiene el número exacto.
    if (ya && (ya.exacta || !exacta)) continue;
    const [lon, lat] = l.geometry.coordinates;
    porCalle.set(clave, { texto: numero ? `${nombre} ${numero}` : nombre, sector, lat, lon, exacta });
  }
  // El buscador perdona errores de tipeo y a veces trae otras calles: esas quedan solo si no hubo nada parecido.
  const todas = [...porCalle.values()];
  const parecidas = todas.filter((x) => seParecen(calle, x.texto));
  return (parecidas.length ? parecidas : todas).sort((a, b) => Number(b.exacta) - Number(a.exacta)).slice(0, 5);
}

/** ¿La calle escrita pasa cerca del punto marcado? null: no se pudo saber. */
export async function calzaConElPunto(direccion: string, punto: Punto): Promise<boolean | null> {
  const { calle } = partir(direccion);
  try {
    const cerca = await consultar(calle, punto, 0.008); // unos 800 metros
    return cerca.some((l) => seParecen(calle, calleDe(l) ?? ""));
  } catch {
    return null;
  }
}
