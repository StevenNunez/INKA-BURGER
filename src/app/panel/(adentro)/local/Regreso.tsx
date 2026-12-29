"use client";

import Link from "next/link";
import { useState } from "react";
import type { Regreso as Datos } from "@/lib/local";
import type { Aviso as Que, ModoSitio, ResumenLista } from "@/lib/regreso";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo } from "../../ui";
import { avisarInteresados, guardarRegreso } from "./acciones";

const QUE_SE_VE: Record<ModoSitio, string> = {
  normal: "Apagado: el sitio muestra la carta y vende como siempre.",
  volvemos: "Encendido: el público ve el anuncio con la cuenta regresiva, sin precios ni carrito.",
  preventa: "Encendido: el público ya puede hacer pedidos anticipados.",
};

/** «Volvemos pronto»: el anuncio del regreso, la preventa y la lista de quienes quieren saber. */
export default function Regreso({ regreso, modo, lista, hoy }: { regreso: Datos | null; modo: ModoSitio; lista: ResumenLista; hoy: string }) {
  const [r, setR] = useState<Datos>(regreso ?? { activo: false, fecha: "2027-01-20", preventa: true, porcentaje: 20, obsequio: "Un obsequio de la casa" });
  const [enviado, setEnviado] = useState("");
  const guardar = useAccion("panel/regreso");
  const avisar = useAccion("panel/regreso/avisar");
  const pon = (cambio: Partial<Datos>) => setR((x) => ({ ...x, ...cambio }));
  const mandar = (que: Que, cuantos: number) => {
    if (!window.confirm(`Se les va a escribir a ${Math.min(40, cuantos)} personas. ¿Mandar?`)) return;
    setEnviado("");
    avisar.correr(async () => {
      const x = await avisarInteresados(que);
      setEnviado(x.aviso ?? "");
      return x;
    });
  };
  const faltan = { preventa: lista.total - lista.preventa, apertura: lista.total - lista.apertura };

  return (
    <Caja titulo="Volvemos pronto" accion={
        <span className="flex items-center gap-3 text-[15px] font-semibold">
          {r.activo ? "Encendido" : "Apagado"}
          <Interruptor activo={r.activo} onCambiar={(activo) => pon({ activo })} etiqueta="Anunciar el regreso" />
        </span>
      } className="mb-8">
      <p className="text-[15px] font-semibold">{QUE_SE_VE[modo]}</p>
      {regreso?.activo && regreso.preventa && modo === "volvemos" && (
        <p className="mt-1 text-[14px] text-aviso">La preventa está anunciada, pero todavía no se puede comprar: falta conectar Mercado Pago o encender la transferencia. Al hacerlo se abre sola, con los precios que tenga la carta.</p>
      )}
      {regreso?.activo && regreso.fecha <= hoy && <p className="mt-1 text-[14px] text-aviso">Llegó la fecha. Para abrir, apaga este interruptor y guarda.</p>}
      {r.activo !== (regreso?.activo ?? false) && <p className="mt-1 text-[14px] font-semibold text-aviso">{r.activo ? "Falta guardar para que el público vea el anuncio." : "Falta guardar para abrir el sitio."}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_2fr] lg:items-end">
        <Etiqueta texto="Volvemos el">
          <input type="date" required min={hoy} value={r.fecha} onChange={(e) => pon({ fecha: e.target.value })} className={claseCampo} />
        </Etiqueta>
        <span className="flex h-11 items-center gap-3 text-[15px] font-semibold">
          <Interruptor activo={r.preventa} onCambiar={(preventa) => pon({ preventa })} etiqueta="Pedidos anticipados" />
          Pedidos anticipados
        </span>
        <Etiqueta texto="Descuento (%)">
          <input type="number" min={1} max={90} value={r.porcentaje || ""} onChange={(e) => pon({ porcentaje: Number(e.target.value) })} disabled={!r.preventa} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Obsequio de cada pedido anticipado">
          <input value={r.obsequio} maxLength={80} onChange={(e) => pon({ obsequio: e.target.value })} disabled={!r.preventa} className={claseCampo} />
        </Etiqueta>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={guardar.pendiente} onClick={() => guardar.correr(() => guardarRegreso(r))} className={claseBoton}>
          {guardar.pendiente ? "Guardando…" : "Guardar anuncio"}
        </button>
        <Link href="/vista-previa" className={claseBotonSuave}>
          Ver el sitio completo
        </Link>
        <span role="status">
          <Aviso error={guardar.error} hecho={guardar.hecho} textoHecho={r.activo ? "Guardado: el anuncio ya se ve en el sitio" : "Guardado, pero el anuncio está apagado: el sitio muestra la carta con precios"} />
        </span>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-linea pt-4 text-[15px]">
        <p className="mr-auto">
          <b className="text-destaque">{lista.total}</b> {lista.total === 1 ? "persona dejó" : "personas dejaron"} su correo.
        </p>
        <button type="button" disabled={avisar.pendiente || !faltan.preventa || modo !== "preventa"} onClick={() => mandar("preventa", faltan.preventa)} className={claseBotonSuave}>
          Avisar que abrió la preventa ({faltan.preventa})
        </button>
        <button type="button" disabled={avisar.pendiente || !faltan.apertura || modo !== "normal"} onClick={() => mandar("apertura", faltan.apertura)} className={claseBotonSuave}>
          Avisar que ya abrimos ({faltan.apertura})
        </button>
        {(avisar.error || enviado) && (
          <p role="status" className={`w-full text-[14px] font-semibold ${avisar.error ? "text-aviso" : "text-exito"}`}>
            {avisar.error || enviado}
          </p>
        )}
      </div>
    </Caja>
  );
}
