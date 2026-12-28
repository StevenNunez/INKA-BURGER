import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";
import type { PagoMP } from "./mercadopago";

const m = vi.hoisted(() => ({
  base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa>,
  correo: vi.fn(),
  pagos: vi.fn(),
  vencer: vi.fn(),
  error: vi.fn(),
  aviso: vi.fn(), equipo: vi.fn(), devolver: vi.fn(),
  admin: vi.fn(),
  demo: false,
}));
vi.mock("next/server", () => ({ after: (f: () => unknown) => f() }));
vi.mock("./avisos", () => ({ avisarCambio: m.aviso, avisarEquipo: m.equipo }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("./carta", () => ({ leerCarta: vi.fn() }));
vi.mock("./correo", () => ({ correoConfigurado: () => true, enviarCorreo: m.correo, sitio: () => "https://inka.test" }));
vi.mock("./errores-servidor", () => ({ anotarError: m.error }));
vi.mock("./mercadopago", () => ({ mercadoPagoConfigurado: () => true, pagosDelPedido: m.pagos, vencerPreferencia: m.vencer, devolverPago: m.devolver }));
vi.mock("./panel", () => ({ adminOError: m.admin, veDemo: () => m.demo }));
vi.mock("./supabase/servidor", () => ({
  supabaseDeServicioObligatorio: () => m.base.cliente,
  personalActual: async () => ({ user_id: "u1", rol: "admin" }),
  supabaseDeSesion: vi.fn(),
}));

import { asignarRepartidor, borrarPruebas, cambiarEstado, confirmarLlegada, tomarImpresion } from "@/app/panel/acciones";
import { confirmarPago, entregaValida, hashDe, limpiarSinPagar, reintentarAvisos, tokenDeEntrega, tokenDePedido, tokenValido } from "./pedidos";

const ID = "11111111-1111-4111-8111-111111111111";
const pago = (x: Partial<PagoMP> = {}): PagoMP => ({ id: 1, status: "approved", status_detail: "", external_reference: ID, transaction_amount: 8990, currency_id: "CLP", date_approved: null, ...x });
const pedido = () => m.base.tablas.pedidos[0];
const porRevisar = () => (m.base.tablas.pagos_por_revisar ?? []).map((x) => x.motivo);
const asuntos = () => m.correo.mock.calls.map(([c]) => c.asunto as string);

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "clave-de-prueba");
  for (const f of [m.correo, m.pagos, m.vencer, m.error, m.aviso, m.equipo, m.devolver]) f.mockReset().mockResolvedValue(undefined);
  m.pagos.mockResolvedValue([]);
  m.base = baseFalsa(
    {
      pedidos: [{ id: ID, numero: 1001, nombre: "Ana Pérez", telefono: "+56911111111", email: "ana@ejemplo.cl", entrega: "retiro", cuando: "ahora", salsa_incluida: "aji", total: 8990, subtotal: 8990, descuento: 0,
        costo_despacho: 0, estado: "pendiente_pago", token_hash: hashDe(tokenDePedido(ID)), mp_payment_id: null, mp_preference_id: "pref-1", avisado: false, es_demo: false, actualizado: "2026-01-01T00:00:00Z" }],
      pedido_items: [], salsas: [{ id: "aji", nombre: "Ají" }], pagos_por_revisar: [],
    },
    { pagos_por_revisar: "clave" },
    { pagos_por_revisar: { resuelto: false } },
  );
});

it("un pago correcto marca el pedido, baja el stock y avisa una sola vez", async () => {
  expect(await confirmarPago(ID, pago())).toBe("pagado");
  expect(await confirmarPago(ID, pago())).toBe("pagado");
  expect(m.base.rpcs.filter((x) => x === "descontar_insumos")).toHaveLength(1);
  expect(m.correo).toHaveBeenCalledTimes(2); // local y cliente
  expect(porRevisar()).toEqual([]);
});

it("el correo al cliente lleva un enlace de seguimiento que abre", async () => {
  await confirmarPago(ID, pago());
  const url = new URL(m.correo.mock.calls[1][0].boton.url);
  expect(url.pathname).toBe(`/pedido/${ID}`);
  expect(tokenValido(url.searchParams.get("t")!, pedido().token_hash as string)).toBe(true);
  expect(tokenValido("otra", pedido().token_hash as string)).toBe(false);
});

it("pagar un pedido cancelado queda por revisar y se avisa una sola vez", async () => {
  pedido().estado = "cancelado";
  await confirmarPago(ID, pago());
  await confirmarPago(ID, pago());
  expect(pedido().estado).toBe("cancelado");
  expect(porRevisar()).toEqual(["cancelado"]);
  expect(asuntos()).toHaveLength(1);
});

