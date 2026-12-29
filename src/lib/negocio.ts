/**
 * Lo fijo del local y del funcionamiento del sitio. El horario, el contacto y los datos
 * legales los cambia el local desde el panel: ver `local.ts`.
 */
export const NEGOCIO = {
  nombre: "Inka Burger",
  lema: "Burgers y sándwiches artesanales",
  /** Solo delivery (28-12-2026): la dirección no se publica. Queda para los pedidos antiguos con retiro. */
  direccion: "Calle Tiaca 1584, La Serena",
  /** Abre Google Maps (la app, en el teléfono) con el local marcado. */
  mapa: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Calle Tiaca 1584, La Serena, Chile")}`,
  /** Desde aquí se mide el despacho. */
  ubicacion: { lat: -29.9181, lon: -71.2311 },
  /** Donde se abre el mapa si no se encontró la calle: el centro de La Serena. */
  centroMapa: { lat: -29.9045, lon: -71.2489 },
  zonaHoraria: "America/Santiago",
  /** Un pedido agendado: con al menos esta anticipación y hasta estos días. */
  agendaMinimoMinutos: 60,
  agendaMaximoDias: 7,
  /** Un agendado entra a la plancha (y se imprime) estos minutos antes de su hora. */
  prepararAntes: 45,
  /** Cuánto dura el enlace de pago. Menos que la anticipación mínima de un agendado. */
  pagoMinutos: 30,
} as const;

/** 750 → "12:30". La medianoche de cierre (1440) es "00:00". */
export function hhmm(minutos: number) {
  return `${String(Math.floor(minutos / 60) % 24).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Fecha (AAAA-MM-DD) y minutos del día en la hora de Chile. */
export function horaDeChile(d = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: NEGOCIO.zonaHoraria,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "00";
  return { fecha: `${v("year")}-${v("month")}-${v("day")}`, minutos: Number(v("hour")) * 60 + Number(v("minute")) };
}

/** Suma días a una fecha AAAA-MM-DD. */
export function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-25" → "viernes 25 de dic". */
export const fechaCorta = (fecha: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "short" }).format(new Date(`${fecha}T12:00:00Z`)).replace(",", "");

/** "2027-01-20" → "20 de enero". */
export const fechaDeRegreso = (fecha: string) => new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${fecha}T12:00:00Z`));
/** "2027-01-20" → "miércoles 20 de enero de 2027". */
export const fechaCompleta = (fecha: string) =>
  new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${fecha}T12:00:00Z`)).replace(",", "");

/** Convierte fecha + hora de Chile a un instante. Prueba los dos desfases posibles de Chile (-03 y -04). */
export function instanteDeChile(fecha: string, minutos: number): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  for (const desfase of ["-03:00", "-04:00"]) {
    const d = new Date(`${fecha}T${hhmm(minutos)}:00${desfase}`);
    const vuelta = horaDeChile(d);
    if (vuelta.fecha === fecha && vuelta.minutos === minutos) return d;
  }
  return null;
}

/** Cuándo empieza un día en Chile. El día que se adelanta la hora no existe la medianoche: parte a la 01:00. */
export function inicioDelDia(fecha: string): Date {
  const d = instanteDeChile(fecha, 0) ?? instanteDeChile(fecha, 60);
  if (!d) throw new Error(`Fecha no válida: ${fecha}`);
  return d;
}

export const fechaLarga = (d: Date | string) =>
  new Intl.DateTimeFormat("es-CL", {
    timeZone: NEGOCIO.zonaHoraria,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
