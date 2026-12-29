import { describe, expect, it } from "vitest";
import { abiertoAhora, AJUSTES_BASE, aperturaDe, horarioTexto, opcionesDeAgenda, revisarAgenda, rutValido, textoEstado, type Ajustes, vencimientoDelPago } from "./local";
import { instanteDeChile } from "./negocio";

// En diciembre Chile está en UTC-3: las 22:55 son las 01:55 UTC del día siguiente. El 22-12-2026 es martes.
const d = (s: string) => new Date(s);
const con = (x: Partial<Ajustes>): Ajustes => ({ ...AJUSTES_BASE, ...x });
const TARDE = d("2026-12-22T18:00:00Z"); // 15:00
const navidad = con({ cierres: [{ desde: "2026-12-25", hasta: "2026-12-25", motivo: "Navidad" }] });

describe("vencimiento del pago", () => {
  const iso = (ahora: string, a = AJUSTES_BASE) => vencimientoDelPago(a, "ahora", d(ahora)).toISOString();
  it("dura 30 minutos en horario normal", () => expect(iso("2026-12-22T18:00:00Z")).toBe("2026-12-22T18:30:00.000Z"));
  it("no pasa del cierre", () => expect(iso("2026-12-23T01:40:00Z")).toBe("2026-12-23T02:00:00.000Z"));
  it("al filo del cierre deja 10 minutos para pagar", () => expect(iso("2026-12-23T01:55:00Z")).toBe("2026-12-23T02:05:00.000Z"));
  it("si cierran a medianoche, vence a medianoche", () => {
    expect(iso("2026-12-23T02:45:00Z", con({ horario: Array(7).fill({ abre: 750, cierra: 1440 }) }))).toBe("2026-12-23T03:00:00.000Z");
  });
  it("un agendado vence siempre antes de su hora", () => {
    const ahora = d("2026-12-22T17:10:00Z"); // 14:10: las 15:00 se aceptan por el margen
    expect(revisarAgenda(AJUSTES_BASE, "2026-12-22", 15 * 60, ahora)).toBeNull();
    expect(vencimientoDelPago(AJUSTES_BASE, "agendado", ahora).getTime()).toBeLessThan(instanteDeChile("2026-12-22", 15 * 60)!.getTime());
  });
});

describe("abierto o cerrado", () => {
  it("abre 12:30 y cierra 23:00", () => {
    expect(["2026-12-22T15:29:00Z", "2026-12-22T15:30:00Z", "2026-12-23T01:59:00Z", "2026-12-23T02:00:00Z"].map((x) => abiertoAhora(AJUSTES_BASE, d(x)))).toEqual([false, true, true, false]);
  });
  it("cada día tiene su horario", () => {
    const a = con({ horario: AJUSTES_BASE.horario.map((t, i) => (i === 2 ? null : t)) });
    expect(abiertoAhora(a, TARDE)).toBe(false);
    expect(textoEstado(a, TARDE).texto).toBe("Cerrado · abrimos mañana a las 12:30");
  });
  it("un feriado no abre, y dice cuándo vuelven", () => {
    const enNavidad = d("2026-12-25T18:00:00Z");
    expect(abiertoAhora(navidad, enNavidad)).toBe(false);
    expect(textoEstado(navidad, enNavidad).texto).toBe("Cerrado por Navidad · abrimos mañana a las 12:30");
  });
  it("cerrado siempre: no promete una apertura", () => {
    expect(textoEstado(con({ horario: Array(7).fill(null) }), TARDE)).toEqual({ abierto: false, texto: "Por ahora no estamos recibiendo pedidos" });
  });
});

