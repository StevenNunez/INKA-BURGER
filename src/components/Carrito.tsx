"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { cobrar, type Momento } from "@/lib/ofertas";
import type { Carta } from "@/lib/tipos";

/**
 * El carrito vive en el navegador (localStorage) y guarda solo ids y
 * cantidades. Los precios se muestran con la carta, y al pagar el servidor
 * los vuelve a calcular desde la base: lo del navegador nunca fija un precio.
 */

export type ItemCarrito = { productoId: string; cantidad: number; nota?: string };
export type ExtraCarrito = { salsaId: string; cantidad: number };
type Estado = { items: ItemCarrito[]; extras: ExtraCarrito[] };

const CLAVE = "inka:carrito:v1";
const VACIO: Estado = { items: [], extras: [] };

/* ---- almacén en localStorage, compartido entre pestañas ---- */
let cache: { crudo: string | null; estado: Estado } | null = null;
const oyentes = new Set<() => void>();

function leer(): Estado {
  const crudo = localStorage.getItem(CLAVE);
  if (cache && cache.crudo === crudo) return cache.estado;
  let estado = VACIO;
  try {
    const x = JSON.parse(crudo ?? "null") as Estado | null;
    if (x?.items) estado = { items: x.items, extras: x.extras ?? [] };
  } catch {
    /* carrito dañado: se parte de cero */
  }
  cache = { crudo, estado };
  return estado;
}

function escribir(cambio: (e: Estado) => Estado) {
  localStorage.setItem(CLAVE, JSON.stringify(cambio(leer())));
  oyentes.forEach((o) => o());
}

function suscribir(o: () => void) {
  oyentes.add(o);
  const deOtraPestana = (e: StorageEvent) => e.key === CLAVE && o();
  window.addEventListener("storage", deOtraPestana);
  return () => {
    oyentes.delete(o);
    window.removeEventListener("storage", deOtraPestana);
  };
}

type Api = Estado & {
  listo: boolean;
  agregar: (productoId: string, cuantas?: number) => void;
  cambiar: (productoId: string, cantidad: number) => void;
  anotar: (productoId: string, nota: string) => void;
  cambiarExtra: (salsaId: string, cantidad: number) => void;
  vaciar: () => void;
  unidades: number;
  /** Última vez que se agregó algo, para animar la píldora. */
  pulso: number;
};

const Ctx = createContext<Api | null>(null);

export function ProveedorCarrito({ children }: { children: ReactNode }) {
  // En el servidor (y al hidratar) no hay carrito: `null` = todavía no se lee.
  const guardado = useSyncExternalStore(suscribir, leer, () => null);
  const estado = guardado ?? VACIO;
  const [pulso, setPulso] = useState(0);

  const agregar = useCallback((productoId: string, cuantas = 1) => {
    escribir((e) => {
      const ya = e.items.find((i) => i.productoId === productoId);
      return {
        ...e,
        items: ya
          ? e.items.map((i) => (i.productoId === productoId ? { ...i, cantidad: Math.min(20, i.cantidad + cuantas) } : i))
          : [...e.items, { productoId, cantidad: Math.min(20, cuantas) }],
      };
    });
    setPulso(Date.now());
  }, []);

  const cambiar = useCallback((productoId: string, cantidad: number) => {
    escribir((e) => ({
      ...e,
      items: cantidad <= 0 ? e.items.filter((i) => i.productoId !== productoId) : e.items.map((i) => (i.productoId === productoId ? { ...i, cantidad: Math.min(20, cantidad) } : i)),
    }));
  }, []);

  const anotar = useCallback((productoId: string, nota: string) => {
    escribir((e) => ({ ...e, items: e.items.map((i) => (i.productoId === productoId ? { ...i, nota: nota.slice(0, 140) } : i)) }));
  }, []);

  const cambiarExtra = useCallback((salsaId: string, cantidad: number) => {
    escribir((e) => {
      const resto = e.extras.filter((x) => x.salsaId !== salsaId);
      return { ...e, extras: cantidad > 0 ? [...resto, { salsaId, cantidad: Math.min(10, cantidad) }] : resto };
    });
  }, []);

  const vaciar = useCallback(() => escribir(() => VACIO), []);

  const api = useMemo<Api>(
    () => ({ ...estado, listo: guardado !== null, agregar, cambiar, anotar, cambiarExtra, vaciar, unidades: estado.items.reduce((s, i) => s + i.cantidad, 0), pulso }),
    [estado, guardado, agregar, cambiar, anotar, cambiarExtra, vaciar, pulso],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useCarrito() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCarrito fuera de ProveedorCarrito");
  return c;
}

/**
 * Subtotal con los precios de la carta y las ofertas vigentes en `momento`;
 * ignora lo que ya no existe en ella. Es lo que ve el cliente: el servidor lo vuelve a calcular al cobrar.
 */
export function calcular(carta: Carta, items: ItemCarrito[], extras: ExtraCarrito[], momento: Momento) {
  const productos = new Map(carta.productos.map((p) => [p.id, p]));
  const salsas = new Map(carta.salsas.map((s) => [s.id, s]));
  const lineas = items.flatMap((i) => {
    const p = productos.get(i.productoId);
    if (!p) return [];
    const c = cobrar(p, i.cantidad, carta.ofertas, momento);
    return [{ ...i, producto: p, monto: c.monto, sinOferta: p.precio * i.cantidad, oferta: c.oferta, gratis: c.gratis }];
  });
  const extrasValidos = extras.flatMap((x) => {
    const s = salsas.get(x.salsaId);
    return s ? [{ ...x, salsa: s, monto: s.precio_extra * x.cantidad }] : [];
  });
  const subtotal = lineas.reduce((s, l) => s + l.monto, 0) + extrasValidos.reduce((s, l) => s + l.monto, 0);
  const ahorro = lineas.reduce((s, l) => s + l.sinOferta - l.monto, 0);
  const agotados = lineas.filter((l) => l.producto.agotado);
  return { lineas, extras: extrasValidos, subtotal, ahorro, agotados };
}
