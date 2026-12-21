/**
 * Datos del local. Los marcados PROVISORIO los tiene que confirmar el dueño
 * (16-12-2026): dirección, teléfono, horario e Instagram todavía no los tenemos.
 */
export const NEGOCIO = {
  nombre: "Inka Burger",
  lema: "Burgers y sándwiches artesanales",
  direccion: "Dirección por confirmar", // PROVISORIO
  telefono: "+56 9 0000 0000", // PROVISORIO
  instagram: "https://www.instagram.com/", // PROVISORIO
  zonaHoraria: "America/Santiago",
  /** Horario de cocina, todos los días. PROVISORIO. Minutos desde medianoche. */
  abre: 12 * 60 + 30,
  cierra: 23 * 60,
  /** Cuánto tarda un pedido "para ahora", para mostrarlo. */
  demoraMinutos: { retiro: "20 a 30", delivery: "40 a 55" },
  /** Un pedido agendado: con al menos esta anticipación y hasta estos días. */
  agendaMinimoMinutos: 60,
  agendaMaximoDias: 7,
} as const;

export const horarioTexto = () => `Todos los días, ${hhmm(NEGOCIO.abre)} a ${hhmm(NEGOCIO.cierra)}`;

export function hhmm(minutos: number) {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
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

export function abiertoAhora(d = new Date()) {
  const { minutos } = horaDeChile(d);
  return minutos >= NEGOCIO.abre && minutos < NEGOCIO.cierra;
}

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

/** Valida una hora agendada: dentro del horario, con anticipación y no muy lejos. */
export function revisarAgenda(fecha: string, minutos: number, ahora = new Date()): string | null {
  if (minutos < NEGOCIO.abre || minutos > NEGOCIO.cierra - 15) return `Elige una hora entre ${hhmm(NEGOCIO.abre)} y ${hhmm(NEGOCIO.cierra - 15)}.`;
  const d = instanteDeChile(fecha, minutos);
  if (!d) return "Esa fecha no es válida.";
  const diff = d.getTime() - ahora.getTime();
  if (diff < NEGOCIO.agendaMinimoMinutos * 60_000) return `Agenda con al menos ${NEGOCIO.agendaMinimoMinutos} minutos de anticipación.`;
  if (diff > NEGOCIO.agendaMaximoDias * 86_400_000) return `Puedes agendar hasta ${NEGOCIO.agendaMaximoDias} días adelante.`;
  return null;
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