it("un segundo pago queda como duplicado, y se resuelve solo al devolverlo", async () => {
  await confirmarPago(ID, pago());
  await confirmarPago(ID, pago({ id: 2 }));
  expect(porRevisar()).toEqual(["duplicado"]);
  await confirmarPago(ID, pago({ id: 2, status: "refunded" }));
  expect(m.base.tablas.pagos_por_revisar[0].resuelto).toBe(true);
});

it("un pago por otro monto no marca el pedido, pero no se pierde", async () => {
  expect(await confirmarPago(ID, pago({ transaction_amount: 100 }))).toBe("pendiente_pago");
  expect(porRevisar()).toEqual(["monto"]);
});

it("avisa al cliente al pagarse y en cada cambio, pero no si se cancela uno sin pagar", async () => {
  await cambiarEstado(ID, "cancelado");
  expect(m.aviso).not.toHaveBeenCalled();
  pedido().estado = "pendiente_pago";
  await confirmarPago(ID, pago());
  await cambiarEstado(ID, "en_preparacion");
  expect(m.aviso.mock.calls).toEqual([[ID, "pagado"], [ID, "en_preparacion"]]);
});

it("ignora un pago de otro pedido", async () => {
  expect(await confirmarPago(ID, pago({ external_reference: "otro" }))).toBe("pendiente_pago");
  expect(porRevisar()).toEqual([]);
});

it("un reclamo sobre un pedido pagado se avisa; si ya estaba cancelado, es lo esperado", async () => {
  await confirmarPago(ID, pago());
  await confirmarPago(ID, pago({ status: "charged_back" }));
  expect(porRevisar()).toEqual(["devuelto"]);
  m.base.tablas.pagos_por_revisar = [];
  pedido().estado = "cancelado";
  await confirmarPago(ID, pago({ status: "refunded" }));
  expect(porRevisar()).toEqual([]);
});

it("si el local cancela mientras entra el pago, el pago no se pierde", async () => {
  m.base.ganchos.antesDeActualizar = (t) => t === "pedidos" && (pedido().estado = "cancelado");
  expect(await confirmarPago(ID, pago())).toBe("cancelado");
  expect(m.base.rpcs).toEqual([]);
  expect(porRevisar()).toEqual(["cancelado"]);
});

it("si falla el correo al local, se reintenta después y el cliente recibe uno solo", async () => {
  m.correo.mockRejectedValueOnce(new Error("SMTP caído"));
  await confirmarPago(ID, pago());
  expect(pedido().avisado).toBe(false);
  expect(m.correo).toHaveBeenCalledTimes(1);
  await reintentarAvisos(); // recién falló: espera 2 minutos
  expect(m.correo).toHaveBeenCalledTimes(1);
  pedido().actualizado = "2026-01-01T00:00:00Z";
  await reintentarAvisos();
  await reintentarAvisos();
  expect(pedido().avisado).toBe(true);
  expect(m.correo).toHaveBeenCalledTimes(3);
});

it("la limpieza borra solo pedidos viejos sin pagar, de clientes y sin pagos por revisar", async () => {
  const base = { ...pedido(), estado: "pendiente_pago", creado_en: "2026-01-01T00:00:00Z", pagos_por_revisar: [] };
  m.base.tablas.pedidos = [
    { ...base, id: "viejo" },
    { ...base, id: "reciente", creado_en: new Date().toISOString() },
    { ...base, id: "pagado", estado: "pagado" },
    { ...base, id: "demo", es_demo: true },
    { ...base, id: "con-pago", pagos_por_revisar: [{ clave: "1:monto" }] },
    { ...base, id: "transfirio", transferencia_avisada_en: "2026-01-01T00:10:00Z" },
  ];
  await limpiarSinPagar();
  expect(m.base.tablas.pedidos.map((p) => p.id)).toEqual(["reciente", "pagado", "demo", "con-pago", "transfirio"]);
});

it("cancelar un pedido sin pagar cierra su enlace de pago", async () => {
  expect(await cambiarEstado(ID, "cancelado")).toEqual({});
  expect(pedido().estado).toBe("cancelado");
  expect(m.vencer).toHaveBeenCalledWith("pref-1");
});

it("la cuenta demo no puede tocar un pedido real", async () => {
  m.demo = true;
  const r = await cambiarEstado(ID, "cancelado");
  m.demo = false;
  expect(r.error).toBeTruthy();
  expect(pedido().estado).toBe("pendiente_pago");
});

it("no cancela un pedido que se acaba de pagar", async () => {
  m.pagos.mockResolvedValue([pago()]);
  expect((await cambiarEstado(ID, "cancelado")).error).toContain("se acaba de pagar");
  expect(pedido().estado).toBe("pagado");
});

it("si el pago entra justo al cancelar, no devuelve el stock", async () => {
  m.base.ganchos.antesDeActualizar = (t) => t === "pedidos" && (pedido().estado = "pagado");
  expect((await cambiarEstado(ID, "cancelado")).error).toContain("cambió recién");
  expect(pedido().estado).toBe("pagado");
  expect(m.base.rpcs).not.toContain("devolver_insumos");
  expect(m.vencer).not.toHaveBeenCalled();
});