describe("pausa", () => {
  it("con hora de vuelta frena lo de ahora y lo agendado antes de esa hora", () => {
    const a = con({ pausa: { hasta: "2026-12-22T21:10:00Z" } }); // 18:10
    expect(abiertoAhora(a, TARDE)).toBe(false);
    expect(textoEstado(a, TARDE).texto).toBe("En pausa · volvemos a las 18:10");
    expect(opcionesDeAgenda(a, TARDE)[0].horas[0]).toBe(18 * 60 + 15);
    expect(revisarAgenda(a, "2026-12-22", 17 * 60, TARDE)).toMatch(/más tarde/);
    expect(abiertoAhora(a, d("2026-12-22T21:10:00Z"))).toBe(true); // se quita sola
  });
  it("por el resto del día: se vuelve mañana al abrir", () => {
    const a = con({ pausa: { hasta: "2026-12-23T03:00:00Z" } });
    expect(textoEstado(a, TARDE).texto).toBe("Cerrado · abrimos mañana a las 12:30");
    expect(opcionesDeAgenda(a, TARDE)[0].fecha).toBe("2026-12-23");
  });
  it("sin hora de vuelta no recibe nada", () => {
    const a = con({ pausa: { hasta: null } });
    expect(abiertoAhora(a, TARDE)).toBe(false);
    expect(opcionesDeAgenda(a, TARDE)).toEqual([]);
    expect(revisarAgenda(a, "2026-12-23", 15 * 60, TARDE)).toMatch(/no estamos recibiendo/);
  });
});

it("todo lo que se ofrece para agendar se acepta, y los feriados no se ofrecen", () => {
  const ahora = d("2026-12-22T18:00:30Z");
  const opciones = opcionesDeAgenda(navidad, ahora);
  expect(opciones.map((o) => o.fecha)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-26", "2026-12-27", "2026-12-28"]);
  for (const o of opciones) for (const h of o.horas) expect(revisarAgenda(navidad, o.fecha, h, ahora)).toBeNull();
  expect(revisarAgenda(navidad, "2026-12-25", 15 * 60, ahora)).toMatch(/no abrimos/);
});

it("escribe el horario agrupando los días", () => {
  expect(horarioTexto(AJUSTES_BASE)).toBe("Todos los días, 12:30 a 23:00");
  const t = { abre: 750, cierra: 1380 };
  const finde = { abre: 750, cierra: 1440 };
  expect(horarioTexto(con({ horario: [null, t, t, t, t, finde, finde] }))).toBe("Lun a jue, 12:30 a 23:00 · Vie y sáb, 12:30 a 00:00 · Dom, cerrado");
});

it("revisa el dígito del RUT", () => {
  expect(rutValido("12345678-5")).toBe("12.345.678-5");
  expect(rutValido("12.345.678-4")).toBeNull();
});

describe("volvemos pronto", () => {
  const base = { ...AJUSTES_BASE, regreso: { activo: true, fecha: "2027-01-20", preventa: true, porcentaje: 20, obsequio: "Un obsequio" } };
  const HOY = new Date("2026-12-29T15:00:00Z");

  it("anuncia la fecha en vez del horario y sabe a qué hora abre", () => {
    expect(textoEstado(base, HOY)).toEqual({ abierto: false, texto: "Volvemos el 20 de enero" });
    expect(aperturaDe(base, base.regreso).toISOString()).toBe("2027-01-20T15:30:00.000Z");
  });

  it("en preventa solo se agenda el día de la apertura, aunque falten semanas", () => {
    const dias = opcionesDeAgenda(base, HOY);
    expect(dias.map((d) => d.fecha)).toEqual(["2027-01-20"]);
    expect(dias[0].horas[0]).toBe(750);
    expect(revisarAgenda(base, "2027-01-20", 1200, HOY)).toBeNull();
    expect(revisarAgenda(base, "2026-12-30", 1200, HOY)).toContain("20 de enero");
  });

  it("sin preventa, la agenda del equipo sigue siendo la de siempre", () => {
    const a = { ...base, regreso: { ...base.regreso, preventa: false } };
    expect(opcionesDeAgenda(a, HOY)[0].fecha).toBe("2026-12-29");
    expect(revisarAgenda(a, "2027-01-20", 1200, HOY)).toContain("7 días");
  });
});
