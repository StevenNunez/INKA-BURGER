import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa> }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/errores-servidor", () => ({ anotarError: vi.fn() }));
vi.mock("@/lib/correo", () => ({ correoConfigurado: () => false, enviarCorreo: vi.fn(), sitio: () => "" }));
vi.mock("@/lib/supabase/servidor", () => ({
  personalActual: async () => ({ user_id: "duena", email: "duena@local.test", nombre: "Dueña", rol: "admin" }),
  supabaseDeServicioObligatorio: () => ({ ...m.base.cliente, auth: { admin: { createUser: async () => ({ data: { user: { id: "nuevo" } }, error: null }) } } }),
}));

import { agregarPersona, cambiarRol, quitarPersona } from "./acciones";

const quien = (id: string) => m.base.tablas.personal.find((p) => p.user_id === id);

beforeEach(() => {
  vi.stubEnv("SOPORTE_EMAIL", "Soporte@taller.test");
  m.base = baseFalsa({
    personal: [
      { user_id: "duena", email: "duena@local.test", rol: "admin" },
      { user_id: "soporte", email: "soporte@taller.test", rol: "admin" },
      { user_id: "turno", email: "turno@local.test", rol: "cocina" },
    ],
  });
});

it("otro administrador no puede quitar ni bajar a soporte", async () => {
  expect((await quitarPersona("soporte")).error).toMatch(/soporte/);
  expect((await cambiarRol("soporte", "cocina")).error).toMatch(/soporte/);
  expect(quien("soporte")).toMatchObject({ rol: "admin" });
});

it("al resto del equipo sí lo puede cambiar y quitar", async () => {
  expect(await cambiarRol("turno", "admin")).toEqual({});
  expect(quien("turno")).toMatchObject({ rol: "admin" });
  expect(await quitarPersona("turno")).toEqual({});
  expect(quien("turno")).toBeUndefined();
});

it("soporte entra siempre como administrador, aunque se elija otro acceso", async () => {
  m.base.tablas.personal = [];
  await agregarPersona({ nombre: "Soporte", email: "soporte@taller.test", rol: "cocina" });
  expect(quien("nuevo")).toMatchObject({ rol: "admin" });
});