it("una compra de prueba avisa al local que no se prepara, y cancelarla no llama a Mercado Pago", async () => {
  pedido().mp_preference_id = "simulado";
  expect(await confirmarPago(ID, pago({ id: `simulado-${ID}` }))).toBe("pagado");
  expect(asuntos()[0]).toMatch(/^\[PRUEBA\] /);
  pedido().estado = "pendiente_pago";
  expect(await cambiarEstado(ID, "cancelado")).toEqual({});
  expect(m.vencer).not.toHaveBeenCalled();
});

it("borrar las pruebas deja los pedidos de verdad", async () => {
  m.admin.mockResolvedValue({ user_id: "u1", rol: "admin", email: "ana@inka.cl" });
  m.base.tablas.pedidos.push({ ...pedido(), id: "prueba", mp_preference_id: "simulado" });
  expect(await borrarPruebas()).toEqual({});
  expect(m.base.tablas.pedidos.map((p) => p.id)).toEqual([ID]);
});

it("al cancelar un pedido pagado, la plata se devuelve sola", async () => {
  await confirmarPago(ID, pago());
  expect((await cambiarEstado(ID, "cancelado")).aviso).toContain("ya está devolviendo");
  expect(m.devolver).toHaveBeenCalledWith("1");
  expect(pedido().reembolsado_en).toBeTruthy();
  expect(porRevisar()).toEqual([]);
});

it("si la devolución no sale, queda por hacer a mano y se resuelve al devolverla", async () => {
  await confirmarPago(ID, pago());
  m.devolver.mockRejectedValue(new Error("Mercado Pago caído"));
  expect((await cambiarEstado(ID, "cancelado")).aviso).toContain("a mano");
  expect(pedido().reembolsado_en).toBeUndefined();
  expect(porRevisar()).toEqual(["devolver"]);
  await confirmarPago(ID, pago({ status: "refunded" }));
  expect(m.base.tablas.pagos_por_revisar[0].resuelto).toBe(true);
});

it("una transferencia entra a la plancha solo cuando el local la confirma, y una sola vez", async () => {
  Object.assign(pedido(), { medio_pago: "transferencia", mp_preference_id: null });
  expect(await confirmarLlegada(ID)).toEqual({});
  expect(pedido()).toMatchObject({ estado: "pagado", mp_payment_id: `transferencia-${ID}` });
  expect(m.correo.mock.calls[1][0].mensaje).toContain("no es una boleta tributaria");
  expect((await confirmarLlegada(ID)).error).toBeTruthy();
  expect(m.base.rpcs.filter((x) => x === "descontar_insumos")).toHaveLength(1);
});

it("una transferencia cancelada no se intenta devolver por Mercado Pago", async () => {
  Object.assign(pedido(), { medio_pago: "transferencia", mp_preference_id: null });
  await confirmarLlegada(ID);
  await cambiarEstado(ID, "cancelado");
  expect(m.devolver).not.toHaveBeenCalled();
  expect(porRevisar()).toEqual(["devolver"]);
});

it("no se puede confirmar como transferencia un pedido con tarjeta", async () => {
  expect((await confirmarLlegada(ID)).error).toBeTruthy();
  expect(pedido().estado).toBe("pendiente_pago");
});

it("dos computadores no imprimen el mismo pedido; si la hoja falla, se suelta", async () => {
  expect(await tomarImpresion(ID)).toEqual({ mio: true });
  expect(await tomarImpresion(ID)).toEqual({ mio: false });
  await tomarImpresion(ID, true);
  expect(await tomarImpresion(ID)).toEqual({ mio: true });
});

it("lo que gana el repartidor queda fijo al asignarlo, y no se cambia uno ya pagado", async () => {
  m.base.tablas.repartidores = [{ id: "r1", activo: true, es_demo: false }, { id: "r2", activo: false, es_demo: false }];
  pedido().zonas_despacho = { pago_repartidor: 4000 };
  expect(await asignarRepartidor(ID, "r1")).toEqual({});
  expect(pedido()).toMatchObject({ repartidor_id: "r1", pago_repartidor: 4000 });
  expect((await asignarRepartidor(ID, "r2")).error).toContain("activo");
  pedido().repartidor_pagado_en = "2026-12-22T00:00:00Z";
  expect((await asignarRepartidor(ID, null)).error).toContain("ya se le pagó");
});

it("el código de la bolsa no sirve para otro pedido ni para el seguimiento", () => {
  expect(entregaValida(ID, tokenDeEntrega(ID))).toBe(true);
  expect(entregaValida("22222222-2222-4222-8222-222222222222", tokenDeEntrega(ID))).toBe(false);
  expect(entregaValida(ID, undefined)).toBe(false);
  expect(tokenValido(tokenDeEntrega(ID), pedido().token_hash as string)).toBe(false);
});
