"use client";

import { COLOR_BARRA } from "@/lib/tema";

/** Botón sol/luna. El ícono lo decide el CSS según data-tema, así no depende de hidratar. */
export default function CambioTema({ className = "" }: { className?: string }) {
  function cambiar() {
    const d = document.documentElement;
    const oscuro = d.dataset.tema !== "oscuro";
    const aplicar = () => {
      if (oscuro) d.dataset.tema = "oscuro";
      else delete d.dataset.tema;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
    };
    try {
      if (oscuro) localStorage.setItem("inka-tema", "oscuro");
      else localStorage.removeItem("inka-tema");
    } catch {}
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(aplicar);
    else aplicar();
  }

  return (
    <button
      type="button"
      onClick={cambiar}
      aria-label="Cambiar entre modo claro y oscuro"
      title="Modo claro / oscuro"
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border border-linea text-texto-2 transition-colors hover:border-destaque hover:text-destaque ${className}`}
    >
      {/* Luna en modo claro (pasa a oscuro); sol en modo oscuro (pasa a claro). */}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="tema-luna h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="tema-sol h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
