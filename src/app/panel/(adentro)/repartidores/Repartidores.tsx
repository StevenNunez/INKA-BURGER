"use client";

import Link from "next/link";
import { useState } from "react";
import { kmTexto } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { NEGOCIO } from "@/lib/negocio";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, Cifra, claseBoton, claseBotonSuave, claseCampo, Encabezado, Vacio } from "../../ui";
import { guardarRepartidor, pagarRepartidor, responderPostulacion } from "./acciones";

export type RepartidorFila = { id: string; nombre: string; telefono: string; email: string; vehiculo: string; estado: "postulado" | "aprobado" | "rechazado"; activo: boolean; disponible: boolean };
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

export default function Repartidores({ repartidores: todos, deuda, pagado }: { repartidores: RepartidorFila[]; deuda: Despacho[]; pagado: Despacho[] }) {
  const [nuevo, setNuevo] = useState(false);
  const repartidores = todos.filter((r) => r.estado === "aprobado");
  const postulados = todos.filter((r) => r.estado === "postulado");
  const rechazados = todos.filter((r) => r.estado === "rechazado");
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
            Los activos reciben cada envío en su teléfono y se lo queda quien lo acepta primero. También puedes asignarlos a mano. Se inscriben en <b className="text-texto">inkaburger.cl/reparto</b>. Lo que gana el repartidor sale de la distancia y se cambia en{" "}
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

      {postulados.length > 0 && (
        <Caja titulo="Quieren repartir" className="mt-6 border-2 !border-destaque">
          <p className="text-[14px] text-texto-2">Van a ver la dirección y el teléfono de tus clientes: habla con cada persona y revisa sus documentos antes de aprobar.</p>
          <ul className="mt-2 divide-y divide-linea">
            {postulados.map((r) => (
              <Postulacion key={r.id} r={r} />
            ))}
          </ul>
        </Caja>
      )}

      {rechazados.length > 0 && (
        <details className="mt-4 text-[14px]">
          <summary className="min-h-11 cursor-pointer py-3 text-texto-2">Rechazados ({rechazados.length})</summary>
          <ul className="divide-y divide-linea rounded-lg border border-linea px-4">
            {rechazados.map((r) => (
              <Postulacion key={r.id} r={r} />
            ))}
          </ul>
        </details>
      )}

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
      <p className="mb-2 text-[14px] text-texto-2">
        {r.disponible && r.activo && <b className="text-exito">● Activo ahora </b>}
        {[r.telefono, r.vehiculo, r.email || "sin correo: no puede entrar a la app"].filter(Boolean).join(" · ")}
      </p>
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

function Postulacion({ r }: { r: RepartidorFila }) {
  const { pendiente, error, correr } = useAccion("panel/repartidores/postulacion");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
      <div className="min-w-0">
        <p className="font-semibold">
          {r.nombre} · {r.vehiculo}
        </p>
        <p className="text-[14px] break-words text-texto-2">
          <a href={`tel:${r.telefono}`} className="underline">
            {r.telefono}
          </a>{" "}
          · {r.email}
        </p>
        <Aviso error={error} />
      </div>
      <div className="flex gap-2">
        {r.estado === "postulado" && <button type="button" disabled={pendiente} className={`${claseBotonSuave} !h-11`} onClick={() => window.confirm(`¿Rechazar a ${r.nombre}?`) && correr(() => responderPostulacion(r.id, false))}>
          Rechazar
        </button>}
        <button type="button" disabled={pendiente} className={claseBoton} onClick={() => correr(() => responderPostulacion(r.id, true))}>
          Aprobar
        </button>
      </div>
    </li>
  );
}

function Ficha({ r, onListo }: { r?: RepartidorFila; onListo: () => void }) {
  const [f, setF] = useState({ nombre: r?.nombre ?? "", telefono: r?.telefono ?? "", email: r?.email ?? "", activo: r?.activo ?? true });
  const { pendiente, error, correr } = useAccion("panel/repartidores/guardar");
  return (
    <div className="grid items-end gap-3 sm:grid-cols-2">
      <Etiqueta texto="Nombre">
        <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={60} className={claseCampo} />
      </Etiqueta>
      <Etiqueta texto="Teléfono (opcional)">
        <input value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" maxLength={20} className={claseCampo} />
      </Etiqueta>
      <div className="sm:col-span-2">
        <Etiqueta texto="Correo (opcional)" ayuda="Con ese correo entra a inkaburger.cl/reparto y recibe los envíos en su teléfono.">
          <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={120} className={claseCampo} />
        </Etiqueta>
      </div>
      <label className="flex items-center gap-2 pb-3 text-[14px]">
        <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Activo" /> Activo
      </label>
      <button type="button" className={claseBoton} disabled={pendiente} onClick={() => correr(() => guardarRepartidor({ id: r?.id, ...f }), onListo)}>
        {pendiente ? "Guardando…" : "Guardar"}
      </button>
      <div className="sm:col-span-2">
        <Aviso error={error} />
      </div>
    </div>
  );
}
