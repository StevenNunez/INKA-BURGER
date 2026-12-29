import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa>, preferencia: vi.fn(), carta: vi.fn(), revalidar: vi.fn(), mp: true, persona: null as null | { email: string }, calza: vi.fn() }));
vi.mock("@/lib/direcciones", () => ({ calzaConElPunto: m.calza }));
vi.mock("@/lib/avisos", () => ({ avisarCambio: vi.fn(), avisarEquipo: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: m.revalidar }));
vi.mock("@/lib/carta", () => ({ leerCarta: m.carta }));
vi.mock("@/lib/correo", () => ({ correoConfigurado: () => false, enviarCorreo: vi.fn(), sitio: () => "https://inka.test" }));
vi.mock("@/lib/errores-servidor", () => ({ anotarError: vi.fn() }));
vi.mock("@/lib/mercadopago", () => ({ mercadoPagoConfigurado: () => m.mp, crearPreferencia: m.preferencia, pagosDelPedido: vi.fn(), devolverPago: vi.fn() }));
vi.mock("@/lib/cuenta", () => ({ clienteActual: async () => null }));
vi.mock("@/lib/supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente, personalActual: async () => m.persona }));

import { hashDe } from "@/lib/pedidos";
import { POST } from "./route";

let ip = 0;
const CERCA = { lat: -29.9181, lon: -71.2411 }; // a 1 km
const pedir = (totalEsperado?: number, cambio: object = {}) =>
  POST(
    new Request("https://inka.test/api/pedidos", {
      method: "POST",
      headers: { "x-forwarded-for": `10.0.0.${++ip}` },
      body: JSON.stringify({ nombre: "Ana", telefono: "+56 9 1111 1111", direccion: "Balmaceda 1000", ...CERCA, cuando: "ahora", salsaIncluida: "aji", items: [{ productoId: "criolla", cantidad: 2 }], totalEsperado, ...cambio }),
    }),
  );

beforeEach(() => {
  m.mp = true;
  m.calza.mockReset().mockResolvedValue(true);
  m.persona = null;
  vi.useFakeTimers({ now: new Date("2026-12-22T23:01:00Z"), toFake: ["Date"] }); // 20:01 en Chile
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "clave-de-prueba");
  m.base = baseFalsa({ pedidos: [], pedido_items: [], recetas: [], insumos: [], combo_componentes: [] });
  m.preferencia.mockReset().mockResolvedValue({ id: "pref-1", init_point: "https://mp.test/pagar" });
  m.carta.mockResolvedValue({
    productos: [{ id: "criolla", nombre: "Inka Criolla", precio: 8990, agotado: false }],
    salsas: [{ id: "aji", nombre: "Ají", precio_extra: 500, agotado: false }],
    zonas: [
      { id: "z4", nombre: "Lejos", detalle: "", hasta_km: 4, costo: 2990, orden: 1 },
      { id: "z2", nombre: "Cerca", detalle: "", hasta_km: 2, costo: 1990, orden: 2 },
    ],
    agregados: [{ id: "tocino", nombre: "Tocino extra", precio: 1200, agotado: false }],
    // Un 2x1 flash que terminó hace un minuto.
    ofertas: [{ id: "f", nombre: "Flash", tipo: "2x1", producto_id: "criolla", desde: null, hasta: null, dias: null, hora_desde: null, hora_hasta: null, inicio: null, fin: "2026-12-22T23:00:00Z" }],
  });
});

it("si la promo venció con la página abierta, no cobra: devuelve el total nuevo", async () => {
  const r = await pedir(10980);
  expect(r.status).toBe(409);
  expect(await r.json()).toMatchObject({ total: 19970 });
  expect(m.base.tablas.pedidos).toHaveLength(0);
  expect(m.preferencia).not.toHaveBeenCalled();
  expect(m.revalidar).toHaveBeenCalled();
});

it("con el total aceptado crea el pago, que vence en 30 minutos, y el enlace de seguimiento abre", async () => {
  const r = await pedir(19970);
  expect(r.status).toBe(200);
  const [fila] = m.base.tablas.pedidos;
  const { seguimiento } = await r.json();
  expect(hashDe(new URL(seguimiento).searchParams.get("t")!)).toBe(fila.token_hash);
  expect(m.preferencia.mock.calls[0][0].venceEn.toISOString()).toBe("2026-12-22T23:31:00.000Z");
});

