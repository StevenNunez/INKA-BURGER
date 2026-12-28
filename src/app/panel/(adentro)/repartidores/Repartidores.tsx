"use client";

import Link from "next/link";
import { useState } from "react";
import { kmTexto } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { NEGOCIO } from "@/lib/negocio";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, Cifra, claseBoton, claseBotonSuave, claseCampo, Encabezado, Vacio } from "../../ui";
import { guardarRepartidor, pagarRepartidor } from "./acciones";

export type RepartidorFila = { id: string; nombre: string; telefono: string; activo: boolean };
export type Despacho = {
  id: string;
  numero: number;
  repartidor_id: string;
  pago_repartidor: number | null;
  costo_despacho: number;
  distancia_km: number | null;
  direccion: string | null;
  estado: string;
  creado_en: string;
  entregado_en: string | null;
  repartidor_pagado_en: string | null;
};

const suma = (l: Despacho[], k: "pago_repartidor" | "costo_despacho") => l.reduce((s, d) => s + (d[k] ?? 0), 0);
const cuando = (d: string) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

export default function Repartidores({ repartidores, deuda, pagado }: { repartidores: RepartidorFila[]; deuda: Despacho[]; pagado: Despacho[] }) {
  const [nuevo, setNuevo] = useState(false);
  const entregados = deuda.filter((d) => d.estado === "entregado");
  const todo = [...entregados, ...pagado];
  const diferencia = suma(todo, "costo_despacho") - suma(todo, "pago_repartidor");
  // Un pago cierra varios despachos con la misma hora.
  const cierres = [...Map.groupBy(pagado, (d) => `${d.repartidor_id}|${d.repartidor_pagado_en}`)].slice(0, 12);

  return (
    <div>
      <Encabezado
        antetitulo="Quién lleva los pedidos"
        titulo="Repartidores"
        bajada={
          <>
            Se asignan en cada pedido. Lo que gana el repartidor sale de la distancia y se cambia en{" "}
            <Link href="/panel/carta" className="underline underline-offset-2">
              Carta → Zonas de despacho
            </Link>
            .
          </>
        }
      >
        <button type="button" className={claseBoton} onClick={() => setNuevo(!nuevo)}>
          + Nuevo repartidor
        </button>
      </Encabezado>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Cifra etiqueta="Por pagar" valor={pesos(suma(entregados, "pago_repartidor"))} detalle={`${entregados.length} despachos entregados`} />
        <Cifra etiqueta="En la calle" valor={deuda.length - entregados.length} detalle="Asignados, sin entregar todavía" />
        <Cifra
          etiqueta="Cobrado menos pagado"
          valor={`${diferencia < 0 ? "−" : ""}${pesos(Math.abs(diferencia))}`}
          tono={diferencia < 0 ? "alerta" : "bueno"}
          detalle={diferencia < 0 ? "El local está poniendo parte del despacho" : "Lo por pagar más los últimos 30 días"}
        />
      </div>

      {nuevo && (
        <Caja titulo="Nuevo repartidor" className="mt-6">
          <Ficha onListo={() => setNuevo(false)} />
        </Caja>
      )}

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        {repartidores.length === 0 && !nuevo && <Vacio>Agrega a quienes reparten: aparecen para elegirlos en cada pedido.</Vacio>}
        {repartidores.map((r) => (
          <Cuenta key={r.id} r={r} despachos={deuda.filter((d) => d.repartidor_id === r.id)} />
        ))}
      </div>

      {cierres.length > 0 && (
        <Caja titulo="Últimos pagos" className="mt-6">
          <ul className="divide-y divide-linea text-[15px]">
            {cierres.map(([k, l]) => (
              <li key={k} className="flex justify-between gap-3 py-2">
                <span>
                  {repartidores.find((r) => r.id === l[0].repartidor_id)?.nombre ?? "—"}
                  <span className="text-texto-2">
                    {" "}
                    · {cuando(l[0].repartidor_pagado_en!)} · {l.length} {l.length === 1 ? "despacho" : "despachos"}
                  </span>
                </span>
                <b>{pesos(suma(l, "pago_repartidor"))}</b>
              </li>
            ))}
          </ul>
        </Caja>
      )}
    </div>
  );
}

function Cuenta({ r, despachos }: { r: RepartidorFila; despachos: Despacho[] }) {
  const [editar, setEditar] = useState(false);
  const { pendiente, error, hecho, correr } = useAccion("panel/repartidores/pagar");
  const listos = despachos.filter((d) => d.estado === "entregado");
  const total = suma(listos, "pago_repartidor");
  return (
    <Caja
      className={r.activo ? "" : "opacity-60"}
      titulo={r.nombre}
      accion={
        <button type="button" className={claseBotonSuave} onClick={() => setEditar(!editar)}>
          {editar ? "Cerrar" : "Editar"}
        </button>
      }
    >
      {editar && (
        <div className="despliega mb-4 border-b border-linea pb-4">
          <Ficha r={r} onListo={() => setEditar(false)} />
        </div>
      )}
      {!r.activo && <p className="mb-2 text-[14px] text-texto-2">Inactivo: no aparece para asignar.</p>}
      {despachos.length === 0 ? (
        <p className="text-[15px] text-texto-2">Sin despachos por pagar.</p>
      ) : (
        <>
          <ul className="divide-y divide-linea text-[14px]">
            {despachos.map((d) => (
              <li key={d.id} className="flex justify-between gap-3 py-2">
                <span className="min-w-0">
                  <b>#{d.numero}</b> {d.direccion}
                  <span className="block text-texto-2">
                    {d.distancia_km !== null && `${kmTexto(Number(d.distancia_km))} · `}
                    {d.estado === "entregado" ? `entregado ${cuando(d.entregado_en ?? d.creado_en)}` : "todavía no lo entrega"} · cliente pagó {pesos(d.costo_despacho)}
                  </span>
                </span>
                <b className={d.estado === "entregado" ? "" : "text-texto-2"}>{pesos(d.pago_repartidor ?? 0)}</b>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-3">
            <p>
              Se le deben <span className="font-display text-[28px] leading-none text-destaque">{pesos(total)}</span>
            </p>
            <button
              type="button"
              disabled={pendiente || !listos.length}
              className={claseBoton}
              onClick={() => window.confirm(`¿Ya le pagaste ${pesos(total)} a ${r.nombre}?`) && correr(() => pagarRepartidor(r.id, listos.map((d) => d.id)))}
            >
              Marcar pagado
            </button>
          </div>
        </>
      )}
      <Aviso error={error} hecho={hecho} textoHecho="Cuenta cerrada" />
    </Caja>
  );
}

function Ficha({ r, onListo }: { r?: RepartidorFila; onListo: () => void }) {
  const [f, setF] = useState({ nombre: r?.nombre ?? "", telefono: r?.telefono ?? "", activo: r?.activo ?? true });
  const { pendiente, error, correr } = useAccion("panel/repartidores/guardar");
  return (
    <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
      <Etiqueta texto="Nombre">
        <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={60} className={claseCampo} />
      </Etiqueta>
      <Etiqueta texto="Teléfono (opcional)">
        <input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" maxLength={20} className={claseCampo} />
      </Etiqueta>
      <label className="flex items-center gap-2 pb-3 text-[14px]">
        <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Activo" /> Activo
      </label>
      <button type="button" className={claseBoton} disabled={pendiente} onClick={() => correr(() => guardarRepartidor({ id: r?.id, ...f }), onListo)}>
        {pendiente ? "Guardando…" : "Guardar"}
      </button>
      <div className="sm:col-span-4">
        <Aviso error={error} />
      </div>
    </div>
  );
}
