"use client";

import { useState } from "react";
import { pesos } from "@/lib/dinero";
import { mensajeParaPersona } from "@/lib/errores";
import type { Transferencia } from "@/lib/local";
import { yaTransferi } from "./acciones";

/** Los datos de la cuenta, para copiarlos de una vez, y el aviso de que ya se transfirió. */
export default function Transferir({ id, token, numero, total, cuenta, avisado }: { id: string; token?: string; numero: number; total: number; cuenta: Transferencia; avisado: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const datos: [string, string][] = [
    ["Titular", cuenta.titular],
    ["RUT", cuenta.rut],
    ["Banco", cuenta.banco],
    ["Cuenta", cuenta.tipo],
    ["Número", cuenta.numero],
    ...(cuenta.correo ? [["Correo", cuenta.correo] as [string, string]] : []),
    ["Monto", pesos(total)],
    ["Mensaje", `Pedido ${numero}`],
  ];
  async function copiar() {
    try {
      await navigator.clipboard.writeText(datos.map(([k, v]) => `${k}: ${v}`).join("\n"));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setError("Tu navegador no deja copiar. Mantén apretado cada dato para copiarlo.");
    }
  }
  async function avisar() {
    setOcupado(true);
    setError("");
    try {
      const r = await yaTransferi(id, token);
      if (r.error) setError(r.error);
    } catch (e) {
      setError(mensajeParaPersona(e, "pedido/ya-transferi"));
    }
    setOcupado(false);
  }
  return (
    <section aria-label="Datos para transferir" className="mt-6 rounded-lg border-2 border-linea bg-superficie p-5">
      <dl className="space-y-2 text-[16px]">
        {datos.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-texto-2">{k}</dt>
            <dd className="text-right font-semibold break-all select-all">{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={() => void copiar()} className="mt-4 min-h-12 w-full rounded-md border-2 border-linea px-4 font-semibold hover:border-destaque">
        {copiado ? "✓ Copiados" : "Copiar los datos"}
      </button>
      {avisado ? (
        <p role="status" className="mt-4 font-semibold text-exito">
          ✓ Le avisamos al local. Apenas confirmen tu transferencia, tu pedido entra a la plancha y esta página cambia sola.
        </p>
      ) : (
        <button type="button" disabled={ocupado} onClick={() => void avisar()} className="boton-duro mt-3 flex min-h-14 w-full items-center justify-center border-2 border-tinta bg-corona px-4 font-display text-[26px] tracking-[0.04em] text-carbon">
          {ocupado ? "Avisando…" : "Ya transferí"}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-aviso">
          {error}
        </p>
      )}
    </section>
  );
}
