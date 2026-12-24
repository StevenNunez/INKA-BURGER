"use client";

import { useState } from "react";
import { pausarPedidos, type Pausar } from "./(adentro)/local/acciones";
import { Aviso, useAccion } from "./Controles";
import { claseBotonSuave } from "./ui";

const OPCIONES: [Pausar, string][] = [
  ["30", "30 minutos"],
  ["60", "1 hora"],
  ["hoy", "Resto del día"],
  ["sin-hora", "Hasta que yo reanude"],
];

/** Cómo está el local ahora, y el freno para cuando el turno no da abasto. */
export default function Pausa({ abierto, texto, enPausa }: { abierto: boolean; texto: string; enPausa: boolean }) {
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
      <Aviso error={error} />
    </section>
  );
}
