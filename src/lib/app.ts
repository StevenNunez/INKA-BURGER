"use client";

/** Instalar la app y activar los avisos, del lado del teléfono. El que recibe el aviso es public/sw.js. */

type EventoInstalar = Event & { prompt: () => Promise<unknown> };
export type PedidoSeguido = { id: string; t?: string };

const LLAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/* ---- instalar: el navegador lo ofrece una sola vez, apenas carga la página, así que se guarda ---- */
let oferta: EventoInstalar | null = null;
const oyentes = new Set<() => void>();
const cambiarOferta = (e: EventoInstalar | null) => {
  oferta = e;
  oyentes.forEach((o) => o());
};
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    cambiarOferta(e as EventoInstalar);
  });
  window.addEventListener("appinstalled", () => cambiarOferta(null));
}
export const suscribirInstalar = (o: () => void) => {
  oyentes.add(o);
  return () => void oyentes.delete(o);
};
export const sePuedeInstalar = () => oferta !== null;
export async function instalar() {
  const e = oferta;
  cambiarOferta(null);
  await e?.prompt();
}

/* ---- en qué está este teléfono ---- */
export const esIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const appInstalada = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
/** El navegador que traen Instagram y Facebook por dentro: ahí no se instala nada ni llegan avisos. */
const dentroDeRedes = () => /instagram|fban|fbav|fb_iab/i.test(navigator.userAgent);
const soporta = () => LLAVE !== "" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/**
 * "otro-navegador": abrió desde Instagram · "instalar-ios": iPhone sin la app puesta ·
 * "no": este navegador no puede · "bloqueado": dijo que no antes · "apagado" / "activo".
 */
export type EstadoAvisos = "otro-navegador" | "instalar-ios" | "no" | "bloqueado" | "apagado" | "activo";

async function suscripcion() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (dentroDeRedes()) return "otro-navegador";
  if (esIos() && !appInstalada()) return "instalar-ios";
  if (!soporta()) return "no";
  if (Notification.permission === "denied") return "bloqueado";
  return Notification.permission === "granted" && (await suscripcion()) ? "activo" : "apagado";
}

async function anotar(s: PushSubscription, pedido?: PedidoSeguido, equipo?: boolean) {
  const { endpoint, keys } = s.toJSON();
  const r = await fetch("/api/avisos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint, keys, pedido, equipo }) });
  if (!r.ok) throw new Error("No pudimos activar los avisos. Prueba de nuevo en un momento.");
}

/** Con los avisos ya activos: suma este pedido, y deja el teléfono a nombre de quien tiene la sesión. */
export async function ponerAlDia(pedido?: PedidoSeguido) {
  const s = await suscripcion();
  if (s) await anotar(s, pedido);
}

const aBytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Hay que llamarla desde un toque: los navegadores no dejan pedir el permiso de otra forma. */
export async function activarAvisos(pedido?: PedidoSeguido, equipo?: boolean): Promise<EstadoAvisos> {
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return permiso === "denied" ? "bloqueado" : "apagado";
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const reg = await navigator.serviceWorker.ready;
  const s = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(LLAVE) }));
  await anotar(s, pedido, equipo);
  return "activo";
}

export async function apagarAvisos() {
  if (!soporta()) return;
  const s = await suscripcion();
  if (!s) return;
  await fetch("/api/avisos", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint }) });
  await s.unsubscribe();
}
