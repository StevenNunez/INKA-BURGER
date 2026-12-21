import { ViewTransition, type ReactNode } from "react";

const DIRECCION = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" } as const;

/**
 * Envoltorio de cada página del sitio: al avanzar (carta → pedido → seguimiento) el contenido
 * se desliza hacia la izquierda, al volver hacia la derecha. La cabecera queda quieta.
 */
export function PaginaSitio({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={DIRECCION} exit={DIRECCION} default="none">
      {children}
    </ViewTransition>
  );
}

/** Secciones del panel: la que sale se desvanece rápido y la que entra sube suave. Los refrescos no animan. */
export function SeccionPanel({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="sube" exit="baja" default="none">
      {children}
    </ViewTransition>
  );
}

/** Contenido que reemplaza a su esqueleto al cargar. */
export function Revelar({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="sube" default="none">
      {children}
    </ViewTransition>
  );
}

export function EsqueletoQueSale({ children }: { children: ReactNode }) {
  return (
    <ViewTransition exit="baja" default="none">
      {children}
    </ViewTransition>
  );
}
