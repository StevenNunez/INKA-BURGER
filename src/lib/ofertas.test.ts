import { describe, expect, it } from "vitest";
import { cobrar, momentoDeChile, ofertaVigente } from "./ofertas";
import type { Oferta } from "./tipos";

const oferta = (o: Partial<Oferta>): Oferta => ({
  id: "o", nombre: "Oferta", tipo: "2x1", producto_id: "clasica", precio_oferta: null, porcentaje: null, desde: null, hasta: null,
  dias: null, hora_desde: null, hora_hasta: null, inicio: null, fin: null, slug: "oferta", ...o,
});
const clasica = { id: "clasica", precio: 8990 };
const martes = momentoDeChile(new Date("2026-12-22T22:59:00Z")); // 19:59 en Chile

describe("cobrar", () => {
  it("2x1: paga la mitad, y la impar completa", () => {
    const o = [oferta({})];
    expect([1, 2, 3, 20].map((n) => cobrar(clasica, n, o, martes).monto)).toEqual([8990, 8990, 17980, 89900]);
    expect(cobrar(clasica, 3, o, martes)).toMatchObject({ cantidadPagada: 2, gratis: 1 });
  });
  it("una flash deja de valer a su hora exacta", () => {
    const o = [oferta({ fin: "2026-12-22T23:00:00Z" })];
    expect(cobrar(clasica, 2, o, martes).monto).toBe(8990);
    expect(cobrar(clasica, 2, o, momentoDeChile(new Date("2026-12-22T23:00:00Z"))).monto).toBe(17980);
  });
  it("entre varias gana la mejor para el cliente, y no se suman", () => {
    const o = [oferta({ nombre: "20%", tipo: "porcentaje", porcentaje: 20, producto_id: null }), oferta({ nombre: "2x1" })];
    expect(cobrar(clasica, 1, o, martes)).toMatchObject({ oferta: "20%", monto: 7192 });
    expect(cobrar(clasica, 2, o, martes)).toMatchObject({ oferta: "2x1", monto: 8990 });
  });
  it("un precio de oferta mayor que el normal no se aplica, ni la oferta de otro producto", () => {
    expect(cobrar(clasica, 1, [oferta({ tipo: "precio", precio_oferta: 9990 }), oferta({ tipo: "precio", precio_oferta: 10, producto_id: "otro" })], martes).monto).toBe(8990);
  });
});

it("los días y las horas se miran en hora de Chile", () => {
  const nocheDelMartes = momentoDeChile(new Date("2026-12-23T02:30:00Z")); // miércoles en UTC, martes 23:30 en Chile
  expect(ofertaVigente(oferta({ dias: [2] }), nocheDelMartes)).toBe(true);
  expect(ofertaVigente(oferta({ dias: [3] }), nocheDelMartes)).toBe(false);
  expect(ofertaVigente(oferta({ hora_desde: 900, hora_hasta: 1199 }), martes)).toBe(false);
});
