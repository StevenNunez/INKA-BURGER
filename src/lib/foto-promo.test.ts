import { expect, it } from "vitest";
import { fotoDePromo, rutaImagenPromo } from "./foto-promo";
import type { Oferta } from "./tipos";

const productos = [
  { id: "sin-foto", nombre: "Mechada", precio: 1, foto: null },
  { id: "clasica", nombre: "Clásica", precio: 7990, foto: "/clasica.png" },
  { id: "xxl", nombre: "XXL", precio: 12990, foto: "/xxl.png", destacado: true },
];
const oferta = (x: Partial<Oferta>) => ({ nombre: "Promo", tipo: "2x1", producto_id: "clasica", slug: "promo", ...x }) as Oferta;

it("toda promo tiene foto: la suya, la del producto o la destacada", () => {
  expect(fotoDePromo(oferta({ foto: "/propia.jpg" }), productos)).toBe("/propia.jpg");
  expect(fotoDePromo(oferta({}), productos)).toBe("/clasica.png");
  expect(fotoDePromo(oferta({ producto_id: null }), productos)).toBe("/xxl.png");
  expect(fotoDePromo(oferta({ producto_id: "sin-foto" }), productos)).toBe("/xxl.png");
});

it("la dirección de la imagen cambia si cambia la foto o el precio, y si no, se mantiene", () => {
  const v = rutaImagenPromo(oferta({}), productos);
  expect(rutaImagenPromo(oferta({}), productos)).toBe(v);
  expect(rutaImagenPromo(oferta({ foto: "/propia.jpg" }), productos)).not.toBe(v);
  expect(rutaImagenPromo(oferta({ precio_oferta: 5000 }), productos)).not.toBe(v);
});
