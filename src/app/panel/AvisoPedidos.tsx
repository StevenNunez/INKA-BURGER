"use client";

import { useEffect, useState } from "react";
import { claseBoton, claseBotonSuave } from "./ui";

const VISTOS = "inka:panel:vistos";
const REPETIR_CADA = 12_000;

let audio: AudioContext | null = null;

/** Dos campanadas hechas con el navegador, sin archivo de sonido. */
function sonar() {
  if (audio?.state !== "running") return;
  for (const [cuando, tono] of [[0, 880], [0.28, 1175]]) {
    const t = audio.currentTime + cuando;
    const nota = audio.createOscillator();
    const volumen = audio.createGain();
    nota.frequency.value = tono;
    volumen.gain.setValueAtTime(0.0001, t);
    volumen.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    volumen.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    nota.connect(volumen).connect(audio.destination);
    nota.start(t);
    nota.stop(t + 0.55);
  }
}

/**
 * Avisa los pedidos pagados que nadie ha tomado: suena, se repite y marca la pestaña
 * hasta tocar "Enterado" o pasar el pedido a la plancha. Los navegadores solo dejan
 * sonar después de un toque en la página: mientras no lo haya, se pide.
 */
export default function AvisoPedidos({ nuevos }: { nuevos: string[] }) {
  const [vistos, setVistos] = useState<string[] | null>(null);
  const [conSonido, setConSonido] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setVistos(JSON.parse(localStorage.getItem(VISTOS) ?? "[]") as string[]);
      } catch {
        setVistos([]);
      }
      setConSonido(audio?.state === "running");
    }, 0);
    const activar = () => {
      try {
        audio ??= new AudioContext();
        void audio.resume().then(() => setConSonido(audio?.state === "running"));
      } catch {
        // Navegador sin audio: queda el aviso en pantalla.
      }
    };
    window.addEventListener("click", activar);
    return () => {
      clearTimeout(t);
      window.removeEventListener("click", activar);
    };
  }, []);

  const pendientes = vistos === null ? [] : nuevos.filter((n) => !vistos.includes(n));
  const clave = pendientes.join();
  const cuantos = pendientes.length;

  useEffect(() => {
    if (!clave) return;
    const antes = document.title;
    const aviso = `(${cuantos}) ¡Pedido nuevo!`;
    // Cada refresco del panel vuelve a poner el título de la página: se repone al segundo.
    const titular = () => {
      if (document.title !== aviso) document.title = aviso;
    };
    const avisar = () => {
      if (conSonido) sonar();
    };
    titular();
    avisar();
    const t1 = setInterval(titular, 1000);
    const t2 = setInterval(avisar, REPETIR_CADA);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
      document.title = antes;
    };
  }, [clave, cuantos, conSonido]);

  function enterado() {
    setVistos(nuevos);
    try {
      localStorage.setItem(VISTOS, JSON.stringify(nuevos));
    } catch {
      // Sin localStorage el aviso vuelve al recargar.
    }
  }

  if (vistos === null || (!cuantos && conSonido)) return null;
  return (
    <div
      role="status"
      className={`sticky top-18 z-30 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 p-3 sm:p-4 ${cuantos ? "border-tinta bg-corona text-carbon" : "border-dashed border-linea bg-superficie"}`}
    >
      {cuantos ? (
        <p className="font-display text-[28px] leading-none">{cuantos === 1 ? "¡Entró un pedido nuevo!" : `¡Hay ${cuantos} pedidos nuevos!`}</p>
      ) : (
        <p className="text-[15px] text-texto-2">El sonido está apagado. Actívalo para oír cada pedido nuevo y deja esta pestaña abierta.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {!conSonido && (
          <button type="button" className={cuantos ? "h-11 rounded-md border-2 border-carbon px-4 text-[15px] font-semibold" : claseBotonSuave}>
            Activar sonido
          </button>
        )}
        {cuantos > 0 && (
          <button type="button" onClick={enterado} className={`${claseBoton} !bg-carbon !text-corona`}>
            Enterado
          </button>
        )}
      </div>
    </div>
  );
}
