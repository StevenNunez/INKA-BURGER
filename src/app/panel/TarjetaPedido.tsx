"use client";

import { useState, useTransition, ViewTransition } from "react";
import { agrupar } from "@/lib/lineas";
import { bolsasDe, direccionCompleta, enlaceMapa, kmTexto, paraQuien } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { mensajeParaPersona } from "@/lib/errores";
import { NEGOCIO } from "@/lib/negocio";
import { NOMBRE_ESTADO, PAGO_SIMULADO, type EstadoPedido } from "@/lib/tipos";
import { asignarRepartidor, cambiarEstado, ofrecerEnvio, ponerBolsas } from "./acciones";

export type PedidoPanel = {
  id: string;
  numero: number;
  nombre: string;
  apodo: string | null;
  telefono: string;
  email: string | null;
  entrega: "delivery" | "retiro";
  direccion: string | null;
  direccion_detalle: string | null;
  lat: number | null;
  lon: number | null;
  distancia_km: number | null;
  direccion_por_revisar: boolean;
  cuando: "ahora" | "agendado";
  agendado_para: string | null;
  notas: string | null;
  total: number;
  costo_despacho: number;
  estado: EstadoPedido;
  creado_en: string;
  es_demo: boolean;
  mp_preference_id: string | null;
  medio_pago: "mercadopago" | "transferencia";
  bolsas: number | null;
  impreso_en: string | null;
  repartidor_id: string | null;
  ofrecido_en: string | null;
  pago_repartidor: number | null;
  repartidor_pagado_en: string | null;
  obsequio: string | null;
  pedido_items: {
    nombre: string;
    cantidad: number;
    nota: string | null;
    tipo: string;
    para: string | null;
  }[];
  salsas: { nombre: string } | null;
};

