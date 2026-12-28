import { afterEach, expect, it, vi } from "vitest";
import { distanciaAlLocal, tieneNumero, zonaPara } from "./despacho";
import { buscarDireccion, calzaConElPunto, partir } from "./direcciones";
import { NEGOCIO } from "./negocio";
import type { Zona } from "./tipos";

const zona = (id: string, hasta_km: number | null): Zona => ({ id, nombre: id, detalle: "", hasta_km, costo: 0, orden: 0 });
const lugar = (properties: object, coordinates = [-71.25, -29.91]) => ({ geometry: { coordinates }, properties });
const responde = (...veces: object[][]) => {
  const f = vi.fn();
  for (const features of veces) f.mockResolvedValueOnce({ ok: true, json: async () => ({ features }) });
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

it("mide desde el local y elige la zona más chica que alcanza", () => {
  expect(distanciaAlLocal(NEGOCIO.ubicacion)).toBe(0);
  expect(distanciaAlLocal({ lat: NEGOCIO.ubicacion.lat + 0.009, lon: NEGOCIO.ubicacion.lon })).toBeCloseTo(1, 1);
  const zonas = [zona("c", 6), zona("a", 2), zona("sin-km", null), zona("b", 4)];
  expect([0, 2, 2.01, 6, 6.01].map((km) => zonaPara(zonas, km)?.id ?? null)).toEqual(["a", "a", "b", "c", null]);
});

it("separa la calle del número", () => {
  expect(partir("Calle Tiaca 1584, depto 3")).toEqual({ calle: "Tiaca", numero: "1584" });
  expect(partir("18 de Septiembre 40")).toEqual({ calle: "18 de Septiembre", numero: "40" });
  expect(partir("Av. Balmaceda N° 1200")).toEqual({ calle: "Balmaceda", numero: "1200" });
  expect(partir("Pasaje Uno")).toEqual({ calle: "Uno", numero: "" });
  expect([tieneNumero("Tiaca"), tieneNumero("Tiaca s/n"), tieneNumero("Tiaca 5")]).toEqual([false, true, true]);
});

it("junta los tramos de una calle y manda el número exacto; sin él, pide ajustar el punto", async () => {
  responde([lugar({ osm_key: "highway", name: "Balmaceda", city: "La Serena" }), lugar({ street: "Balmaceda", housenumber: "1000", city: "La Serena" }, [-71.3, -29.9]), lugar({ osm_key: "shop", name: "Balmaceda Pizza" })]);
  expect(await buscarDireccion("Balmaceda 1000")).toEqual([{ texto: "Balmaceda 1000", sector: "La Serena", lat: -29.9, lon: -71.3, exacta: true }]);
  const f = responde([], [lugar({ osm_key: "highway", name: "Tiaca", city: "La Serena" })]);
  expect(await buscarDireccion("Calle Tiaca 1584")).toMatchObject([{ texto: "Tiaca 1584", exacta: false }]);
  expect(f).toHaveBeenCalledTimes(2);
});

it("distingue un punto lejos de la calle de un buscador caído", async () => {
  responde([lugar({ osm_key: "highway", name: "Avenida José Manuel Balmaceda" })], []);
  expect(await calzaConElPunto("Balmaceda 1000", NEGOCIO.centroMapa)).toBe(true);
  expect(await calzaConElPunto("Balmaceda 1000", NEGOCIO.centroMapa)).toBe(false);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("caído")));
  expect(await calzaConElPunto("Balmaceda 1000", NEGOCIO.centroMapa)).toBe(null);
});
