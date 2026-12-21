"use client";

import Link from "next/link";
import { useState } from "react";
import { margen, nivelDeMargen, precioParaMargen } from "@/lib/costos";
import { pesos } from "@/lib/dinero";
import { Caja, claseCampo, Insignia } from "../../ui";

export type FilaMargen = { id: string; nombre: string; categoria: string; precio: number; costo: number | null };

/** Margen de cada producto de la carta y el precio que haría falta para llegar a un margen objetivo. */
export default function Margenes({ filas }: { filas: FilaMargen[] }) {
  const [objetivo, setObjetivo] = useState("65");
  const pct = Math.min(95, Math.max(1, Number(objetivo) || 65));
  return (
    <Caja
      titulo="Margen de cada producto"
      accion={
        <label className="flex items-center gap-2 text-[14px]">
          Margen objetivo
          <input value={objetivo} onChange={(e) => setObjetivo(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" className={`${claseCampo} w-16 text-center`} aria-label="Margen objetivo en porcentaje" />%
        </label>
      }
    >
      {/* Teléfono: una tarjeta por producto, sin deslizar de lado */}
      <ul className="divide-y divide-linea sm:hidden">
        {filas.map((f) => {
          if (f.costo === null)
            return (
              <li key={f.id} className="py-3">
                <p className="flex justify-between gap-3 font-semibold">
                  {f.nombre} <span>{pesos(f.precio)}</span>
                </p>
                <p className="mt-1 text-[13px] text-ambar">
                  Sin receta ·{" "}
                  <Link href="/panel/carta" className="underline">
                    agregarla en Carta
                  </Link>
                </p>
              </li>
            );
          const m = margen(f.precio, f.costo);
          const sugerido = precioParaMargen(f.costo, pct);
          return (
            <li key={f.id} className="py-3">
              <p className="flex items-center justify-between gap-3">
                <span className="font-semibold">{f.nombre}</span>
                <Insignia clase={nivelDeMargen(m).clase}>{Math.round(m)}%</Insignia>
              </p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-[13px]">
                <div>
                  <dt className="text-texto-2">Precio</dt>
                  <dd className="font-semibold">{pesos(f.precio)}</dd>
                </div>
                <div>
                  <dt className="text-texto-2">Costo</dt>
                  <dd>{pesos(f.costo)}</dd>
                </div>
                <div>
                  <dt className="text-texto-2">Ganancia</dt>
                  <dd>{pesos(f.precio - f.costo)}</dd>
                </div>
              </dl>
              <p className={`mt-2 text-[13px] ${sugerido > f.precio ? "text-aviso" : "text-exito"}`}>
                Para {pct}%: <b>{pesos(sugerido)}</b>
                {sugerido > f.precio ? ` (subir ${pesos(sugerido - f.precio)})` : " · ya lo cumple"}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-left text-[14px]">
          <thead className="text-[12px] tracking-[0.08em] text-texto-2 uppercase">
            <tr>
              <th className="pb-2 font-semibold">Producto</th>
              <th className="pb-2 text-right font-semibold">Precio</th>
              <th className="pb-2 text-right font-semibold">Costo</th>
              <th className="pb-2 text-right font-semibold">Ganancia</th>
              <th className="pb-2 text-right font-semibold">Margen</th>
              <th className="pb-2 text-right font-semibold">Precio para {pct}%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {filas.map((f) => {
              if (f.costo === null)
                return (
                  <tr key={f.id}>
                    <td className="py-2">{f.nombre}</td>
                    <td className="text-right">{pesos(f.precio)}</td>
                    <td colSpan={4} className="text-right text-[13px] text-ambar">
                      Sin receta ·{" "}
                      <Link href="/panel/carta" className="underline">
                        agregarla en Carta
                      </Link>
                    </td>
                  </tr>
                );
              const m = margen(f.precio, f.costo);
              const sugerido = precioParaMargen(f.costo, pct);
              return (
                <tr key={f.id}>
                  <td className="py-2">{f.nombre}</td>
                  <td className="text-right">{pesos(f.precio)}</td>
                  <td className="text-right text-texto-2">{pesos(f.costo)}</td>
                  <td className="text-right">{pesos(f.precio - f.costo)}</td>
                  <td className="text-right">
                    <Insignia clase={nivelDeMargen(m).clase}>{Math.round(m)}%</Insignia>
                  </td>
                  <td className={`text-right font-semibold ${sugerido > f.precio ? "text-aviso" : "text-exito"}`}>{pesos(sugerido)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Caja>
  );
}
