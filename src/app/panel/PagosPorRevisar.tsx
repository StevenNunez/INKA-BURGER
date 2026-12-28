"use client";

import { pesos } from "@/lib/dinero";
import { resolverPago } from "./acciones";
import { useAccion } from "./Controles";

export type PagoPorRevisar = {
  clave: string;
  mp_payment_id: string;
  motivo: "cancelado" | "duplicado" | "monto" | "devuelto" | "devolver";
  monto: number;
  moneda: string;
  pedidos: { numero: number; nombre: string; telefono: string; total: number } | null;
};

const TEXTO: Record<PagoPorRevisar["motivo"], [string, string]> = {
  cancelado: ["Pagaron un pedido cancelado", "Devuelve la plata desde Mercado Pago o llama al cliente para prepararlo igual."],
  duplicado: ["Pagaron dos veces", "Devuelve este segundo pago desde Mercado Pago."],
  monto: ["Pago por otro monto", "El pedido no quedó pagado. Revisa el pago en Mercado Pago y llama al cliente."],
  devolver: ["Falta devolver la plata", "El pedido se canceló y la devolución no salió sola. Hazla en Mercado Pago, o por transferencia si pagó así."],
  devuelto: ["Pago devuelto o reclamado", "Ya no está a tu favor. Si el pedido no ha salido, revísalo antes de despachar."],
};

/** Pagos que no calzan con su pedido: quedan arriba del panel hasta resolverlos. */
export default function PagosPorRevisar({ pagos, puedeResolver }: { pagos: PagoPorRevisar[]; puedeResolver: boolean }) {
  const { pendiente, error, correr } = useAccion("panel/pagos-por-revisar");
  if (!pagos.length) return null;
  return (
    <section aria-labelledby="por-revisar" className="mt-6 rounded-lg border-2 border-aviso bg-superficie p-4 sm:p-5">
      <h2 id="por-revisar" className="font-display text-[30px] leading-none text-aviso">
        Pagos por revisar
      </h2>
      <ul className="mt-3 divide-y divide-linea">
        {pagos.map((p) => {
          const [titulo, hacer] = TEXTO[p.motivo];
          return (
            <li key={p.clave} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
              <div className="min-w-0">
                <p className="font-semibold">
                  {titulo}: {p.moneda === "CLP" ? pesos(p.monto) : `${p.monto} ${p.moneda}`}
                  {p.pedidos && ` · Pedido #${p.pedidos.numero} por ${pesos(p.pedidos.total)}`}
                </p>
                <p className="text-[14px] text-texto-2">{hacer}</p>
                <p className="text-[14px]">
                  {p.pedidos && (
                    <>
                      {p.pedidos.nombre} ·{" "}
                      <a href={`tel:${p.pedidos.telefono}`} className="underline">
                        {p.pedidos.telefono}
                      </a>{" "}
                      ·{" "}
                    </>
                  )}
                  Pago {p.mp_payment_id}
                </p>
              </div>
              {puedeResolver && (
                <button type="button" disabled={pendiente} onClick={() => correr(() => resolverPago(p.clave))} className="h-11 rounded-md border-2 border-linea px-4 text-[15px] font-semibold hover:border-texto-2 disabled:opacity-50">
                  Ya lo resolví
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-[14px] font-semibold text-aviso">{error}</p>}
    </section>
  );
}
