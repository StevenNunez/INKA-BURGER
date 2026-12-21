"use client";

import { useEffect, useMemo, useState } from "react";
import { enlaceWhatsApp, ORDEN_SEGMENTOS, SEGMENTOS, type Cliente, type Segmento } from "@/lib/crm";
import { pesos } from "@/lib/dinero";
import { NEGOCIO } from "@/lib/negocio";
import { Aviso, Interruptor, useAccion } from "../../Controles";
import { Caja, Cifra, claseBoton, claseBotonSuave, claseCampo, Encabezado, Insignia, Vacio } from "../../ui";
import { guardarFicha, pedidosDeCliente, type PedidoDeCliente } from "./acciones";

export type ClienteFila = Cliente & { segmento: Segmento; etiquetas: string[]; nota: string; diasSinPedir: number };

const fecha = (d: string) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
const hace = (dias: number) => (dias === 0 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`);

/** CSV que abre bien en Excel (punto y coma, con BOM para las tildes). */
function descargarCsv(filas: ClienteFila[]) {
  const celda = (v: string | number | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const encabezado = ["Nombre", "Teléfono", "Correo", "Pedidos", "Gastado", "Último pedido", "Segmento", "Acepta publicidad", "Etiquetas"];
  const lineas = filas.map((c) =>
    [c.nombre, c.telefono_original, c.email, c.pedidos, c.gastado, fecha(c.ultimo), SEGMENTOS[c.segmento].nombre, c.acepta_publicidad ? "Sí" : "No", c.etiquetas.join(", ")].map(celda).join(";"),
  );
  const blob = new Blob(["\ufeff" + [encabezado.map(celda).join(";"), ...lineas].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `clientes-inka-burger.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Clientes({ clientes }: { clientes: ClienteFila[] }) {
  const [segmento, setSegmento] = useState<Segmento | null>(null);
  const [soloPermiso, setSoloPermiso] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);

  const conteo = useMemo(() => {
    const m = new Map<Segmento, number>();
    for (const c of clientes) m.set(c.segmento, (m.get(c.segmento) ?? 0) + 1);
    return m;
  }, [clientes]);
  const conPermiso = clientes.filter((c) => c.acepta_publicidad).length;
  const gastado = clientes.reduce((s, c) => s + c.gastado, 0);
  const pedidos = clientes.reduce((s, c) => s + c.pedidos, 0);
  const recurrentes = clientes.filter((c) => c.pedidos >= 2).length;

  const q = buscar.trim().toLowerCase();
  const lista = clientes.filter(
    (c) =>
      (!segmento || c.segmento === segmento) &&
      (!soloPermiso || c.acepta_publicidad) &&
      (!q || c.nombre.toLowerCase().includes(q) || c.telefono.includes(q.replace(/\D/g, "") || "~") || c.email?.toLowerCase().includes(q) || c.etiquetas.some((e) => e.toLowerCase().includes(q))),
  );

  return (
    <div>
      <Encabezado
        antetitulo="CRM"
        titulo="Clientes"
        bajada="Cada persona que pagó un pedido queda aquí, agrupada por su teléfono. Los segmentos se calculan solos según cuánto y cuándo compran. Solo escríbeles con publicidad a quienes marcaron el permiso al pagar."
      >
        <button type="button" className={claseBotonSuave} disabled={!lista.length} onClick={() => descargarCsv(lista)}>
          ⬇ Exportar {lista.length !== clientes.length ? `${lista.length} filtrados` : "todos"} (Excel)
        </button>
      </Encabezado>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Cifra etiqueta="Clientes" valor={clientes.length} detalle={`${pedidos} pedidos pagados`} />
        <Cifra etiqueta="Vuelven a pedir" valor={clientes.length ? `${Math.round((recurrentes / clientes.length) * 100)}%` : "—"} detalle={`${recurrentes} con 2 pedidos o más`} />
        <Cifra etiqueta="Gasto promedio" valor={clientes.length ? pesos(Math.round(gastado / clientes.length)) : "—"} detalle="Por cliente, en total" />
        <Cifra etiqueta="Aceptan publicidad" valor={conPermiso} tono={conPermiso ? "bueno" : "normal"} detalle="Tu audiencia para ofertas" />
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 lg:grid-cols-6">
        {ORDEN_SEGMENTOS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={segmento === s}
            onClick={() => setSegmento(segmento === s ? null : s)}
            title={`${SEGMENTOS[s].descripcion} ${SEGMENTOS[s].sugerencia}`}
            className={`min-w-0 rounded-lg border p-2.5 text-left transition-[border-color,transform] sm:p-3 hover:-translate-y-0.5 ${segmento === s ? "border-destaque bg-corona/15" : "border-linea bg-superficie"}`}
          >
            <Insignia clase={SEGMENTOS[s].clase}>{SEGMENTOS[s].nombre}</Insignia>
            <p className="mt-2 font-display text-[32px] leading-none">{conteo.get(s) ?? 0}</p>
          </button>
        ))}
      </div>
      {segmento && (
        <p key={segmento} className="despliega mt-3 rounded-md border border-linea bg-superficie px-4 py-3 text-[14px]">
          <b>{SEGMENTOS[segmento].nombre}:</b> {SEGMENTOS[segmento].descripcion} <span className="text-destaque">Idea: {SEGMENTOS[segmento].sugerencia}</span>
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por nombre, teléfono, correo o etiqueta" className={`${claseCampo} max-w-md`} aria-label="Buscar cliente" />
        <label className="flex items-center gap-2 text-[14px]">
          <Interruptor activo={soloPermiso} onCambiar={setSoloPermiso} etiqueta="Solo con permiso de publicidad" /> Solo con permiso de publicidad
        </label>
        {(segmento || soloPermiso || q) && (
          <button
            type="button"
            className="text-[14px] text-texto-2 underline"
            onClick={() => {
              setSegmento(null);
              setSoloPermiso(false);
              setBuscar("");
            }}
          >
            Quitar filtros
          </button>
        )}
      </div>

      <div className="mt-4 space-y-2">
        {lista.length === 0 && <Vacio>{clientes.length ? "Nadie con esos filtros." : "Todavía no hay clientes. Aparecen solos cuando se paga el primer pedido."}</Vacio>}
        {lista.map((c) => (
          <FilaCliente key={c.telefono} c={c} abierto={abierto === c.telefono} onAbrir={() => setAbierto(abierto === c.telefono ? null : c.telefono)} />
        ))}
      </div>
    </div>
  );
}

