import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";
import { AJUSTES_BASE } from "./local";
import { anotarInteresado, avisarALaLista, modoDelSitio } from "./regreso";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa>, enviarCorreo: vi.fn(), mp: false }));
vi.mock("./supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente }));
vi.mock("./correo", () => ({ enviarCorreo: m.enviarCorreo, sitio: () => "https://inka.test" }));
vi.mock("./errores-servidor", () => ({ anotarError: vi.fn() }));
vi.mock("./mercadopago", () => ({ mercadoPagoConfigurado: () => m.mp }));

const R = { activo: true, fecha: "2027-01-20", preventa: true, porcentaje: 20, obsequio: "Papas" };
const fila = (email: string, x = {}) => ({ email, es_demo: false, creado_en: "2026-12-29T12:00:00Z", aviso_preventa_en: null, aviso_apertura_en: null, ...x });

beforeEach(() => {
  vi.clearAllMocks();
  m.mp = false;
  m.base = baseFalsa({ avisos_apertura: [], bajas_publicidad: [] });
});

it("la preventa solo se abre si hay cómo pagar", () => {
  expect(modoDelSitio(AJUSTES_BASE)).toBe("normal");
  expect(modoDelSitio({ ...AJUSTES_BASE, regreso: R })).toBe("volvemos");
  m.mp = true;
  expect(modoDelSitio({ ...AJUSTES_BASE, regreso: R })).toBe("preventa");
  expect(modoDelSitio({ ...AJUSTES_BASE, regreso: { ...R, preventa: false } })).toBe("volvemos");
  expect(modoDelSitio({ ...AJUSTES_BASE, regreso: { ...R, activo: false } })).toBe("normal");
});

it("avisa una sola vez, sin la demo ni quienes se dieron de baja después de anotarse", async () => {
  m.base.tablas.avisos_apertura = [fila("ana@a.cl"), fila("demo@a.test", { es_demo: true }), fila("baja@a.cl"), fila("volvio@a.cl")];
  m.base.tablas.bajas_publicidad = [
    { email: "baja@a.cl", creado_en: "2026-12-30T12:00:00Z" },
    { email: "volvio@a.cl", creado_en: "2026-11-01T12:00:00Z" },
  ];
  expect((await avisarALaLista("preventa", R)).enviados).toBe(2);
  expect(m.enviarCorreo.mock.calls.map(([c]) => c.para)).toEqual(["ana@a.cl", "volvio@a.cl"]);
  expect(m.enviarCorreo.mock.calls[0][0].baja).toContain("/baja?e=ana%40a.cl");
  expect((await avisarALaLista("preventa", R)).enviados).toBe(0);
  expect((await avisarALaLista("apertura", R)).enviados).toBe(2);
});

it("anotarse dos veces no duplica ni repite avisos", async () => {
  m.base.tablas.avisos_apertura = [fila("ana@a.cl", { aviso_preventa_en: "2026-12-30T12:00:00Z" })];
  await anotarInteresado("ana@a.cl");
  expect(m.base.tablas.avisos_apertura).toHaveLength(1);
  expect((await avisarALaLista("preventa", R)).enviados).toBe(0);
});