const hora = (d: string) =>
  new Intl.DateTimeFormat("es-CL", {
    timeZone: NEGOCIO.zonaHoraria,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
const dia = (d: string) =>
  new Intl.DateTimeFormat("es-CL", {
    timeZone: NEGOCIO.zonaHoraria,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(d));

const COLOR: Record<EstadoPedido, string> = {
  pendiente_pago: "bg-linea text-texto-2",
  pagado: "bg-corona text-carbon",
  en_preparacion: "bg-pan text-carbon",
  listo: "bg-lechuga text-carbon",
  en_camino: "bg-papel text-contorno",
  entregado: "bg-superficie-2 text-texto-2",
  cancelado: "bg-tomate text-white",
};

function siguientes(p: PedidoPanel): { estado: EstadoPedido; texto: string; principal?: boolean }[] {
  switch (p.estado) {
    case "pagado":
      return [{ estado: "en_preparacion", texto: "A la plancha", principal: true }];
    case "en_preparacion":
      return p.entrega === "delivery" ? [{ estado: "en_camino", texto: "Salió el delivery", principal: true }] : [{ estado: "listo", texto: "Listo para retirar", principal: true }];
    case "listo":
      return [{ estado: "entregado", texto: "Lo retiraron", principal: true }];
    case "en_camino":
      return [{ estado: "entregado", texto: "Entregado", principal: true }];
    default:
      return [];
  }
}

export type RepartidorOpcion = { id: string; nombre: string; disponible: boolean };

export default function TarjetaPedido({ p, repartidores = [] }: { p: PedidoPanel; repartidores?: RepartidorOpcion[] }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const hacer = (que: () => Promise<{ error?: string; aviso?: string }>) =>
    iniciar(async () => {
      setError("");
      try {
        const r = await que();
        if (r.error) setError(r.error);
        setAviso(r.aviso ?? "");
      } catch (e) {
        setError(mensajeParaPersona(e, "panel/mover"));
      }
    });
  const mover = (estado: EstadoPedido) => hacer(() => cambiarEstado(p.id, estado));
  const { productos, salsas: extras } = agrupar(p.pedido_items);
  const enMarcha = !["pendiente_pago", "cancelado"].includes(p.estado);
  const puedeCancelar = ["pendiente_pago", "pagado", "en_preparacion"].includes(p.estado);

  return (
    // Mismo nombre en cualquier columna: al cambiar de estado la tarjeta viaja a su nueva columna.
    <ViewTransition name={`pedido-${p.id}`} share="viaja" enter="sube" exit="baja" default="none">
      <article className={`rounded-lg border border-linea bg-superficie p-4 transition-opacity ${pendiente ? "opacity-60" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-[30px] leading-none">
              #{p.numero} <span className="text-texto/90">{paraQuien(p)}</span>
            </p>
            <p className="mt-1 text-[14px] text-texto-2">
              {p.apodo && <>{p.nombre} · </>}
              <a href={`tel:${p.telefono}`} className="underline hover:text-texto">
                {p.telefono}
              </a>{" "}
              · pedido {hora(p.creado_en)}
              {p.es_demo ? " · demo" : ""}
              {p.medio_pago === "transferencia" ? " · transferencia" : ""}
              {p.mp_preference_id === PAGO_SIMULADO && <b className="text-aviso"> · compra de prueba</b>}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${COLOR[p.estado]}`}>{NOMBRE_ESTADO[p.estado]}</span>
        </div>

        <p className={`mt-3 inline-block rounded-md px-2 py-1 text-[14px] font-bold ${p.cuando === "agendado" ? "bg-contorno text-corona" : "bg-fondo text-texto"}`}>
          {p.cuando === "agendado" && p.agendado_para ? `Agendado: ${dia(p.agendado_para)} ${hora(p.agendado_para)}` : "Lo antes posible"}
          {p.entrega === "retiro" && " · Retiro"}
        </p>
        {p.entrega === "delivery" && (
          <p className="mt-2 text-[15px]">
            📍{" "}
            {p.lat !== null && p.lon !== null ? (
              <a href={enlaceMapa({ lat: p.lat, lon: p.lon })} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-destaque">
                {direccionCompleta(p)}
              </a>
            ) : (
              direccionCompleta(p)
            )}
            {p.distancia_km !== null && <span className="text-texto-2"> · {kmTexto(p.distancia_km)}</span>}
          </p>
        )}
        {p.direccion_por_revisar && <p className="mt-2 text-[14px] font-semibold text-aviso">El punto del mapa no calza con la calle escrita. Llama al cliente antes de despachar.</p>}

        <ul className="mt-3 space-y-1 border-t border-dashed border-linea pt-3 text-[15px]">
          {productos.map((i, n) => (
            <li key={n}>
              <b className="text-destaque">{i.cantidad}×</b> {i.nombre}
              {i.agregados.map((a, m) => (
                <span key={m} className="block pl-6 font-semibold">
                  + {a.cantidad} {a.nombre}
                </span>
              ))}
              {i.nota && <span className="block pl-6 text-[14px] text-aviso">→ {i.nota}</span>}
            </li>
          ))}
          <li className="text-texto-2">Salsa de regalo: {p.salsas?.nombre ?? "—"}</li>
          {p.obsequio && <li className="font-semibold text-exito">🎁 Preventa: {p.obsequio}</li>}
          {extras.map((i, n) => (
            <li key={`x${n}`} className="text-texto-2">
              + {i.cantidad} × {i.nombre}
            </li>
          ))}
        </ul>
        {p.notas && <p className="mt-2 rounded-md bg-fondo p-2 text-[14px]">💬 {p.notas}</p>}

        {enMarcha && p.entrega === "delivery" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-linea pt-3 text-[14px]">
            <select
              aria-label="Quién lo lleva"
              value={p.repartidor_id ?? ""}
              disabled={pendiente || !!p.repartidor_pagado_en}
              onChange={(e) => hacer(() => asignarRepartidor(p.id, e.target.value || null))}
              className="h-10 min-w-0 flex-1 rounded-md border border-linea bg-fondo px-2 text-[15px] text-texto"
            >
              <option value="">🛵 ¿Quién lo lleva?</option>
              {repartidores.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                  {r.disponible ? " · activo" : ""}
                </option>
              ))}
              {p.repartidor_id && !repartidores.some((r) => r.id === p.repartidor_id) && <option value={p.repartidor_id}>Repartidor inactivo</option>}
            </select>
            <select aria-label="Cuántas bolsas" value={bolsasDe(p)} disabled={pendiente} onChange={(e) => hacer(() => ponerBolsas(p.id, Number(e.target.value)))} className="h-10 rounded-md border border-linea bg-fondo px-2 text-[15px] text-texto">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "bolsa" : "bolsas"}
                </option>
              ))}
            </select>
            {!p.repartidor_id && ["en_preparacion", "listo"].includes(p.estado) && (
              <p className="flex w-full flex-wrap items-center justify-between gap-2 text-texto-2">
                <span>{!repartidores.some((r) => r.disponible) ? "No hay repartidores activos ahora." : p.ofrecido_en ? "Ofrecido a los repartidores activos." : "Todavía no se ofrece."}</span>
                <button type="button" disabled={pendiente} onClick={() => hacer(() => ofrecerEnvio(p.id))} className="min-h-10 font-semibold text-destaque underline underline-offset-4 disabled:opacity-50">
                  {p.ofrecido_en ? "Ofrecer de nuevo" : "Ofrecer"}
                </button>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <p className="mr-auto font-display text-[24px] leading-none">{pesos(p.total)}</p>
          {puedeCancelar && (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => {
                if (window.confirm(`¿Cancelar el pedido #${p.numero}? ${p.estado === "pendiente_pago" ? "" : `Se le devuelven los ${pesos(p.total)} al cliente.`}`)) mover("cancelado");
              }}
              className="h-11 rounded-md border border-linea px-3 text-[14px] text-texto-2 hover:border-aviso hover:text-aviso"
            >
              Cancelar
            </button>
          )}
          {enMarcha && (
            <a href={`/panel/imprimir/${p.id}`} target="_blank" className="flex h-11 items-center rounded-md border border-linea px-3 text-[14px] text-texto-2 hover:border-texto-2 hover:text-texto">
              {p.impreso_en ? "Reimprimir" : "Imprimir"}
            </a>
          )}
          {siguientes(p).map((s) => (
            <button
              key={s.estado}
              type="button"
              disabled={pendiente}
              onClick={() => mover(s.estado)}
              className="h-11 rounded-md border-2 border-tinta bg-corona px-4 font-display text-[21px] tracking-[0.04em] text-carbon transition-transform hover:-translate-y-0.5 disabled:opacity-50"
            >
              {s.texto} →
            </button>
          ))}
        </div>
        {aviso && <p role="status" className="mt-2 text-[14px] font-semibold text-exito">{aviso}</p>}
        {error && <p className="mt-2 text-[14px] font-semibold text-aviso">{error}</p>}
      </article>
    </ViewTransition>
  );
}
