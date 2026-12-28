import { beforeEach, describe, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof baseFalsa>, cuentas: vi.fn(), equipo: vi.fn(), correo: vi.fn() }));
vi.mock("@/lib/avisos", () => ({ avisarCuentas: m.cuentas, avisarEquipo: m.equipo }));
vi.mock("@/lib/correo", () => ({ correoConfigurado: () => true, enviarCorreo: m.correo, sitio: () => "https://inka.test" }));
vi.mock("@/lib/errores-servidor", () => ({ anotarError: (e: { error: unknown }) => { throw e.error; } }));
vi.mock("@/lib/supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente }));

import { enviosDe, ofertasPara, ofrecer, postular, repartidorDe, resolverPostulacion, soltar, tomar, type Repartidor } from "./reparto";

const luego = () => new Date(Date.now() + 3600_000).toISOString();
const ficha = (id: string, x: Partial<Repartidor> = {}): Repartidor => ({ id, nombre: `Repartidor ${id}`, telefono: "", email: `${id}@correo.cl`, vehiculo: "moto", estado: "aprobado", activo: true, disponible_hasta: luego(), user_id: `u-${id}`, es_demo: false, ...x });
const pedido = (id: string, x = {}) => ({ id, numero: 7, estado: "en_preparacion", entrega: "delivery", es_demo: false, repartidor_id: null, nombre: "Paula Vidal", telefono: "+56955551234", direccion: "Avenida del Mar 2500", distancia_km: 3.2, ofrecido_en: new Date().toISOString(), zonas_despacho: { pago_repartidor: 4000 }, ...x });
const poner = (repartidores: Repartidor[], pedidos: ReturnType<typeof pedido>[]) => (m.base = baseFalsa({ repartidores, pedidos }, { repartidores: "user_id" }));
const fila = (id: string) => m.base.tablas.pedidos.find((p) => p.id === id)!;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUPABASE_SERVICE_ROLE_KEY = "clave-de-prueba";
});

describe("tomar un envío", () => {
  it("se lo queda el primero, con lo que gana ya fijo", async () => {
    const [a, b] = [ficha("a"), ficha("b")];
    poner([a, b], [pedido("p")]);
    expect(await tomar(a, "p")).toEqual({});
    expect((await tomar(b, "p")).error).toContain("Otra persona");
    expect(fila("p")).toMatchObject({ repartidor_id: "a", pago_repartidor: 4000 });
  });
  it("si alguien se adelanta en el último instante, no se lo quita", async () => {
    const a = ficha("a");
    poner([a], [pedido("p")]);
    m.base.ganchos.antesDeActualizar = (t) => void (t === "pedidos" && (fila("p").repartidor_id = "b"));
    expect((await tomar(a, "p")).error).toContain("Otra persona");
    expect(fila("p").repartidor_id).toBe("b");
  });
  it.each([
    ["sin aprobar", { estado: "postulado" as const, activo: false }],
    ["en pausa", { activo: false }],
    ["desconectado", { disponible_hasta: null }],
    ["con la conexión vencida", { disponible_hasta: "2026-01-01T00:00:00Z" }],
  ])("no puede si está %s", async (_, x) => {
    const a = ficha("a", x);
    poner([a], [pedido("p")]);
    expect((await tomar(a, "p")).error).toBeTruthy();
    expect(await ofertasPara(a)).toEqual([]);
    expect(fila("p").repartidor_id).toBeNull();
  });
  it("lleva como máximo dos a la vez", async () => {
    const a = ficha("a");
    poner([a], [pedido("p"), pedido("x", { repartidor_id: "a" }), pedido("y", { repartidor_id: "a", estado: "en_camino" })]);
    expect((await tomar(a, "p")).error).toContain("Ya llevas 2");
  });
  it("no toma uno que no se ofreció, que ya salió, ni uno de muestra", async () => {
    const a = ficha("a");
    poner([a], [pedido("p", { ofrecido_en: null }), pedido("q", { estado: "en_camino" }), pedido("r", { es_demo: true })]);
    for (const id of ["p", "q", "r"]) expect((await tomar(a, id)).error).toBeTruthy();
  });
});

