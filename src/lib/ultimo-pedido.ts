/**
 * El enlace de seguimiento del último pedido hecho en este teléfono, para volver a él
 * desde el menú sin buscar el correo. Vive solo en el navegador y se olvida cuando el
 * pedido se entrega o se cancela.
 */

const CLAVE = "inka:ultimo-pedido";
/** Se agenda hasta 7 días adelante; pasado eso, ya no es un pedido en curso. */
const VIGENCIA_MS = 8 * 24 * 3600_000;

const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

/** Acepta el enlace completo o la ruta; guarda solo la ruta, y solo si es de un pedido. */
export function guardarUltimoPedido(enlace: string) {
  try {
    const { pathname, search } = new URL(enlace, location.origin);
    if (!pathname.startsWith("/pedido/")) return;
    localStorage.setItem(CLAVE, JSON.stringify({ ruta: pathname + search, en: Date.now() }));
    avisar();
  } catch {
    // Sin localStorage (modo privado estricto): queda el enlace del correo.
  }
}

/** Solo si el guardado es ese pedido: abrir uno viejo no borra el que está en curso. */
export function olvidarPedido(ruta: string) {
  try {
    if (leerUltimoPedido() !== ruta) return;
    localStorage.removeItem(CLAVE);
    avisar();
  } catch {
    // Sin localStorage no hay nada que olvidar.
  }
}

export function leerUltimoPedido(): string | null {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { ruta?: unknown; en?: unknown } | null;
    if (typeof x?.ruta !== "string" || typeof x.en !== "number") return null;
    return x.ruta.startsWith("/pedido/") && Date.now() - x.en < VIGENCIA_MS ? x.ruta : null;
  } catch {
    return null;
  }
}

export function suscribirUltimoPedido(o: () => void) {
  oyentes.add(o);
  window.addEventListener("storage", o);
  return () => {
    oyentes.delete(o);
    window.removeEventListener("storage", o);
  };
}
