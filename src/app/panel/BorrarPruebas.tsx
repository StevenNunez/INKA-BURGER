"use client";

import { borrarPruebas } from "./acciones";
import { useAccion } from "./Controles";

/** Compras con pago simulado: cuentan como ventas hasta que se borran. */
export default function BorrarPruebas({ cuantas }: { cuantas: number }) {
  const { pendiente, error, correr } = useAccion("panel/borrar-pruebas");
  return (
    <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-linea bg-superficie p-4">
      <p className="text-[15px]">
        <b>{cuantas === 1 ? "Hay 1 compra de prueba." : `Hay ${cuantas} compras de prueba.`}</b> Suman en las ventas hasta que las borres.
      </p>
      <button
        type="button"
        disabled={pendiente}
        onClick={() => {
          if (window.confirm("¿Borrar todas las compras de prueba? Los pedidos con pago de verdad no se tocan.")) correr(borrarPruebas);
        }}
        className="h-11 rounded-md border-2 border-linea px-4 text-[15px] font-semibold hover:border-texto-2 disabled:opacity-50"
      >
        Borrar pruebas
      </button>
      {error && <p className="w-full text-[14px] font-semibold text-aviso">{error}</p>}
    </section>
  );
}
