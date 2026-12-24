"use client";

import { useState } from "react";
import { useCarrito } from "./Carrito";

/** "¡La quiero!": suma uno al carrito y confirma con un cambio breve de texto. */
export default function BotonAgregar({
  productoId,
  nombre,
  texto = "¡La quiero!",
  grande = false,
  agotado = false,
  cuantas = 1,
}: {
  productoId: string;
  nombre: string;
  texto?: string;
  grande?: boolean;
  agotado?: boolean;
  /** Cuántas suma cada toque (2 en un 2x1). */
  cuantas?: number;
}) {
  const { agregar, items } = useCarrito();
  const [hecho, setHecho] = useState(false);
  const cantidad = items.find((i) => i.productoId === productoId)?.cantidad ?? 0;

  return (
    <button
      type="button"
      disabled={agotado}
      onClick={() => {
        agregar(productoId, cuantas);
        setHecho(true);
        setTimeout(() => setHecho(false), 1200);
      }}
      aria-label={`Agregar ${nombre} a mi pedido`}
      className={`boton-duro flex items-center justify-center gap-2 border-2 border-tinta bg-corona font-display tracking-[0.05em] text-carbon ${
        grande ? "h-14 px-8 text-[28px]" : "h-12 w-full px-4 text-[23px]"
      }`}
    >
      <span aria-live="polite" key={hecho ? "hecho" : "texto"} className={hecho ? "animate-golpe" : undefined}>
        {agotado ? "Agotado" : hecho ? "¡Adentro!" : texto}
      </span>
      {cantidad > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-carbon px-1.5 font-sans text-xs font-bold text-corona">{cantidad}</span>}
    </button>
  );
}
