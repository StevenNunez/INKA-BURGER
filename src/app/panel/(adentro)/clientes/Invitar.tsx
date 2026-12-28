"use client";

import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { Etiqueta } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo } from "../../ui";
import { invitarDormidos } from "./acciones";

/** Un correo con descuento para quienes dejaron de pedir. Primero dice a cuántos les llega; mandar es otro toque. */
export default function Invitar({ cupones }: { cupones: string[] }) {
  const [codigo, setCodigo] = useState(cupones.includes("VUELVE2000") ? "VUELVE2000" : (cupones[0] ?? ""));
  const [cuantos, setCuantos] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ bien: boolean; texto: string } | null>(null);
  async function correr(soloContar: boolean) {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await invitarDormidos(codigo, soloContar);
      if (r.error) setAviso({ bien: false, texto: r.error });
      else if (soloContar) setCuantos(r.cuantos ?? 0);
      else {
        setCuantos(null);
        setAviso({ bien: true, texto: `✓ Salieron ${r.cuantos} correos.${r.quedan ? ` Quedan ${r.quedan}: repítelo para seguir.` : ""}` });
      }
    } catch (e) {
      setAviso({ bien: false, texto: mensajeParaPersona(e, "panel/clientes/invitar") });
    }
    setOcupado(false);
  }
  return (
    <Caja titulo="Invitar a volver" className="mt-6">
      <p className="text-[14px] text-texto-2">Un correo con descuento para los clientes en riesgo y dormidos que aceptaron publicidad. A cada persona, como mucho una vez al mes.</p>
      {cupones.length === 0 ? (
        <p className="mt-3 text-[15px]">Primero crea un código de descuento en Ofertas.</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Etiqueta texto="Con el código">
            <select
              value={codigo}
              onChange={(e) => {
                setCodigo(e.target.value);
                setCuantos(null);
              }}
              className={claseCampo}
            >
              {cupones.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Etiqueta>
          {cuantos === null ? (
            <button type="button" disabled={ocupado} onClick={() => void correr(true)} className={`${claseBotonSuave} !h-[46px]`}>
              {ocupado ? "Revisando…" : "Ver a cuántos les llega"}
            </button>
          ) : cuantos === 0 ? (
            <p className="pb-3 text-[15px]">Hoy no hay nadie a quien escribirle.</p>
          ) : (
            <button type="button" disabled={ocupado} onClick={() => window.confirm(`¿Mandar el correo a ${cuantos} ${cuantos === 1 ? "persona" : "personas"}?`) && void correr(false)} className={claseBoton}>
              {ocupado ? "Enviando…" : `Enviar a ${cuantos} ${cuantos === 1 ? "persona" : "personas"}`}
            </button>
          )}
        </div>
      )}
      {aviso && (
        <p role="status" className={`mt-3 text-[14px] font-semibold ${aviso.bien ? "text-exito" : "text-aviso"}`}>
          {aviso.texto}
        </p>
      )}
    </Caja>
  );
}
