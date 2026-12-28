import { expect, it } from "vitest";
import { bolsasDe } from "./despacho";
import { agrupar } from "./lineas";
import { AJUSTES_BASE, demoraTexto } from "./local";

const i = (nombre: string, tipo = "producto", para: string | null = null, cantidad = 1) => ({ nombre, tipo, para, cantidad, nota: null });

it("cada agregado queda con su producto, una sola vez aunque haya 2x1", () => {
  const { productos, salsas } = agrupar([i("Criolla"), i("Criolla (2x1)"), i("Tocino", "agregado", "Criolla"), i("Luco"), i("Salsa extra Ají", "salsa_extra")]);
  expect(productos.map((p) => [p.nombre, p.agregados.length])).toEqual([["Criolla", 1], ["Criolla (2x1)", 0], ["Luco", 0]]);
  expect(salsas).toHaveLength(1);
});

it("sugiere una bolsa cada cuatro productos, y respeta lo que puso el local", () => {
  expect(bolsasDe({ pedido_items: [i("A", "producto", null, 4), i("Tocino", "agregado", "A", 8)] })).toBe(1);
  expect(bolsasDe({ pedido_items: [i("A", "producto", null, 5)] })).toBe(2);
  expect(bolsasDe({ bolsas: 3, pedido_items: [i("A")] })).toBe(3);
});

it("la hora peak y la fila suman a la demora, y la hora peak se apaga sola", () => {
  const a = { ...AJUSTES_BASE, extra: { minutos: 15, hasta: "2026-12-22T19:00:00Z" } };
  expect(demoraTexto(a, new Date("2026-12-22T18:00:00Z"), 15)).toBe("70 a 85");
  expect(demoraTexto(a, new Date("2026-12-22T19:00:00Z"))).toBe("40 a 55");
});
