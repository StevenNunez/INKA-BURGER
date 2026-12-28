import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa>, preferencia: vi.fn(), carta: vi.fn(), revalidar: vi.fn(), mp: true, persona: null as null | { email: string } }));
vi.mock("next/cache", () => ({ revalidateTag: m.revalidar }));
vi.mock("@/lib/carta", () => ({ leerCarta: m.carta }));
vi.mock("@/lib/correo", () => ({ correoConfigurado: () => false, enviarCorreo: vi.fn(), sitio: () => "https://inka.test" }));
vi.mock("@/lib/errores-servidor", () => ({ anotarError: vi.fn() }));
vi.mock("@/lib/mercadopago", () => ({ mercadoPagoConfigurado: () => m.mp, crearPreferencia: m.preferencia, pagosDelPedido: vi.fn() }));
vi.mock("@/lib/cuenta", () => ({ clienteActual: async () => null }));
vi.mock("@/lib/supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente, personalActual: async () => m.persona }));

import { hashDe } from "@/lib/pedidos";
import { POST } from "./route";

let ip = 0;
const pedir = (totalEsperado?: number) =>
  POST(
    new Request("https://inka.test/api/pedidos", {
      method: "POST",
      headers: { "x-forwarded-for": `10.0.0.${++ip}` },
      body: JSON.stringify({ nombre: "Ana", telefono: "+56 9 1111 1111", entrega: "retiro", cuando: "ahora", salsaIncluida: "aji", items: [{ productoId: "criolla", cantidad: 2 }], totalEsperado }),
    }),
  );

beforeEach(() => {
  m.mp = true;
  m.persona = null;
  vi.useFakeTimers({ now: new Date("2026-12-22T23:01:00Z"), toFake: ["Date"] }); // 20:01 en Chile
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "clave-de-prueba");
  m.base = baseFalsa({ pedidos: [], pedido_items: [], recetas: [], insumos: [], combo_componentes: [] });
  m.preferencia.mockReset().mockResolvedValue({ id: "pref-1", init_point: "https://mp.test/pagar" });
  m.carta.mockResolvedValue({
    productos: [{ id: "criolla", nombre: "Inka Criolla", precio: 8990, agotado: false }],
    salsas: [{ id: "aji", nombre: "Ají", precio_extra: 500, agotado: false }],
    zonas: [],
    // Un 2x1 flash que terminó hace un minuto.
    ofertas: [{ id: "f", nombre: "Flash", tipo: "2x1", producto_id: "criolla", desde: null, hasta: null, dias: null, hora_desde: null, hora_hasta: null, inicio: null, fin: "2026-12-22T23:00:00Z" }],
  });
});

it("si la promo venció con la página abierta, no cobra: devuelve el total nuevo", async () => {
  const r = await pedir(8990);
  expect(r.status).toBe(409);
  expect(await r.json()).toMatchObject({ total: 17980 });
  expect(m.base.tablas.pedidos).toHaveLength(0);
  expect(m.preferencia).not.toHaveBeenCalled();
  expect(m.revalidar).toHaveBeenCalled();
});

it("con el total aceptado crea el pago, que vence en 30 minutos, y el enlace de seguimiento abre", async () => {
  const r = await pedir(17980);
  expect(r.status).toBe(200);
  const [fila] = m.base.tablas.pedidos;
  const { seguimiento } = await r.json();
  expect(hashDe(new URL(seguimiento).searchParams.get("t")!)).toBe(fila.token_hash);
  expect(m.preferencia.mock.calls[0][0].venceEn.toISOString()).toBe("2026-12-22T23:31:00.000Z");
});

it("con el local en pausa no crea el pedido", async () => {
  const horario = Array(7).fill({ abre: 750, cierra: 1380 });
  m.base.tablas.ajustes_local = [{ id: 1, horario, cierres: [], pausa: { hasta: "2026-12-23T00:00:00Z" }, telefono: "", instagram: "", razon_social: "", rut: "", demora_retiro: "20", demora_delivery: "40" }];
  const r = await pedir(17980);
  expect(r.status).toBe(400);
  expect(await r.json()).toMatchObject({ campo: "fecha", error: expect.stringContaining("En pausa") });
  expect(m.base.tablas.pedidos).toHaveLength(0);
  expect(m.preferencia).not.toHaveBeenCalled();
});

it("sin Mercado Pago, un visitante no puede comprar", async () => {
  m.mp = false;
  expect((await pedir(17980)).status).toBe(503);
  expect(m.base.tablas.pedidos).toHaveLength(0);
});

it("sin Mercado Pago, el equipo hace una compra de prueba que no toca bodega ni cupones", async () => {
  m.mp = false;
  m.persona = { email: "ana@inka.cl" };
  const r = await pedir(17980);
  const [fila] = m.base.tablas.pedidos;
  expect((await r.json()).pago).toMatch(new RegExp(`^/pago-de-prueba/${fila.id}\\?t=`));
  expect(fila).toMatchObject({ mp_preference_id: "simulado", es_demo: false, insumos_descontados: true, cupon_contado: true });
  expect(m.preferencia).not.toHaveBeenCalled();
});

it("con Mercado Pago activo, el equipo también paga de verdad", async () => {
  m.persona = { email: "ana@inka.cl" };
  expect((await (await pedir(17980)).json()).pago).toBe("https://mp.test/pagar");
  expect(m.base.tablas.pedidos[0]).not.toHaveProperty("insumos_descontados");
});
