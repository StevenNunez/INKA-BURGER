"use client";

import { useEffect } from "react";

const MM = 96 / 25.4;

/**
 * El botón de imprimir. En las hojas del local, además, mide cada una: la impresora térmica corta el papel
 * donde termina la hoja, y para eso hay que decirle el largo exacto. Sin eso, el navegador usa tamaño carta.
 */
export default function Imprimir() {
  useEffect(() => {
    const raiz = document.querySelector<HTMLElement>("[data-hoja]");
    if (!raiz) return;
    let sirve = true;
    const estilo = document.createElement("style");
    void document.fonts.ready.then(() => {
      if (!sirve) return;
      estilo.textContent = [...raiz.querySelectorAll<HTMLElement>("article")]
        .map((hoja, i) => {
          hoja.style.setProperty("page", `hoja${i}`);
          const alto = hoja.offsetHeight - parseFloat(getComputedStyle(hoja).paddingTop);
          return `@page hoja${i} { size: 80mm ${Math.ceil(alto / MM) + 10}mm; margin: 3mm }`;
        })
        .join("\n");
      document.head.append(estilo);
      raiz.dataset.medida = "si";
    });
    return () => {
      sirve = false;
      estilo.remove();
    };
  }, []);
  return (
    <button type="button" onClick={() => window.print()} className="mb-4 h-12 w-full border-2 border-black bg-corona font-display text-[24px] tracking-[0.04em] text-carbon print:hidden">
      Imprimir
    </button>
  );
}
