"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores";

/**
 * Pantalla de error de todo el sitio. El caso más común es un deploy nuevo con
 * la pestaña abierta (archivos viejos que ya no existen): ahí recarga sola una
 * vez y no avisa. Lo demás se reporta al registro de errores.
 */
const CLAVE = "inka:recarga-por-error";

function esVersionVieja(error: unknown) {
  const t = `${(error as Error | null)?.name ?? ""} ${(error as Error | null)?.message ?? ""}`;
  return /ChunkLoadError|Loading chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i.test(t);
}

export default function ErrorDePagina({ error, retry }: { error: unknown; retry: () => void }) {
  const vieja = esVersionVieja(error);

  useEffect(() => {
    console.error(error);
    if (!vieja) {
      reportarError(`pantalla rota ${window.location.pathname}`, error);
      return;
    }
    try {
      const ultima = Number(sessionStorage.getItem(CLAVE) ?? 0);
      if (Date.now() - ultima < 60_000) return;
      sessionStorage.setItem(CLAVE, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  }, [error, vieja]);

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-linea bg-superficie p-6 text-center">
        <h1 className="font-display text-[40px] leading-none">{vieja ? "Hay una versión nueva" : "Se nos quemó la página"}</h1>
        <p className="mt-3 text-[15px] text-texto-2">
          {vieja ? "El sitio se actualizó mientras lo tenías abierto. Recarga para seguir." : "Puede ser algo pasajero. Reintenta y, si sigue igual, recarga."}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button type="button" onClick={() => window.location.reload()} className="boton-duro h-12 border-2 border-tinta bg-corona font-display text-[24px] tracking-[0.05em] text-carbon">
            Recargar
          </button>
          {!vieja && (
            <button type="button" onClick={() => retry()} className="h-11 rounded-md border border-linea text-[15px] text-texto/85 hover:border-texto-2">
              Reintentar
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
