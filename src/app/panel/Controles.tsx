"use client";

import { useState, useTransition, type ReactNode } from "react";
import { cantidadConUnidad } from "@/lib/costos";
import { pesos } from "@/lib/dinero";
import { mensajeParaPersona } from "@/lib/errores";
import { claseCampo } from "./ui";

/** Ejecuta una acción del servidor con estado de "guardando" y el error en castellano. */
export function useAccion(donde: string) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(false);
  const correr = (fn: () => Promise<{ error?: string } | void>, alTerminar?: () => void) =>
    iniciar(async () => {
      setError("");
      setHecho(false);
      try {
        const r = await fn();
        if (r && r.error) setError(r.error);
        else {
          setHecho(true);
          alTerminar?.();
          setTimeout(() => setHecho(false), 1800);
        }
      } catch (e) {
        setError(mensajeParaPersona(e, donde));
      }
    });
  return { pendiente, error, hecho, correr, setError };
}

export function Interruptor({ activo, onCambiar, etiqueta, disabled }: { activo: boolean; onCambiar: (v: boolean) => void; etiqueta: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      title={etiqueta}
      disabled={disabled}
      onClick={() => onCambiar(!activo)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50 ${
        activo ? "border-corona bg-corona" : "border-linea bg-fondo"
      }`}
    >
      <span className={`absolute h-4.5 w-4.5 rounded-full shadow transition-transform duration-200 ease-[var(--ease-salto)] ${activo ? "translate-x-[22px] bg-carbon" : "translate-x-[3px] bg-texto-2"}`} />
    </button>
  );
}

export function Aviso({ error, hecho, textoHecho = "Guardado" }: { error?: string; hecho?: boolean; textoHecho?: string }) {
  if (error) return <p className="despliega text-[14px] font-semibold text-aviso">{error}</p>;
  if (hecho) return <p className="despliega text-[14px] font-semibold text-exito">✓ {textoHecho}</p>;
  return null;
}

export function Etiqueta({ texto, children, ayuda }: { texto: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold text-texto/85">{texto}</span>
      {children}
      {ayuda && <span className="mt-1 block text-[12px] text-texto-2">{ayuda}</span>}
    </label>
  );
}

export type InsumoOpcion = { id: string; nombre: string; unidad: string; costo_unitario: number };
export type FilaRecetaEditable = { insumoId: string; cantidad: string };

/** Lista de insumos de una receta con su costo, que se recalcula al escribir. */
export function EditorReceta({ filas, onCambiar, insumos }: { filas: FilaRecetaEditable[]; onCambiar: (f: FilaRecetaEditable[]) => void; insumos: InsumoOpcion[] }) {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const total = filas.reduce((s, f) => s + (Number(f.cantidad) || 0) * (porId.get(f.insumoId)?.costo_unitario ?? 0), 0);
  const poner = (i: number, cambio: Partial<FilaRecetaEditable>) => onCambiar(filas.map((f, n) => (n === i ? { ...f, ...cambio } : f)));

  if (!insumos.length) return <p className="text-[14px] text-texto-2">Primero crea insumos en «Insumos y stock» para armar la receta.</p>;
  return (
    <div className="space-y-2">
      {filas.map((f, i) => {
        const ins = porId.get(f.insumoId);
        const costo = (Number(f.cantidad) || 0) * (ins?.costo_unitario ?? 0);
        return (
          <div key={i} className="despliega grid grid-cols-[1fr_96px_auto_auto] items-center gap-2">
            <select value={f.insumoId} onChange={(e) => poner(i, { insumoId: e.target.value })} className={claseCampo} aria-label="Insumo">
              <option value="">Elige un insumo…</option>
              {insumos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre} ({x.unidad})
                </option>
              ))}
            </select>
            <input
              value={f.cantidad}
              onChange={(e) => poner(i, { cantidad: e.target.value.replace(",", ".") })}
              inputMode="decimal"
              placeholder="Cant."
              aria-label="Cantidad"
              className={claseCampo}
            />
            <span className="w-20 text-right text-[13px] text-texto-2">{ins ? pesos(Math.round(costo)) : "—"}</span>
            <button type="button" onClick={() => onCambiar(filas.filter((_, n) => n !== i))} className="h-9 w-9 rounded-md text-texto-2 hover:bg-superficie-2 hover:text-aviso" aria-label="Quitar insumo">
              ✕
            </button>
          </div>
        );
      })}
      <div className="flex items-center justify-between pt-1">
        <button type="button" onClick={() => onCambiar([...filas, { insumoId: "", cantidad: "" }])} className="text-[14px] font-semibold text-destaque hover:underline">
          + Agregar insumo
        </button>
        <span className="text-[14px]">
          Costo de la receta: <b className="text-destaque">{pesos(Math.round(total))}</b>
        </span>
      </div>
    </div>
  );
}

/** "12 u" · "0,165 kg" para mostrar una fila de receta guardada. */
export const cantidadLegible = cantidadConUnidad;
