"use client";

import { useEffect, useRef, useState } from "react";
import { activarAvisos, estadoAvisos, type EstadoAvisos } from "@/lib/app";
import { mensajeParaPersona, reportarError } from "@/lib/errores";
import { tomarImpresion } from "./acciones";
import { Interruptor } from "./Controles";
import Refrescar from "./Refrescar";
import { claseBotonSuave } from "./ui";

const CLAVE = "inka:panel:imprime";
const CLAVE_AVISOS = "inka:panel:avisos";
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Carga la hoja en un marco escondido y la manda a la impresora. Falla si no alcanzó a cargar. */
async function imprimir(id: string) {
  const marco = document.createElement("iframe");
  marco.title = "Impresión";
  marco.setAttribute("aria-hidden", "true");
  // Con display:none el navegador imprime en blanco: se deja fuera de la vista.
  marco.style.cssText = "position:fixed;left:-9999px;top:0;width:80mm;height:200mm;border:0;opacity:0";
  try {
    const cargo = new Promise<void>((bien, mal) => {
      marco.onload = () => bien();
      setTimeout(() => mal(new Error("La hoja no cargó a tiempo")), 20_000);
    });
    marco.src = `/panel/imprimir/${id}`;
    document.body.append(marco);
    await cargo;
    const w = marco.contentWindow;
    // La hoja se mide un instante después de cargar, para que el papel se corte donde termina.
    for (let i = 0; i < 40 && !w?.document.querySelector("[data-medida]"); i++) await espera(150);
    if (!w?.document.querySelector("[data-medida]")) throw new Error("La hoja llegó vacía");
    w.focus();
    w.print();
    await espera(1500);
  } finally {
    marco.remove();
  }
}

/**
 * Este equipo como estación del local: imprime solo cada pedido apenas hay que prepararlo, y puede recibir
 * los avisos en el teléfono. Se enciende por equipo, porque la impresora está en uno solo.
 */
export default function Estacion({ porImprimir }: { porImprimir: string[] }) {
  const [imprime, setImprime] = useState<boolean | null>(null);
  const [avisos, setAvisos] = useState<EstadoAvisos | null>(null);
  const [error, setError] = useState("");
  const ocupada = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => {
      let guardado = false;
      let conAvisos = false;
      try {
        guardado = localStorage.getItem(CLAVE) === "si";
        conAvisos = localStorage.getItem(CLAVE_AVISOS) === "si";
      } catch {
        // Sin localStorage hay que encenderla en cada visita.
      }
      setImprime(guardado);
      // Un teléfono con avisos de cliente todavía no recibe los del equipo.
      void estadoAvisos().then((e) => setAvisos(e === "activo" && !conAvisos ? "apagado" : e), () => setAvisos("no"));
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // La pantalla del computador del local no se apaga mientras imprime.
  useEffect(() => {
    if (!imprime || !navigator.wakeLock) return;
    let seguro: WakeLockSentinel | null = null;
    const pedir = () => {
      if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((s) => (seguro = s), () => {});
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      void seguro?.release();
    };
  }, [imprime]);

  // La lista llega nueva en cada refresco: lo que entró mientras se imprimía otro sale en la vuelta siguiente.
  useEffect(() => {
    if (!imprime || !porImprimir.length || ocupada.current) return;
    ocupada.current = true;
    void (async () => {
      for (const id of porImprimir) {
        let mio = false;
        try {
          mio = (await tomarImpresion(id)).mio;
          if (mio) await imprimir(id);
          setError("");
        } catch (e) {
          reportarError("panel/estacion", e);
          setError("Un pedido no alcanzó a imprimirse. Se vuelve a intentar solo; si sigue, usa «Imprimir» en su tarjeta.");
          if (mio) await tomarImpresion(id, true).catch(() => {});
        }
      }
      ocupada.current = false;
    })();
  }, [imprime, porImprimir]);

  function encender(v: boolean) {
    setImprime(v);
    try {
      localStorage.setItem(CLAVE, v ? "si" : "no");
    } catch {
      // Queda encendida hasta cerrar la página.
    }
  }

  async function avisarme() {
    try {
      const e = await activarAvisos(undefined, true);
      if (e === "activo") localStorage.setItem(CLAVE_AVISOS, "si");
      setAvisos(e);
    } catch (e) {
      setError(mensajeParaPersona(e, "panel/avisos"));
    }
  }

  return (
    <section aria-label="Este equipo" className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-linea bg-superficie px-4 py-3 text-[14px]">
      <Refrescar segundos={imprime ? 8 : 20} />
      <div className="flex items-center gap-3">
        <Interruptor activo={!!imprime} disabled={imprime === null} onCambiar={encender} etiqueta="Imprimir solo en este equipo" />
        <span>
          <b>Imprimir solo en este equipo</b>
          <span className="block text-[13px] text-texto-2">{imprime ? "Encendido: cada pedido sale por la impresora apenas hay que prepararlo." : "Enciéndelo en el computador que tiene la impresora."}</span>
        </span>
      </div>
      {avisos === "activo" && <span className="text-exito">✓ Los pedidos nuevos suenan en este equipo aunque cierres el panel</span>}
      {avisos === "apagado" && (
        <button type="button" onClick={() => void avisarme()} className={claseBotonSuave}>
          Avisarme los pedidos en este equipo
        </button>
      )}
      {avisos === "bloqueado" && <span className="text-texto-2">Los avisos están bloqueados en este navegador. Permítelos en sus ajustes.</span>}
      {avisos === "instalar-ios" && <span className="text-texto-2">En iPhone, agrega el panel a la pantalla de inicio para recibir los avisos.</span>}
      {error && (
        <p role="alert" className="w-full font-semibold text-aviso">
          {error}
        </p>
      )}
    </section>
  );
}
