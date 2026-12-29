import { fechaCorta, fechaDeRegreso, hhmm, horaDeChile, inicioDelDia, instanteDeChile, NEGOCIO, sumarDias } from "./negocio";

/** Minutos desde medianoche, en hora de Chile. `cierra` llega hasta 1440 (medianoche). */
export type Turno = { abre: number; cierra: number };
export type Cierre = { desde: string; hasta: string; motivo: string };

/** Los datos de la cuenta para quien paga por transferencia. */
export type Transferencia = { activa: boolean; titular: string; rut: string; banco: string; tipo: string; numero: string; correo: string };

/** «Volvemos pronto»: mientras está activo, la portada anuncia el regreso y no se vende, salvo en preventa. */
export type Regreso = {
  activo: boolean;
  /** Día de la apertura, AAAA-MM-DD. */
  fecha: string;
  /** Anunciar la preventa. Se puede comprar recién cuando además hay cómo pagar (ver `modoDelSitio`). */
  preventa: boolean;
  porcentaje: number;
  obsequio: string;
};

/** Lo que el local cambia desde Panel → Local. */
export type Ajustes = {
  /** De domingo (0) a sábado (6); null = ese día no abren. */
  horario: (Turno | null)[];
  cierres: Cierre[];
  /** null = recibiendo pedidos. `hasta: null` = en pausa hasta que alguien la quite. */
  pausa: { hasta: string | null } | null;
  /** Vacíos mientras el local no los dé: el sitio no muestra un dato inventado. */
  telefono: string;
  instagram: string;
  razonSocial: string;
  rut: string;
  /** Cuánto tarda un pedido "para ahora", en minutos, para mostrarlo. */
  demora: { retiro: string; delivery: string };
  /** Pedidos que aguanta la plancha en cada cuarto de hora. null = sin tope. */
  tope: number | null;
  /** Hora peak: minutos que se suman a la demora, hasta una hora. */
  extra: { minutos: number; hasta: string } | null;
  transferencia: Transferencia | null;
  regreso: Regreso | null;
};

export const AJUSTES_BASE: Ajustes = {
  horario: Array.from({ length: 7 }, () => ({ abre: 12 * 60 + 30, cierra: 23 * 60 })),
  cierres: [],
  pausa: null,
  telefono: "",
  instagram: "",
  razonSocial: "",
  rut: "",
  demora: { retiro: "20 a 30", delivery: "40 a 55" },
  tope: null,
  extra: null,
  transferencia: null,
  regreso: null,
};

/* ----------------------------------------------------------------- regreso */

/** El anuncio de regreso, si está encendido. */
export const volviendo = (a: Ajustes): Regreso | null => (a.regreso?.activo ? a.regreso : null);
/** La preventa, si está anunciada: los pedidos son solo para el día de la apertura. */
export const preventaDe = (a: Ajustes): Regreso | null => (a.regreso?.activo && a.regreso.preventa ? a.regreso : null);

/** El instante en que abre ese día, según el horario del local. */
export function aperturaDe(a: Ajustes, r: Regreso): Date {
  const turno = turnoDe(a, r.fecha) ?? a.horario.find((t) => t) ?? { abre: 750 };
  return instanteDeChile(r.fecha, turno.abre)!;
}

/* ----------------------------------------------------------------- horario */

const cierreDe = (a: Ajustes, fecha: string) => a.cierres.find((c) => fecha >= c.desde && fecha <= c.hasta) ?? null;

/** El turno de un día (AAAA-MM-DD), o null si ese día no abren. */
export function turnoDe(a: Ajustes, fecha: string): Turno | null {
  if (cierreDe(a, fecha)) return null;
  return a.horario[new Date(`${fecha}T12:00:00Z`).getUTCDay()] ?? null;
}

const pausaActiva = (a: Ajustes, ahora: Date) => !!a.pausa && (!a.pausa.hasta || ahora < new Date(a.pausa.hasta));
/** En pausa y sin hora de vuelta: tampoco se puede agendar. */
export const sinVuelta = (a: Ajustes) => !!a.pausa && !a.pausa.hasta;

function dentroDelTurno(a: Ajustes, d: Date) {
  const { fecha, minutos } = horaDeChile(d);
  const t = turnoDe(a, fecha);
  return !!t && minutos >= t.abre && minutos < t.cierra;
}

export const abiertoAhora = (a: Ajustes, ahora = new Date()) => dentroDelTurno(a, ahora) && !pausaActiva(a, ahora);

/** Desde cuándo se vuelve a recibir pedidos "para ahora", contando pausa, días cerrados y horario. */
function proximaApertura(a: Ajustes, ahora: Date): Date | null {
  if (sinVuelta(a)) return null;
  const desde = pausaActiva(a, ahora) ? new Date(a.pausa!.hasta!) : ahora;
  if (dentroDelTurno(a, desde)) return desde;
  const hoy = horaDeChile(desde);
  for (let i = 0; i <= 60; i++) {
    const fecha = sumarDias(hoy.fecha, i);
    const t = turnoDe(a, fecha);
    if (t && (i > 0 || hoy.minutos < t.abre)) return instanteDeChile(fecha, t.abre);
  }
  return null;
}

