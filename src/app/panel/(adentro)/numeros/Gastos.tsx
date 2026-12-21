"use client";

import { useState } from "react";
import { pesos } from "@/lib/dinero";
import { Aviso, useAccion } from "../../Controles";
import { claseBoton, claseCampo } from "../../ui";
import { guardarGastos } from "./acciones";

const SUGERIDOS = ["Arriendo", "Sueldos", "Luz", "Gas", "Agua", "Internet y teléfono", "Contador", "Patente", "Publicidad"];

export default function Gastos({ iniciales }: { iniciales: { nombre: string; monto: number }[] }) {
  const [filas, setFilas] = useState(iniciales.map((g) => ({ nombre: g.nombre, monto: String(g.monto) })));
  const { pendiente, error, hecho, correr } = useAccion("panel/numeros/gastos");
  const total = filas.reduce((s, f) => s + (Number(f.monto) || 0), 0);
  const faltan = SUGERIDOS.filter((s) => !filas.some((f) => f.nombre.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold">Gastos fijos al mes</p>
      <div className="space-y-2">
        {filas.map((f, i) => (
          <div key={i} className="despliega grid grid-cols-[1fr_130px_auto] gap-2">
            <input value={f.nombre} onChange={(e) => setFilas(filas.map((x, n) => (n === i ? { ...x, nombre: e.target.value } : x)))} maxLength={60} aria-label="Gasto" className={claseCampo} />
            <input value={f.monto} onChange={(e) => setFilas(filas.map((x, n) => (n === i ? { ...x, monto: e.target.value.replace(/\D/g, "") } : x)))} inputMode="numeric" placeholder="$" aria-label="Monto al mes" className={claseCampo} />
            <button type="button" onClick={() => setFilas(filas.filter((_, n) => n !== i))} className="h-10 w-9 rounded-md text-texto-2 hover:text-aviso" aria-label="Quitar gasto">
              ✕
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {faltan.slice(0, 6).map((s) => (
          <button key={s} type="button" onClick={() => setFilas([...filas, { nombre: s, monto: "" }])} className="rounded-full border border-linea px-2.5 py-1 text-[12px] text-texto-2 hover:border-texto-2 hover:text-texto">
            + {s}
          </button>
        ))}
        <button type="button" onClick={() => setFilas([...filas, { nombre: "", monto: "" }])} className="rounded-full border border-linea px-2.5 py-1 text-[12px] text-destaque hover:border-destaque">
          + Otro
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="text-[14px]">
          Total: <b>{pesos(total)}</b> al mes
        </span>
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente}
          onClick={() => correr(() => guardarGastos(filas.filter((f) => f.nombre.trim()).map((f) => ({ nombre: f.nombre, monto: Number(f.monto) || 0 }))))}
        >
          {pendiente ? "Guardando…" : "Guardar gastos"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}
