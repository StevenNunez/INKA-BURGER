"use client";

import { useEffect, useState } from "react";

/** Donde queda guardado el código que llegó por un link (/promos?cupon=INKA10) hasta pagar. */
export const CLAVE_CUPON = "inka-cupon";

/**
 * Lee ?cupon= del link (lo que se comparte en redes), lo guarda y avisa que se
 * aplica solo al pagar. Lee la URL en el navegador para no volver dinámica la página.
 */
export default function CuponDelLink() {
  const [codigo, setCodigo] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const delLink = new URLSearchParams(location.search).get("cupon")?.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (delLink && delLink.length >= 3 && delLink.length <= 20) localStorage.setItem(CLAVE_CUPON, delLink);
        setCodigo(localStorage.getItem(CLAVE_CUPON));
      } catch {
        // Sin localStorage (modo privado estricto): el cliente lo escribe a mano al pagar.
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (!codigo) return null;
  return (
    <p className="despliega mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-md border-2 border-dashed border-destaque bg-superficie px-4 py-3 text-center text-[15px]">
      <span>Tienes el código</span>
      <span className="font-mono text-[17px] font-bold tracking-[0.12em] text-destaque">{codigo}</span>
      <span className="text-texto-2">Se aplica solo al pagar.</span>
    </p>
  );
}