it("con el local en pausa no crea el pedido", async () => {
  const horario = Array(7).fill({ abre: 750, cierra: 1380 });
  m.base.tablas.ajustes_local = [{ id: 1, horario, cierres: [], pausa: { hasta: "2026-12-23T00:00:00Z" }, telefono: "", instagram: "", razon_social: "", rut: "", demora_retiro: "20", demora_delivery: "40" }];
  const r = await pedir(19970);
  expect(r.status).toBe(400);
  expect(await r.json()).toMatchObject({ campo: "fecha", error: expect.stringContaining("En pausa") });
  expect(m.base.tablas.pedidos).toHaveLength(0);
  expect(m.preferencia).not.toHaveBeenCalled();
});

it("sin Mercado Pago, un visitante no puede comprar", async () => {
  m.mp = false;
  expect((await pedir(19970)).status).toBe(503);
  expect(m.base.tablas.pedidos).toHaveLength(0);
});

it("sin Mercado Pago, el equipo hace una compra de prueba que no toca bodega ni cupones", async () => {
  m.mp = false;
  m.persona = { email: "ana@inka.cl" };
  const r = await pedir(19970);
  const [fila] = m.base.tablas.pedidos;
  expect((await r.json()).pago).toMatch(new RegExp(`^/pago-de-prueba/${fila.id}\\?t=`));
  expect(fila).toMatchObject({ mp_preference_id: "simulado", es_demo: false, insumos_descontados: true, cupon_contado: true });
  expect(m.preferencia).not.toHaveBeenCalled();
});

it("con Mercado Pago activo, el equipo también paga de verdad", async () => {
  m.persona = { email: "ana@inka.cl" };
  expect((await (await pedir(19970)).json()).pago).toBe("https://mp.test/pagar");
  expect(m.base.tablas.pedidos[0]).not.toHaveProperty("insumos_descontados");
});

it("el despacho sale de la distancia, no de lo que diga el navegador", async () => {
  // El navegador dice que vio el despacho barato, pero el punto queda a 3 km.
  const lejos = { lat: -29.9181, lon: -71.2621 };
  const r = await pedir(19970, { ...lejos, zonaId: "z2", costoDespacho: 0 });
  expect(await r.json()).toMatchObject({ total: 20970 });
  expect((await pedir(20970, { ...lejos, apodo: "El Rey", direccionDetalle: "depto 3" })).status).toBe(200);
  expect(m.base.tablas.pedidos[0]).toMatchObject({ entrega: "delivery", zona_id: "z4", costo_despacho: 2990, apodo: "El Rey", direccion_detalle: "depto 3", direccion_por_revisar: false });
});

it("fuera de la última zona no se puede pedir", async () => {
  const r = await pedir(undefined, { lon: -71.3 });
  expect(r.status).toBe(400);
  expect(await r.json()).toMatchObject({ campo: "direccion", error: expect.stringContaining("no llegamos") });
});

it("sin punto en el mapa o sin número de casa no crea el pedido", async () => {
  expect(await (await pedir(undefined, { lat: undefined })).json()).toMatchObject({ campo: "lat" });
  expect(await (await pedir(undefined, { direccion: "Balmaceda" })).json()).toMatchObject({ campo: "direccion", error: expect.stringContaining("número") });
  expect(m.base.tablas.pedidos).toHaveLength(0);
});

it("si el punto no calza con la calle, el pedido entra marcado para revisar; si no se pudo saber, no", async () => {
  m.calza.mockResolvedValueOnce(false).mockResolvedValueOnce(null);
  await pedir(19970);
  await pedir(19970);
  expect(m.base.tablas.pedidos.map((p) => p.direccion_por_revisar)).toEqual([true, false]);
});

const ajustes = (x: object) => (m.base.tablas.ajustes_local = [{ id: 1, horario: Array(7).fill({ abre: 750, cierra: 1380 }), cierres: [], pausa: null, telefono: "", instagram: "", razon_social: "", rut: "", demora_retiro: "20", demora_delivery: "40 a 55", tope_pedidos: null, demora_extra: null, transferencia: null, ...x }]);
const CUENTA = { activa: true, titular: "Inka", rut: "76.000.000-0", banco: "Estado", tipo: "Vista", numero: "1", correo: "" };

it("los agregados se cobran al precio de la carta y quedan junto a su producto", async () => {
  const con = (cantidad: number) => ({ items: [{ productoId: "criolla", cantidad: 1, agregados: [{ id: "tocino", cantidad, precio: 1 }] }] });
  expect((await pedir(8990 + 2400 + 1990, con(2))).status).toBe(200);
  expect(m.base.tablas.pedido_items).toContainEqual(expect.objectContaining({ tipo: "agregado", nombre: "Tocino extra", precio_unit: 1200, cantidad: 2, para: "Inka Criolla" }));
  expect((await pedir(undefined, con(3))).status).toBe(400);
});