function FilaCliente({ c, abierto, onAbrir }: { c: ClienteFila; abierto: boolean; onAbrir: () => void }) {
  const saludo = `¡Hola ${c.nombre.split(" ")[0]}! Te escribimos de Inka Burger 🍔`;
  return (
    <div className={`rounded-lg border bg-superficie transition-colors ${abierto ? "border-destaque/60" : "border-linea"}`}>
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className="grid w-full items-center gap-3 p-3 text-left sm:grid-cols-[1.5fr_1fr_1fr_auto]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {c.nombre}
            <Insignia clase={SEGMENTOS[c.segmento].clase}>{SEGMENTOS[c.segmento].nombre}</Insignia>
            {c.acepta_publicidad && <Insignia clase="bg-lechuga/20 text-exito">✓ Publicidad</Insignia>}
            {c.es_demo && <Insignia>Demo</Insignia>}
          </p>
          <p className="truncate text-[13px] text-texto-2">
            {c.telefono_original}
            {c.email ? ` · ${c.email}` : ""}
            {c.etiquetas.length ? ` · ${c.etiquetas.join(", ")}` : ""}
          </p>
        </div>
        <p className="text-[14px]">
          <b>{c.pedidos}</b> pedido{c.pedidos === 1 ? "" : "s"} · {pesos(c.gastado)}
        </p>
        <p className="text-[14px] text-texto-2">Último {hace(c.diasSinPedir)}</p>
        <span className={`text-texto-2 transition-transform duration-300 ${abierto ? "rotate-180" : ""}`} aria-hidden="true">
          ▾
        </span>
      </button>
      {abierto && (
        <div className="despliega border-t border-linea p-4">
          <Ficha c={c} saludo={saludo} />
        </div>
      )}
    </div>
  );
}

