import type { ReactNode } from "react";

/** Piezas visuales del panel, para que todas las secciones se vean iguales. */

export const claseCampo =
  "w-full rounded-md border border-linea bg-fondo px-3 py-2.5 text-[16px] text-texto placeholder:text-texto-2/60 focus:border-destaque focus:outline-none focus:ring-2 focus:ring-destaque/40 disabled:opacity-50";

export const claseBoton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-corona px-4 font-display text-[21px] tracking-[0.04em] text-carbon transition-[transform,opacity] hover:-translate-y-0.5 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50";

export const claseBotonSuave =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-linea px-3 text-[14px] font-semibold text-texto/90 transition-colors hover:border-texto-2 hover:text-texto disabled:pointer-events-none disabled:opacity-40";

export function Encabezado({ antetitulo, titulo, bajada, children }: { antetitulo?: string; titulo: string; bajada?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {antetitulo && <p className="font-mono text-[12px] font-bold tracking-[0.18em] text-destaque uppercase">{antetitulo}</p>}
        <h1 className="mt-1 font-display text-[clamp(40px,6vw,56px)] leading-[0.95]">{titulo}</h1>
        {bajada && <p className="mt-2 max-w-2xl text-[15px] text-texto-2">{bajada}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

export function Caja({ titulo, accion, children, className = "" }: { titulo?: ReactNode; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-linea bg-superficie p-4 sm:p-5 ${className}`}>
      {(titulo || accion) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {titulo && <h2 className="font-display text-[28px] leading-none">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

export function Cifra({ etiqueta, valor, detalle, tono = "normal" }: { etiqueta: string; valor: ReactNode; detalle?: ReactNode; tono?: "normal" | "bueno" | "alerta" }) {
  const color = tono === "bueno" ? "text-exito" : tono === "alerta" ? "text-aviso" : "text-texto";
  return (
    <div className="min-w-0 rounded-lg border border-linea bg-superficie p-3 sm:p-4">
      <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-texto-2 uppercase">{etiqueta}</p>
      <p className={`mt-1 font-display text-[28px] leading-none break-words sm:text-[34px] ${color}`}>{valor}</p>
      {detalle && <p className="mt-1.5 text-[12px] text-texto-2 sm:text-[13px]">{detalle}</p>}
    </div>
  );
}

export function Insignia({ children, clase = "bg-superficie-2 text-texto-2" }: { children: ReactNode; clase?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap ${clase}`}>{children}</span>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-linea p-6 text-center text-[15px] text-texto-2">{children}</p>;
}

export function EsqueletoSeccion() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="h-14 w-64 animate-pulse rounded bg-superficie" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-superficie" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg bg-superficie" />
    </div>
  );
}

/** Contenedor de cada sección. */
export function Hoja({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6">{children}</main>;
}