it("la transferencia se ofrece solo si el local la activó, y no pasa por Mercado Pago", async () => {
  m.mp = false;
  ajustes({});
  expect(await (await pedir(19970, { medio: "transferencia" })).json()).toMatchObject({ campo: "medio" });
  ajustes({ transferencia: CUENTA });
  const r = await (await pedir(19970, { medio: "transferencia" })).json();
  expect(r.pago).toBe(r.seguimiento);
  expect(m.base.tablas.pedidos[0]).toMatchObject({ medio_pago: "transferencia", es_demo: false });
  expect(m.base.tablas.pedidos[0]).not.toHaveProperty("mp_preference_id");
  expect(m.preferencia).not.toHaveBeenCalled();
});

it("con la plancha llena el pedido pasa al cuarto de hora siguiente, y a tope no entra", async () => {
  ajustes({ tope_pedidos: 1 });
  const bloques = [];
  for (let i = 0; i < 4; i++) {
    expect((await pedir(19970)).status).toBe(200);
    bloques.push(m.base.tablas.pedidos[i].bloque);
    Object.assign(m.base.tablas.pedidos[i], { es_demo: false, estado: "pagado", creado_en: new Date().toISOString() });
  }
  expect(bloques).toEqual(["23:00", "23:15", "23:30", "23:45"].map((h) => `2026-12-22T${h}:00.000Z`));
  expect(await (await pedir(19970)).json()).toMatchObject({ campo: "fecha", error: expect.stringContaining("a tope") });
  // Uno cancelado deja su lugar.
  m.base.tablas.pedidos[0].estado = "cancelado";
  expect((await pedir(19970)).status).toBe(200);
});

it("un cupón de un uso por persona no sirve dos veces, aunque cambie el formato del teléfono", async () => {
  m.base.tablas.cupones = [{ codigo: "INKA10", tipo: "porcentaje", valor: 10, minimo: 0, desde: null, hasta: null, usos_max: null, usos: 0, activo: true, por_cliente: 1 }];
  const conCupon = (x: object = {}) => pedir(undefined, { cupon: "INKA10", ...x });
  expect((await conCupon()).status).toBe(200);
  m.base.tablas.pedidos[0].estado = "pagado";
  expect(await (await conCupon({ telefono: "911111111" })).json()).toMatchObject({ campo: "cupon", error: expect.stringContaining("uno por persona") });
  expect((await conCupon({ telefono: "+56922222222" })).status).toBe(200);
});

const volvemos = (preventa: boolean) => {
  m.base.tablas.ajustes_local = [{ id: 1, horario: Array(7).fill({ abre: 750, cierra: 1380 }), cierres: [], pausa: null, telefono: "", instagram: "", razon_social: "", rut: "", demora_retiro: "20", demora_delivery: "40", regreso: { activo: true, fecha: "2027-01-20", preventa, porcentaje: 20, obsequio: "Papas de regalo" } }];
};
const ANTICIPADO = { cuando: "agendado", fecha: "2027-01-20", minutos: 1200 };

it("antes de abrir, el público no puede comprar; el equipo sí, para probar", async () => {
  volvemos(false);
  const r = await pedir(19970);
  expect(r.status).toBe(400);
  expect((await r.json()).error).toContain("volvemos el 20 de enero");
  m.persona = { email: "ana@inka.cl" };
  expect((await pedir(19970)).status).toBe(200);
  expect(m.base.tablas.pedidos[0]).not.toHaveProperty("obsequio");
});

it("en preventa cobra 20% menos en toda la comida, no en el despacho, y anota el obsequio", async () => {
  volvemos(true);
  // 2 × 7.192 + tocino 960 + salsa 400 + despacho 1.990
  const r = await pedir(17734, { ...ANTICIPADO, items: [{ productoId: "criolla", cantidad: 2, agregados: [{ id: "tocino", cantidad: 1 }] }], extras: [{ salsaId: "aji", cantidad: 1 }] });
  expect(r.status).toBe(200);
  expect(m.base.tablas.pedidos[0]).toMatchObject({ total: 17734, costo_despacho: 1990, obsequio: "Papas de regalo", agendado_para: "2027-01-20T23:00:00.000Z" });
});

it("en preventa no se pide para ahora, para otro día ni con cupón", async () => {
  volvemos(true);
  expect(await (await pedir()).json()).toMatchObject({ campo: "fecha" });
  expect(await (await pedir(undefined, { ...ANTICIPADO, fecha: "2026-12-24" })).json()).toMatchObject({ campo: "fecha" });
  expect(await (await pedir(undefined, { ...ANTICIPADO, cupon: "INKA10" })).json()).toMatchObject({ campo: "cupon" });
  expect(m.base.tablas.pedidos).toHaveLength(0);
});
