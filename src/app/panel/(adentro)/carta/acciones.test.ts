import { beforeEach, expect, it, vi } from "vitest";
import { baseFalsa } from "@/pruebas/base-falsa";

const m = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import("@/pruebas/base-falsa").baseFalsa> }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/errores-servidor", () => ({ anotarError: vi.fn() }));
vi.mock("@/lib/panel", () => ({ adminOError: async () => ({ user_id: "u1", rol: "admin" }), slug: (x: string) => x }));
vi.mock("@/lib/supabase/servidor", () => ({ supabaseDeServicioObligatorio: () => m.base.cliente }));

import { guardarProducto } from "./acciones";

const PAN = "11111111-1111-4111-8111-111111111111";
const QUESO = "22222222-2222-4222-8222-222222222222";
const PALTA = "33333333-3333-4333-8333-333333333333";
const linea = (item_id: string, insumo_id: string, cantidad: number) => ({ item_tipo: "producto", item_id, insumo_id, cantidad });
const datos = { id: "combo", nombre: "Combo", categoria: "combo" as const, descripcion: "", precio: 9990, etiqueta: null, destacado: false, orden: 1 };

beforeEach(() => {
  m.base = baseFalsa({
    productos: [{ id: "combo" }],
    recetas: [linea("combo", PAN, 1), linea("combo", QUESO, 2), linea("otro", QUESO, 5)],
    combo_componentes: [{ combo_id: "combo", producto_id: "a", cantidad: 1 }, { combo_id: "combo", producto_id: "b", cantidad: 1 }],
  });
});

it("al guardar cambia, agrega y quita líneas, sin tocar las de otros productos", async () => {
  const r = await guardarProducto({ ...datos, receta: [{ insumoId: PAN, cantidad: 3 }, { insumoId: PALTA, cantidad: 1 }], componentes: [{ productoId: "b", cantidad: 2 }] });
  expect(r).toEqual({ id: "combo" });
  expect(m.base.tablas.recetas).toEqual([linea("combo", PAN, 3), linea("otro", QUESO, 5), linea("combo", PALTA, 1)]);
  expect(m.base.tablas.combo_componentes).toEqual([{ combo_id: "combo", producto_id: "b", cantidad: 2 }]);
});

it("dejar la receta vacía la borra solo para ese producto", async () => {
  await guardarProducto({ ...datos, receta: [], componentes: [{ productoId: "a", cantidad: 1 }] });
  expect(m.base.tablas.recetas).toEqual([linea("otro", QUESO, 5)]);
});