describe("ofrecer", () => {
  it("suena solo en los activos con espacio, y la oferta no lleva datos del cliente", async () => {
    const lleno = ficha("lleno");
    poner([ficha("a"), ficha("off", { disponible_hasta: null }), ficha("nuevo", { estado: "postulado" }), ficha("demo", { es_demo: true }), lleno], [pedido("p"), pedido("x", { repartidor_id: "lleno" }), pedido("y", { repartidor_id: "lleno" })]);
    await ofrecer("p");
    expect(m.cuentas).toHaveBeenCalledTimes(1);
    expect(m.cuentas.mock.calls[0][0]).toEqual(["u-a"]);
    expect(JSON.stringify(m.cuentas.mock.calls[0][1])).not.toMatch(/Paula|5555|del Mar/);
    expect(Object.keys((await ofertasPara(ficha("a")))[0]).sort()).toEqual(["desde", "gana", "id", "km"]);
  });
  it("no ofrece uno que ya tiene repartidor", async () => {
    poner([ficha("a")], [pedido("p", { repartidor_id: "b" })]);
    await ofrecer("p");
    expect(m.cuentas).not.toHaveBeenCalled();
  });
  it("al soltarlo vuelve a ofrecerse y se entera el local; ya en camino no se puede", async () => {
    const a = ficha("a");
    poner([a, ficha("b")], [pedido("p", { repartidor_id: "a" }), pedido("q", { repartidor_id: "a", estado: "en_camino" })]);
    expect(await soltar(a, "p")).toEqual({});
    expect(fila("p").repartidor_id).toBeNull();
    expect(m.equipo).toHaveBeenCalledTimes(1);
    expect(m.cuentas).toHaveBeenCalledTimes(1);
    expect((await soltar(a, "q")).error).toContain("ya salió");
    expect((await soltar(ficha("b"), "q")).error).toBeTruthy();
  });
});

describe("personas", () => {
  const cuenta = { id: "u1", email: "ana@correo.cl" };
  it("quien se inscribe queda esperando, y recién aprobado puede tomar", async () => {
    poner([], [pedido("p")]);
    await postular(cuenta, { nombre: "Ana Soto", telefono: "+56911112222", vehiculo: "bicicleta" });
    await postular(cuenta, { nombre: "Ana Soto", telefono: "+56911112222", vehiculo: "bicicleta" });
    expect(m.base.tablas.repartidores).toHaveLength(1);
    expect(m.base.tablas.repartidores[0]).toMatchObject({ estado: "postulado", activo: false });
    m.base.tablas.repartidores[0].id = "ana";
    expect(await resolverPostulacion("ana", true, true)).toBe(false); // la demo no aprueba a los de verdad
    expect(await resolverPostulacion("ana", true, false)).toBe(true);
    expect(m.correo).toHaveBeenCalledTimes(1);
    expect(await repartidorDe(cuenta)).toMatchObject({ estado: "aprobado", activo: true });
  });
  it("la ficha que creó el local se une por correo, y no la de otro", async () => {
    poner([ficha("a", { user_id: null, email: "ana@correo.cl" }), ficha("b", { user_id: null })], []);
    expect(await repartidorDe(cuenta)).toMatchObject({ id: "a" });
    expect(m.base.tablas.repartidores[1].user_id).toBeNull();
  });
  it("suma lo que lleva y lo que falta pagarle, solo de sus envíos", async () => {
    const a = ficha("a");
    const hecho = { repartidor_id: "a", estado: "entregado", pago_repartidor: 4000, entregado_en: new Date().toISOString() };
    poner([a], [pedido("p", hecho), pedido("q", { ...hecho, repartidor_pagado_en: "2026-12-01" }), pedido("r", { ...hecho, repartidor_id: "b" }), pedido("s", { repartidor_id: "a", pago_repartidor: 2000 })]);
    const r = await enviosDe(a);
    expect(r).toMatchObject({ hoy: { cuantos: 2, gana: 8000 }, porPagar: 4000 });
    expect(r.llevando.map((e) => e.id)).toEqual(["s"]);
  });
});
