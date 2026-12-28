"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { activarAvisos, apagarAvisos, appInstalada, estadoAvisos, instalar, ponerAlDia, sePuedeInstalar, suscribirInstalar, type EstadoAvisos } from "@/lib/app";
import { mensajeParaPersona, reportarError } from "@/lib/errores";

const BOTON = "boton-duro flex min-h-12 w-full items-center justify-center border-2 border-tinta bg-corona px-5 font-display text-[23px] tracking-[0.04em] text-carbon";

function Compartir() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-0.5 inline h-5 w-5 align-[-4px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2" />
    </svg>
  );
}

/**
 * La invitación a recibir avisos del pedido e instalar la app. Va en el seguimiento, recién pagado
 * (cuando a la persona le sirve), y en Mis pedidos. Dice lo que corresponde a cada teléfono.
 * `pedido` permite activarlos sin tener cuenta.
 */
export default function Avisos({ pedidoId, token, conCuenta, reparto = false }: { pedidoId?: string; token?: string; conCuenta: boolean; reparto?: boolean }) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const [instalada, setInstalada] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const instalable = useSyncExternalStore(suscribirInstalar, sePuedeInstalar, () => false);
  const pedido = pedidoId ? { id: pedidoId, t: token } : undefined;

  useEffect(() => {
    let vigente = true;
    void (async () => {
      const e = await estadoAvisos();
      if (!vigente) return;
      setInstalada(appInstalada());
      setEstado(e);
      if (e === "activo") await ponerAlDia(pedidoId ? { id: pedidoId, t: token } : undefined);
    })().catch((e) => reportarError("avisos/estado", e));
    return () => {
      vigente = false;
    };
  }, [pedidoId, token, conCuenta]);

  // Llegó un aviso con la página abierta: se muestra el estado nuevo sin esperar.
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const alAviso = (e: MessageEvent) => e.data?.tipo === "aviso" && router.refresh();
    sw.addEventListener("message", alAviso);
    return () => sw.removeEventListener("message", alAviso);
  }, [router]);

  async function hacer(que: () => Promise<EstadoAvisos>) {
    setOcupado(true);
    setError("");
    try {
      setEstado(await que());
    } catch (e) {
      setError(mensajeParaPersona(e, "avisos/cambiar"));
    }
    setOcupado(false);
  }

  if (!estado || (estado === "no" && !instalable)) return null;

  return (
    <section aria-label="Avisos en el teléfono" className="despliega mt-8 rounded-lg border-2 border-linea bg-superficie p-5">
      {estado === "activo" ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="font-semibold text-exito">{reparto ? "✓ Los envíos nuevos suenan en este teléfono." : "✓ Te avisamos en este teléfono cuando tu pedido avance."}</p>
          <button type="button" disabled={ocupado} onClick={() => hacer(async () => (await apagarAvisos(), "apagado"))} className="min-h-11 text-[14px] text-texto-2 underline underline-offset-4 hover:text-texto">
            Apagar avisos
          </button>
        </div>
      ) : (
        <>
          <h2 className="font-display text-[30px] leading-none">{estado === "no" ? "Lleva Inka en tu teléfono" : reparto ? "Que suene cada envío" : "¿Te avisamos cuando esté listo?"}</h2>
          {estado === "apagado" && (
            <>
              <p className="mt-2 text-[15px] text-texto-2">{reparto ? "Activa los avisos: sin ellos tendrías que estar mirando esta página, y otra persona aceptaría primero." : "Te llega una notificación cuando entra a la plancha, cuando está listo y cuando va en camino."}</p>
              <button type="button" disabled={ocupado} onClick={() => hacer(() => activarAvisos(pedido))} className={`${BOTON} mt-4`}>
                {ocupado ? "Activando…" : "Activar avisos"}
              </button>
            </>
          )}
          {estado === "bloqueado" && (
            <p className="mt-2 text-[15px] text-texto-2">
              Los avisos están bloqueados para Inka Burger. Permítelos en los ajustes de tu teléfono o navegador, en Notificaciones, y vuelve a esta página.
            </p>
          )}
          {estado === "otro-navegador" && (
            <p className="mt-2 text-[15px] text-texto-2">
              Estás viendo la página dentro de otra app, y desde aquí no podemos avisarte. Toca <b className="text-texto">⋯</b> arriba y elige <b className="text-texto">Abrir en el navegador</b>.
            </p>
          )}
          {estado === "instalar-ios" && (
            <>
              <p className="mt-2 text-[15px] text-texto-2">En iPhone los avisos llegan con la app de Inka Burger. Es gratis y se agrega en un minuto:</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] marker:font-bold">
                {!conCuenta && (
                  <li>
                    <b>Crea tu cuenta</b> aquí abajo, para encontrar este pedido en la app.
                  </li>
                )}
                <li>
                  Toca <b>Compartir</b>
                  <Compartir /> en tu navegador y elige <b>Agregar a inicio</b>.
                </li>
                <li>
                  Abre Inka Burger desde el ícono nuevo, <b>entra con tu mismo correo</b> y toca <b>Activar avisos</b>.
                </li>
              </ol>
            </>
          )}
        </>
      )}
      {!instalada && instalable && (
        <button type="button" onClick={() => void instalar()} className="mt-3 flex min-h-12 w-full items-center justify-center rounded-md border-2 border-linea px-4 font-semibold hover:border-destaque">
          Instalar la app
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
