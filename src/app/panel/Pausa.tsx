"use client";

import { useState } from "react";
import { horaPeak, pausarPedidos, ponerTope, type Pausar } from "./(adentro)/local/acciones";
import { Aviso, useAccion } from "./Controles";
import { claseBotonSuave } from "./ui";

const OPCIONES: [Pausar, string][] = [
  ["30", "30 minutos"],
  ["60", "1 hora"],
  ["hoy", "Resto del día"],
  ["sin-hora", "Hasta que yo reanude"],
];

/** Cómo está el local ahora, y el freno para cuando el turno no da abasto. */
export default function Pausa({
  abierto,
  texto,
  enPausa,
  demora,
  extra,
  tope,
  tomados,
}: {
  abierto: boolean;
  texto: string;
  enPausa: boolean;
  /** Lo que ve el cliente ahora: "55 a 70". */
  demora: string;
  /** Minutos de hora peak vigentes, y hasta qué hora. */
  extra: { minutos: number; hasta: string } | null;
  tope: number | null;
  /** Pedidos en este cuarto de hora. */
  tomados: number;
}) {
  const [eligiendo, setEligiendo] = useState(false);
  const { pendiente, error, correr } = useAccion("panel/pausar");
  const pausar = (cuanto: Pausar) => correr(() => pausarPedidos(cuanto), () => setEligiendo(false));
  return (
    <section aria-label="Estado del local" className={`mt-6 rounded-lg border p-4 ${enPausa ? "border-aviso bg-superficie" : "border-linea bg-superficie"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2.5 font-semibold" role="status">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${abierto ? "bg-lechuga" : "bg-aviso"}`} aria-hidden="true" />
          {enPausa && abierto === false && !texto.startsWith("En pausa") ? `Pedidos en pausa · ${texto}` : texto}
        </p>
        {enPausa ? (
          <button type="button" disabled={pendiente} onClick={() => pausar("reanudar")} className={claseBotonSuave}>
            {pendiente ? "Guardando…" : "Reanudar pedidos"}
          </button>
        ) : (
          <button type="button" aria-expanded={eligiendo} onClick={() => setEligiendo(!eligiendo)} className={claseBotonSuave}>
            {eligiendo ? "Mejor no" : "Pausar pedidos"}
          </button>
        )}
      </div>
      {eligiendo && !enPausa && (
        <div className="despliega mt-4">
          <p className="text-[14px] text-texto-2">¿Por cuánto rato? Quien ya estaba pagando puede terminar. Con hora de vuelta, se puede seguir agendando para después.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {OPCIONES.map(([cuanto, nombre]) => (
              <button key={cuanto} type="button" disabled={pendiente} onClick={() => pausar(cuanto)} className={claseBotonSuave}>
                {nombre}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4 grid gap-4 border-t border-linea pt-4 sm:grid-cols-2">
        <div>
          <p className="text-[14px]">
            El cliente ve <b>{demora} min</b>
            {extra && <span className="text-aviso"> · hora peak hasta las {extra.hasta}</span>}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {([15, 30] as const).map((m) => (
              <button key={m} type="button" disabled={pendiente} aria-pressed={extra?.minutos === m} onClick={() => correr(() => horaPeak(m))} className={`${claseBotonSuave} aria-pressed:border-destaque aria-pressed:text-destaque`}>
                +{m} min por 1 hora
              </button>
            ))}
            {extra && (
              <button type="button" disabled={pendiente} onClick={() => correr(() => horaPeak(0))} className={claseBotonSuave}>
                Volver a lo normal
              </button>
            )}
          </div>
        </div>
        <div>
          <p className="text-[14px]">
            {tope === null ? "Sin tope de pedidos" : <>Tope: <b>{tope}</b> pedidos cada 15 min</>}
            <span className="text-texto-2"> · {tomados} en este cuarto de hora</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {tope !== null && (
              <>
                <button type="button" aria-label="Bajar el tope" disabled={pendiente || tope <= 1} onClick={() => correr(() => ponerTope(tope - 1))} className={`${claseBotonSuave} w-12 !text-[20px]`}>
                  −
                </button>
                <button type="button" aria-label="Subir el tope" disabled={pendiente} onClick={() => correr(() => ponerTope(tope + 1))} className={`${claseBotonSuave} w-12 !text-[20px]`}>
                  +
                </button>
              </>
            )}
            <button type="button" disabled={pendiente} onClick={() => correr(() => ponerTope(tope === null ? 6 : null))} className={claseBotonSuave}>
              {tope === null ? "Poner un tope" : "Quitar el tope"}
            </button>
          </div>
        </div>
      </div>
      <Aviso error={error} />
    </section>
  );
}