/** "Abierto · hasta 23:00", "En pausa · volvemos a las 20:30", "Cerrado · abrimos mañana a las 12:30". */
export function textoEstado(a: Ajustes, ahora = new Date()): { abierto: boolean; texto: string } {
  const { fecha } = horaDeChile(ahora);
  const regreso = volviendo(a);
  if (regreso) return { abierto: false, texto: `Volvemos el ${fechaDeRegreso(regreso.fecha)}` };
  if (abiertoAhora(a, ahora)) return { abierto: true, texto: `Abierto · hasta ${hhmm(turnoDe(a, fecha)!.cierra)}` };
  const vuelta = proximaApertura(a, ahora);
  if (!vuelta) return { abierto: false, texto: "Por ahora no estamos recibiendo pedidos" };
  const v = horaDeChile(vuelta);
  const hora = `a las ${hhmm(v.minutos)}`;
  if (pausaActiva(a, ahora) && v.fecha === fecha) return { abierto: false, texto: `En pausa · volvemos ${hora}` };
  const dia = v.fecha === fecha ? "" : v.fecha === sumarDias(fecha, 1) ? "mañana " : `el ${fechaCorta(v.fecha)} `;
  const motivo = cierreDe(a, fecha)?.motivo;
  return { abierto: false, texto: `Cerrado${motivo ? ` por ${motivo}` : ""} · abrimos ${dia}${hora}` };
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** "Todos los días, 12:30 a 23:00" o "Lun a jue, 12:30 a 23:00 · Vie y sáb, 12:30 a 00:00 · Dom, cerrado". */
export function horarioTexto(a: Ajustes) {
  const grupos: { dias: number[]; texto: string }[] = [];
  for (const dia of [1, 2, 3, 4, 5, 6, 0]) {
    const t = a.horario[dia];
    const texto = t ? `${hhmm(t.abre)} a ${hhmm(t.cierra)}` : "cerrado";
    const ultimo = grupos.at(-1);
    if (ultimo?.texto === texto) ultimo.dias.push(dia);
    else grupos.push({ dias: [dia], texto });
  }
  if (grupos.length === 1) return grupos[0].texto === "cerrado" ? "Cerrado por ahora" : `Todos los días, ${grupos[0].texto}`;
  return grupos
    .map(({ dias, texto }) => {
      const [uno, otro] = [DIAS[dias[0]], DIAS[dias.at(-1)!]];
      const cuales = dias.length === 1 ? uno : `${uno} ${dias.length === 2 ? "y" : "a"} ${otro}`;
      return `${cuales[0].toUpperCase()}${cuales.slice(1)}, ${texto}`;
    })
    .join(" · ");
}

/* ------------------------------------------------------------------ agenda */

/** Últimos minutos del turno en que ya no se agenda. */
const ANTES_DEL_CIERRE = 15;
/** Quien eligió la primera hora disponible se demora en llenar sus datos: no se le rechaza por eso. */
const MARGEN_MINUTOS = 10;

/** Días y horas que se pueden agendar, en hora de Chile. */
export function opcionesDeAgenda(a: Ajustes, ahora = new Date()) {
  if (sinVuelta(a)) return [];
  const pausa = a.pausa?.hasta ? new Date(a.pausa.hasta).getTime() : 0;
  // Se redondea al minuto siguiente: la hora ofrecida siempre cumple la anticipación.
  const minimo = horaDeChile(new Date(Math.max(ahora.getTime() + NEGOCIO.agendaMinimoMinutos * 60_000, pausa) + 59_999));
  const hoy = horaDeChile(ahora).fecha;
  const dias: { fecha: string; etiqueta: string; horas: number[] }[] = [];
  // En preventa se pide solo para el día de la apertura, aunque falte más de una semana.
  const preventa = preventaDe(a);
  const fechas = preventa ? [preventa.fecha] : Array.from({ length: NEGOCIO.agendaMaximoDias }, (_, i) => sumarDias(hoy, i));
  for (const fecha of fechas) {
    const t = turnoDe(a, fecha);
    if (!t || fecha < minimo.fecha) continue;
    const horas: number[] = [];
    for (let m = t.abre; m <= t.cierra - ANTES_DEL_CIERRE; m += 15) if (fecha > minimo.fecha || m >= minimo.minutos) horas.push(m);
    if (horas.length) dias.push({ fecha, etiqueta: fecha === hoy ? "Hoy" : fecha === sumarDias(hoy, 1) ? "Mañana" : fechaCorta(fecha), horas });
  }
  return dias;
}

/** Valida una hora agendada: día abierto, dentro del horario, con anticipación y no muy lejos. */
export function revisarAgenda(a: Ajustes, fecha: string, minutos: number, ahora = new Date()): string | null {
  if (sinVuelta(a)) return "Por ahora no estamos recibiendo pedidos. Vuelve a intentarlo más tarde.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Esa fecha no es válida.";
  const preventa = preventaDe(a);
  if (preventa && fecha !== preventa.fecha) return `Los pedidos anticipados son para el ${fechaDeRegreso(preventa.fecha)}.`;
  const t = turnoDe(a, fecha);
  if (!t) return "Ese día no abrimos. Elige otro.";
  if (minutos < t.abre || minutos > t.cierra - ANTES_DEL_CIERRE) return `Elige una hora entre ${hhmm(t.abre)} y ${hhmm(t.cierra - ANTES_DEL_CIERRE)}.`;
  const d = instanteDeChile(fecha, minutos);
  if (!d) return "Esa fecha no es válida.";
  const diff = d.getTime() - ahora.getTime();
  if (diff < (NEGOCIO.agendaMinimoMinutos - MARGEN_MINUTOS) * 60_000) return `Agenda con al menos ${NEGOCIO.agendaMinimoMinutos} minutos de anticipación.`;
  if (!preventa && diff > NEGOCIO.agendaMaximoDias * 86_400_000) return `Puedes agendar hasta ${NEGOCIO.agendaMaximoDias} días adelante.`;
  if (a.pausa?.hasta && d < new Date(a.pausa.hasta)) return "A esa hora no estamos recibiendo pedidos. Elige una más tarde.";
  return null;
}

/* --------------------------------------------------------------- capacidad */

const CUARTO = 15 * 60_000;
/** Cuánto se puede correr un pedido "para ahora" antes de decirle a la persona que mejor agende. */
const ESPERA_MAXIMA = 3;

/** Cuántos pedidos tiene tomados cada cuarto de hora de la plancha (clave: instante ISO en que parte). */
export type Ocupados = Record<string, number>;

const bloque = (ms: number) => new Date(Math.floor(ms / CUARTO) * CUARTO).toISOString();
/** El cuarto de hora de plancha que ocupa un agendado: se prepara un rato antes de su hora. */
export const bloqueDeAgendado = (para: Date) => bloque(para.getTime() - NEGOCIO.prepararAntes * 60_000);

const lleno = (a: Ajustes, ocupados: Ocupados, b: string) => a.tope !== null && (ocupados[b] ?? 0) >= a.tope;

/** El primer cuarto de hora con espacio para un pedido "para ahora", y cuánto lo atrasa. Null: no hay en un buen rato. */
export function bloqueParaAhora(a: Ajustes, ocupados: Ocupados, ahora = new Date()): { bloque: string; atraso: number } | null {
  for (let i = 0; i <= ESPERA_MAXIMA; i++) {
    const b = bloque(ahora.getTime() + i * CUARTO);
    if (!lleno(a, ocupados, b)) return { bloque: b, atraso: i * 15 };
  }
  return null;
}

export function agendaConEspacio(a: Ajustes, ocupados: Ocupados, fecha: string, minutos: number) {
  const d = instanteDeChile(fecha, minutos);
  return !!d && !lleno(a, ocupados, bloqueDeAgendado(d));
}

export const extraVigente = (a: Ajustes, ahora = new Date()) => (a.extra && ahora < new Date(a.extra.hasta) ? a.extra.minutos : 0);

/** "40 a 55" más la hora peak y el atraso por tope: "55 a 70". */
export const demoraTexto = (a: Ajustes, ahora = new Date(), atraso = 0) => a.demora.delivery.replace(/\d+/g, (n) => String(Number(n) + extraVigente(a, ahora) + atraso));

/* -------------------------------------------------------------------- pago */

/**
 * Hasta cuándo se puede pagar un pedido. Uno "para ahora" no puede pagarse con el local
 * ya cerrado; si se pide al filo del cierre quedan al menos 10 minutos para pagar.
 */
export function vencimientoDelPago(a: Ajustes, cuando: "ahora" | "agendado", ahora = new Date()): Date {
  const limite = ahora.getTime() + NEGOCIO.pagoMinutos * 60_000;
  if (cuando === "agendado") return new Date(limite);
  const { fecha } = horaDeChile(ahora);
  const t = turnoDe(a, fecha);
  const cierre = !t ? limite : t.cierra >= 1440 ? inicioDelDia(sumarDias(fecha, 1)).getTime() : (instanteDeChile(fecha, t.cierra)?.getTime() ?? limite);
  return new Date(Math.max(ahora.getTime() + 10 * 60_000, Math.min(limite, cierre)));
}

/* -------------------------------------------------------------------- otros */

/** Revisa un RUT con su dígito verificador y lo deja como 76.543.210-K. Null si no es válido. */
export function rutValido(texto: string): string | null {
  const limpio = texto.replace(/[.\s-]/g, "").toUpperCase();
  if (!/^\d{7,8}[\dK]$/.test(limpio)) return null;
  const cuerpo = limpio.slice(0, -1);
  let suma = 0;
  [...cuerpo].reverse().forEach((n, i) => (suma += Number(n) * (2 + (i % 6))));
  const resto = 11 - (suma % 11);
  const digito = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
  if (digito !== limpio.at(-1)) return null;
  return `${cuerpo.replace(/\B(?=(\d{3})+$)/g, ".")}-${digito}`;
}
