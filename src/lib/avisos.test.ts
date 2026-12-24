import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa>, push: vi.fn(), correo: vi.fn(), error: vi.fn() }));
vi.mock("web-push", () => ({ sendNotification: m.push }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("./carta", () => ({ leerCarta: vi.fn() }));
vi.mock("./correo", () => ({ correoConfigurado: () => true, enviarCorreo: m.correo, sitio: () => "https://inka.test" }));
vi.mock("./errores-servidor", () => ({ anotarError: m.error }));
vi.mock("./supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente, supabaseDeSesion: vi.fn() }));

import { avisarCambio, direccionDeAvisos } from "./avisos";
import { esSuyo, guardarEnCuenta } from "./cuenta";
import { hashDe, tokenDePedido } from "./pedidos";

const ID = "11111111-1111-4111-8111-111111111111";
const pedido = () => m.base.tablas.pedidos[0];
const telefono = (id: string, user_id: string | null = null) => ({ id, endpoint: `https://fcm.googleapis.com/${id}`, p256dh: "p", auth: "a", user_id });
const avisados = () => m.push.mock.calls.map(([d]) => d.endpoint.split("/").pop()).sort();

beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "clave-de-prueba");
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "publica");
  vi.stubEnv("VAPID_PRIVATE_KEY", "privada");
  for (const f of [m.push, m.correo, m.error]) f.mockReset().mockResolvedValue(undefined);
  m.base = baseFalsa({
    pedidos: [{ id: ID, numero: 1001, nombre: "Ana Pérez", email: "ana@ejemplo.cl", entrega: "retiro", cuando: "ahora", agendado_para: null, token_hash: hashDe(tokenDePedido(ID)), cliente_id: null, es_demo: false }],
    cuentas_clientes: [{ user_id: "ana", email: "ana@ejemplo.cl" }],
    avisos_dispositivos: [telefono("invitado"), telefono("ajeno"), telefono("de-ana", "ana"), telefono("de-luis", "luis")],
    avisos_pedidos: [{ dispositivo_id: "invitado", pedido_id: ID }, { dispositivo_id: "de-ana", pedido_id: ID }],
  });
});

it("avisa una vez a cada teléfono que sigue el pedido y a los de la cuenta con ese correo, a nadie más", async () => {
  await avisarCambio(ID, "listo");
  expect(avisados()).toEqual(["de-ana", "invitado"]);
  const { url } = JSON.parse(m.push.mock.calls[0][1]);
  expect(url).toBe(`/pedido/${ID}?t=${tokenDePedido(ID)}`);
  expect(m.correo.mock.calls[0][0]).toMatchObject({ para: "ana@ejemplo.cl", boton: { url: `https://inka.test${url}` } });
});

it("si el pedido es de una cuenta, manda esa y no la del correo escrito", async () => {
  pedido().cliente_id = "luis";
  m.base.tablas.avisos_pedidos = [];
  await avisarCambio(ID, "en_camino");
  expect(avisados()).toEqual(["de-luis"]);
});

it("la plancha avisa solo al teléfono; un delivery listo y una entrega no avisan", async () => {
  await avisarCambio(ID, "en_preparacion");
  expect(m.push).toHaveBeenCalledTimes(2);
  pedido().entrega = "delivery";
  await avisarCambio(ID, "listo");
  await avisarCambio(ID, "entregado");
  expect(m.push).toHaveBeenCalledTimes(2);
  expect(m.correo).not.toHaveBeenCalled();
});

it("los pedidos demo no mandan correos", async () => {
  pedido().es_demo = true;
  await avisarCambio(ID, "listo");
  expect(m.push).toHaveBeenCalled();
  expect(m.correo).not.toHaveBeenCalled();
});

it("borra el teléfono que ya no existe, y una falla no corta los demás avisos", async () => {
  m.push.mockImplementation(async (d) => {
    throw Object.assign(new Error("no"), { statusCode: d.endpoint.endsWith("invitado") ? 410 : 500 });
  });
  await avisarCambio(ID, "listo");
  expect(m.base.tablas.avisos_dispositivos.map((d) => d.id)).toEqual(["ajeno", "de-ana", "de-luis"]);
  expect(m.correo).toHaveBeenCalledTimes(1);
  expect(m.error).toHaveBeenCalledTimes(1);
});

it("solo acepta direcciones de los servicios de avisos conocidos", () => {
  for (const u of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) expect(direccionDeAvisos(u)).toBe(true);
  for (const u of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://googleapis.com.malo.cl/x", "https://malo.cl/fcm.googleapis.com", "https://fcm.googleapis.com:8443/x", "nada"]) expect(direccionDeAvisos(u)).toBe(false);
});

it("un pedido se guarda en una cuenta solo con su enlace, y no se le quita a otra", async () => {
  const luis = { id: "luis", email: "luis@ejemplo.cl" };
  expect(esSuyo(pedido() as never, luis)).toBe(false);
  expect(await guardarEnCuenta(luis, ID, "otra-llave")).toBe(false);
  expect(pedido().cliente_id).toBeNull();
  expect(await guardarEnCuenta(luis, ID, tokenDePedido(ID))).toBe(true);
  expect(await guardarEnCuenta({ id: "eva", email: "eva@ejemplo.cl" }, ID, tokenDePedido(ID))).toBe(false);
  expect(pedido().cliente_id).toBe("luis");
});
