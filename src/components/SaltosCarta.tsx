"use client";

import { useEffect, useRef, useState } from "react";

/**
 * En el teléfono, una fila de categorías pegada bajo la cabecera: salta a cada sección
 * y marca en cuál vas. En pantallas grandes la cabecera ya trae estos enlaces.
 */
export default function SaltosCarta({ secciones }: { secciones: [id: string, texto: string][] }) {
  const [activa, setActiva] = useState<string | null>(null);
  const fila = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vistas = new Map<string, boolean>();
    const o = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) vistas.set(e.target.id, e.isIntersecting);
        setActiva(secciones.find(([id]) => vistas.get(id))?.[0] ?? null);
      },
      // Cuenta como "en esta sección" lo que cruza la franja de arriba de la pantalla.
      { rootMargin: "-130px 0px -60% 0px" },
    );
    for (const [id] of secciones) {
      const el = document.getElementById(id);
      if (el) o.observe(el);
    }
    return () => o.disconnect();
  }, [secciones]);

  // La categoría activa siempre a la vista dentro de la fila.
  useEffect(() => {
    const boton = activa ? fila.current?.querySelector<HTMLElement>(`[data-seccion="${activa}"]`) : null;
    if (boton && fila.current) fila.current.scrollTo({ left: boton.offsetLeft - 16, behavior: "smooth" });
  }, [activa]);

  return (
    <nav aria-label="Ir a una sección de la carta" className="sticky top-16 z-30 border-b border-linea bg-fondo/95 backdrop-blur md:hidden">
      <div ref={fila} className="flex gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]">
        {secciones.map(([id, texto]) => (
          <a
            key={id}
            href={`#${id}`}
            data-seccion={id}
            aria-current={activa === id ? "location" : undefined}
            className={`flex h-11 shrink-0 items-center rounded-full border-2 px-4 text-[15px] font-semibold whitespace-nowrap transition-colors ${
              activa === id ? "border-corona bg-corona text-carbon" : "border-linea text-texto/85"
            }`}
          >
            {texto}
          </a>
        ))}
      </div>
    </nav>
  );
}
