"use client";

import { pesos } from "@/lib/dinero";
import { cambiarEstado, confirmarLlegada } from "./acciones";
import { useAccion } from "./Controles";
import { claseBoton, claseBotonSuave } from "./ui";

export type PorTransferir = { id: string; numero: number; nombre: string; telefono: string; total: number; hace: number };

/** Pedidos que se pagan por transferencia: esperan a que alguien vea la plata en la cuenta. */
export default function Transferencias({ pedidos }: { pedidos: PorTransferir[] }) {
  const { pendiente, error, correr } = useAccion("panel/transferencias");
  if (!pedidos.length) return null;
  return (
    <section aria-labelledby="transferencias" className="mt-6 rounded-lg border-2 border-destaque bg-superficie p-4 sm:p-5">
      <h2 id="transferencias" className="font-display text-[30px] leading-none">
        Transferencias por confirmar
      </h2>
      <p className="mt-1 text-[14px] text-texto-2">Mira la cuenta del banco antes de confirmar: recién ahí el pedido entra a la plancha.</p>
      <ul className="mt-3 divide-y divide-linea">
        {pedidos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
            <div>
              <p className="font-semibold">
                #{p.numero} · {pesos(p.total)} · {p.nombre}
              </p>
              <p className="text-[14px] text-texto-2">
                <a href={`tel:${p.telefono}`} className="underline">
                  {p.telefono}
                </a>{" "}
                · hace {p.hace} min
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={pendiente} onClick={() => window.confirm(`¿Descartar el pedido #${p.numero}? Hazlo solo si la plata no llegó.`) && correr(() => cambiarEstado(p.id, "cancelado"))} className={`${claseBotonSuave} !h-11`}>
                No llegó
              </button>
              <button type="button" disabled={pendiente} onClick={() => window.confirm(`¿Llegaron ${pesos(p.total)} de ${p.nombre}?`) && correr(() => confirmarLlegada(p.id))} className={claseBoton}>
                Llegó la plata
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[14px] font-semibold text-aviso">{error}</p>}
    </section>
  );
}
