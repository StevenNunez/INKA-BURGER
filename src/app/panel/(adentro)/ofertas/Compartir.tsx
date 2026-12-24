"use client";

import { useEffect, useState } from "react";

/**
 * El link de una promo, listo para pegar en un reel, una historia o un estado:
 * se muestra, se copia con un toque y, en el teléfono, se abre el menú de compartir.
 */
export default function Compartir({ url, titulo, texto, compacto = false }: { url: string; titulo: string; texto?: string; compacto?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPuedeCompartir(typeof navigator !== "undefined" && typeof navigator.share === "function"), 0);
    return () => clearTimeout(t);
  }, []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Sin permiso de portapapeles (http, navegador viejo): se selecciona a mano desde el texto.
      return;
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1600);
  }

  const boton = "inline-flex h-9 items-center gap-1.5 rounded-md border border-linea px-3 text-[13px] font-semibold transition-colors hover:border-destaque hover:text-destaque";
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compacto ? "" : "rounded-md border border-dashed border-linea bg-superficie-2/60 p-2"}`}>
      <a href={url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 basis-[12rem] truncate font-mono text-[13px] text-destaque hover:underline" title="Abrir en otra pestaña">
        {url.replace(/^https?:\/\//, "")}
      </a>
      <button type="button" onClick={copiar} className={boton} aria-live="polite">
        {copiado ? "¡Copiado!" : "Copiar link"}
      </button>
      {puedeCompartir && (
        <button
          type="button"
          className={boton}
          onClick={() => navigator.share({ title: titulo, text: texto ?? titulo, url }).catch(() => {})}
        >
          Compartir
        </button>
      )}
    </div>
  );
}
