import { expect, it } from "vitest";
import { todas } from "./todas";

const base = (n: number) => async (desde: number, hasta: number) => ({ data: Array.from({ length: n }, (_, i) => i).slice(desde, hasta + 1), error: null });

it("junta todas las filas, sin perder ni repetir en los bordes", async () => {
  for (const n of [0, 1, 999, 1000, 1001, 2000, 2500]) {
    const { data } = await todas(base(n));
    expect(data).toEqual(Array.from({ length: n }, (_, i) => i));
  }
});

it("un error corta y se informa", async () => {
  expect((await todas(async () => ({ data: null, error: "falló" }))).error).toBe("falló");
});
