"use client";

import { resenaVista } from "./(adentro)/resenas/acciones";
import { useAccion } from "./Controles";
import { claseBotonSuave } from "./ui";

export type ResenaNueva = { pedido_id: string; estrellas: number; comentario: string; pedidos: { numero: number; nombre: string; telefono: string } };

/** Notas de 3 estrellas o menos que nadie ha atendido: un llamado a tiempo recupera al cliente. */
export default function ResenasNuevas({ resenas }: { resenas: ResenaNueva[] }) {
  const { pendiente, error, correr } = useAccion("panel/resenas");
  if (!resenas.length) return null;
  return (
    <section aria-labelledby="notas-bajas" className="mt-6 rounded-lg border-2 border-aviso bg-superficie p-4 sm:p-5">
      <h2 id="notas-bajas" className="font-display text-[30px] leading-none text-aviso">
        Alguien no quedó conforme
      </h2>
      <ul className="mt-3 divide-y divide-linea">
        {resenas.map((r) => (
          <li key={r.pedido_id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
            <div className="min-w-0">
              <p className="font-semibold">
                {r.estrellas} de 5 · {r.pedidos.nombre} · Pedido #{r.pedidos.numero}
              </p>
              {r.comentario && <p className="text-[15px]">“{r.comentario}”</p>}
              <a href={`tel:${r.pedidos.telefono}`} className="text-[14px] underline">
                Llamar al {r.pedidos.telefono}
              </a>
            </div>
            <button type="button" disabled={pendiente} onClick={() => correr(() => resenaVista(r.pedido_id))} className={`${claseBotonSuave} !h-11`}>
              Ya lo atendí
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[14px] font-semibold text-aviso">{error}</p>}
    </section>
  );
}