function Ficha({ c, saludo }: { c: ClienteFila; saludo: string }) {
  const [pedidos, setPedidos] = useState<PedidoDeCliente[] | null>(null);
  const [errorPedidos, setErrorPedidos] = useState("");
  const [etiquetas, setEtiquetas] = useState(c.etiquetas);
  const [nueva, setNueva] = useState("");
  const [nota, setNota] = useState(c.nota);
  const { pendiente, error, hecho, correr } = useAccion("panel/clientes/ficha");

  useEffect(() => {
    let vivo = true;
    pedidosDeCliente(c.telefono)
      .then((r) => {
        if (!vivo) return;
        if (r.error) setErrorPedidos(r.error);
        else setPedidos(r.pedidos ?? []);
      })
      .catch(() => vivo && setErrorPedidos("No se pudieron leer sus pedidos."));
    return () => {
      vivo = false;
    };
  }, [c.telefono]);

  const favoritos = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of pedidos ?? []) for (const i of p.items) m.set(i.nombre, (m.get(i.nombre) ?? 0) + i.cantidad);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [pedidos]);

  const agregar = () => {
    const e = nueva.trim();
    if (e && !etiquetas.includes(e)) setEtiquetas([...etiquetas, e]);
    setNueva("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-md bg-fondo p-3">
            <p className="text-[11px] tracking-[0.1em] text-texto-2 uppercase">Ticket promedio</p>
            <p className="font-display text-[24px] leading-none">{pesos(Math.round(c.gastado / Math.max(1, c.pedidos)))}</p>
          </div>
          <div className="rounded-md bg-fondo p-3">
            <p className="text-[11px] tracking-[0.1em] text-texto-2 uppercase">Cliente desde</p>
            <p className="font-display text-[22px] leading-none">{fecha(c.primero)}</p>
          </div>
          <div className="rounded-md bg-fondo p-3">
            <p className="text-[11px] tracking-[0.1em] text-texto-2 uppercase">Último pedido</p>
            <p className="font-display text-[22px] leading-none">{fecha(c.ultimo)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <a href={enlaceWhatsApp(c.telefono_original, saludo)} target="_blank" rel="noopener noreferrer" className={`${claseBoton} bg-lechuga`}>
            WhatsApp
          </a>
          <a href={`tel:${c.telefono_original}`} className={claseBotonSuave}>
            Llamar
          </a>
          {c.email && (
            <a href={`mailto:${c.email}`} className={claseBotonSuave}>
              Correo
            </a>
          )}
        </div>
        {!c.acepta_publicidad && <p className="text-[13px] text-texto-2">No dio permiso de publicidad: escríbele solo por algo de su pedido.</p>}

        <div>
          <p className="mb-2 text-[13px] font-semibold">Etiquetas</p>
          <div className="flex flex-wrap items-center gap-2">
            {etiquetas.map((e) => (
              <span key={e} className="despliega inline-flex items-center gap-1 rounded-full bg-superficie-2 px-3 py-1 text-[13px]">
                {e}
                <button type="button" onClick={() => setEtiquetas(etiquetas.filter((x) => x !== e))} className="text-texto-2 hover:text-aviso" aria-label={`Quitar ${e}`}>
                  ✕
                </button>
              </span>
            ))}
            <input
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  agregar();
                }
              }}
              onBlur={agregar}
              placeholder="+ etiqueta (Enter)"
              maxLength={30}
              className="h-8 w-40 rounded-full border border-linea bg-fondo px-3 text-[13px] focus:border-destaque focus:outline-none"
            />
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-[13px] font-semibold">Nota interna</span>
          <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={1000} placeholder="Ej.: siempre pide sin cebolla, cumpleaños en marzo…" className={claseCampo} />
        </label>
        <div className="flex items-center gap-3">
          <button type="button" className={claseBoton} disabled={pendiente} onClick={() => correr(() => guardarFicha({ telefono: c.telefono, etiquetas, nota }))}>
            {pendiente ? "Guardando…" : "Guardar ficha"}
          </button>
          <Aviso error={error} hecho={hecho} />
        </div>
      </div>

      <Caja titulo="Sus pedidos">
        {errorPedidos && <p className="text-[14px] text-aviso">{errorPedidos}</p>}
        {!pedidos && !errorPedidos && (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded bg-fondo" />
            ))}
          </div>
        )}
        {pedidos && (
          <div className="despliega space-y-4">
            {favoritos.length > 0 && (
              <p className="text-[14px]">
                <span className="text-texto-2">Lo que más pide: </span>
                {favoritos.map(([n, k]) => `${n} (${k})`).join(", ")}
              </p>
            )}
            <ul className="divide-y divide-linea text-[14px]">
              {pedidos.map((p) => (
                <li key={p.numero} className="flex justify-between gap-3 py-2">
                  <span>
                    <b>#{p.numero}</b> · {fecha(p.creado_en)} · {p.entrega === "delivery" ? "Delivery" : "Retiro"}
                    <span className="block text-texto-2">{p.items.map((i) => `${i.cantidad} × ${i.nombre}`).join(", ")}</span>
                  </span>
                  <span className="font-semibold whitespace-nowrap">{pesos(p.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Caja>
    </div>
  );
}
