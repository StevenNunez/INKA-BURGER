import type { ModoSitio } from "./regreso";

type Enlace = [href: string, texto: string, direccion: "nav-back" | "nav-forward"];

/** El menú del sitio según lo que ve el público: antes de abrir no se ofrecen promos ni secciones que no están. */
export function enlacesDe(modo: ModoSitio): Enlace[] {
  if (modo === "volvemos")
    return [
      ["/#adelanto", "Lo que viene", "nav-back"],
      ["/#nosotros", "Quiénes somos", "nav-back"],
      ["/mi-cuenta", "Mis pedidos", "nav-forward"],
    ];
  return [
    ["/#burgers", "Burgers", "nav-back"],
    ["/#sandwiches", "Sándwiches", "nav-back"],
    ["/#salsas", "Salsas", "nav-back"],
    ...(modo === "normal" ? ([["/promos", "Promos", "nav-forward"]] as Enlace[]) : []),
    ["/#como-pedir", "Cómo pedir", "nav-back"],
    ["/mi-cuenta", "Mis pedidos", "nav-forward"],
  ];
}
