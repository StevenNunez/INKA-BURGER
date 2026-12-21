"use client";

import { useState } from "react";
import { cantidadConUnidad, costoPorUnidad } from "@/lib/costos";
import { pesos } from "@/lib/dinero";
import { NEGOCIO } from "@/lib/negocio";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, Cifra, claseBoton, claseBotonSuave, claseCampo, Encabezado, Insignia, Vacio } from "../../ui";
import { ajustarStock, guardarInsumo, registrarCompra } from "./acciones";

export type InsumoFila = {
  id: string;
  nombre: string;
  unidad: string;
  stock: number;
  stock_minimo: number;
  costo_unitario: number;
  activo: boolean;
  consumoDiario: number;
  alcanzaDias: number | null;
  usadoEn: string[];
};
export type Movimiento = { id: number; insumo_id: string; insumo: string; unidad: string; tipo: string; cantidad: number; costo_total: number | null; nota: string | null; creado_en: string };

const UNIDADES = [
  ["unidad", "Unidad (pan, lámina, lata…)"],
  ["kg", "Kilo"],
  ["g", "Gramo"],
  ["litro", "Litro"],
  ["ml", "Mililitro"],
] as const;

const NOMBRE_MOV: Record<string, { texto: string; clase: string }> = {
  compra: { texto: "Compra", clase: "bg-lechuga/20 text-exito" },
  ajuste: { texto: "Conteo", clase: "bg-papel/15 text-papel" },
  merma: { texto: "Merma", clase: "bg-tomate/25 text-aviso" },
  devolucion: { texto: "Devolución", clase: "bg-corona/20 text-destaque" },
  venta: { texto: "Venta", clase: "bg-superficie-2 text-texto-2" },
};

const fecha = (d: string) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
const num = (s: string) => Number(s.replace(",", ".")) || 0;

type Accion = { id: string; que: "compra" | "conteo" | "editar" } | null;

export default function Inventario({ insumos, movimientos, diasConsumo }: { insumos: InsumoFila[]; movimientos: Movimiento[]; diasConsumo: number }) {
  const [accion, setAccion] = useState<Accion>(null);
  const [nuevo, setNuevo] = useState(false);
  const [filtro, setFiltro] = useState<"todos" | "bajos">("todos");
  const activos = insumos.filter((i) => i.activo);
  const bajos = activos.filter((i) => i.stock <= i.stock_minimo);
  const valor = activos.reduce((s, i) => s + Math.max(0, i.stock) * i.costo_unitario, 0);
  const proximos = activos.filter((i) => i.alcanzaDias !== null && i.alcanzaDias < 3 && i.stock > i.stock_minimo);
  // Primero lo que hay que comprar, después lo que se está por acabar; el resto por nombre.
  const urgencia = (i: InsumoFila) => (!i.activo ? 3 : i.stock <= i.stock_minimo ? 0 : i.alcanzaDias !== null && i.alcanzaDias < 3 ? 1 : 2);
  const lista = (filtro === "bajos" ? bajos : insumos).slice().sort((a, b) => urgencia(a) - urgencia(b) || a.nombre.localeCompare(b.nombre, "es"));

  return (
    <div>
      <Encabezado
        antetitulo="Bodega"
        titulo="Insumos y stock"
        bajada="Cada venta pagada descuenta lo que lleva su receta. Registra aquí las compras (actualizan el costo) y los conteos. Si un insumo no alcanza, los productos que lo usan se agotan solos en el sitio."
      >
        <button type="button" className={claseBoton} onClick={() => setNuevo(!nuevo)}>
          + Nuevo insumo
        </button>
      </Encabezado>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Cifra etiqueta="Bajo el mínimo" valor={bajos.length} tono={bajos.length ? "alerta" : "bueno"} detalle={bajos.length ? "Hay que comprar" : "Todo en orden"} />
        <Cifra etiqueta="Por acabarse" valor={proximos.length} tono={proximos.length ? "alerta" : "normal"} detalle="Alcanzan para menos de 3 días al ritmo actual" />
        <Cifra etiqueta="Valor en bodega" valor={pesos(Math.round(valor))} detalle="Stock × costo promedio" />
      </div>

      {nuevo && (
        <Caja titulo="Nuevo insumo" className="despliega mt-6">
          <FormInsumo onListo={() => setNuevo(false)} />
        </Caja>
      )}

      {bajos.length > 0 && (
        <Caja titulo="Lista de compras" className="mt-6">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {bajos.map((i) => {
              const sugerido = Math.max(i.stock_minimo * 2 - i.stock, i.consumoDiario * 7 - i.stock, 0);
              return (
                <li key={i.id} className="flex items-center justify-between gap-3 rounded-md bg-fondo px-3 py-2 text-[14px]">
                  <span>
                    <b>{i.nombre}</b>
                    <span className="block text-texto-2">
                      Quedan {cantidadConUnidad(i.stock, i.unidad)} · mínimo {cantidadConUnidad(i.stock_minimo, i.unidad)}
                    </span>
                  </span>
                  {sugerido > 0 && <span className="text-right text-destaque">Comprar ~{cantidadConUnidad(Math.ceil(sugerido * 10) / 10, i.unidad)}</span>}
                </li>
              );
            })}
          </ul>
        </Caja>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="font-display text-[30px] leading-none">Bodega</h2>
        <div className="flex gap-1 rounded-md border border-linea p-1 text-[13px]">
          {(["todos", "bajos"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFiltro(f)} className={`rounded px-3 py-1.5 font-semibold transition-colors ${filtro === f ? "bg-corona text-carbon" : "text-texto-2 hover:text-texto"}`}>
              {f === "todos" ? `Todos (${insumos.length})` : `Bajo el mínimo (${bajos.length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {lista.length === 0 && <Vacio>{filtro === "bajos" ? "Nada bajo el mínimo. 👌" : "Todavía no hay insumos. Crea el primero: pan, carne, queso…"}</Vacio>}
        {lista.map((i) => (
          <FilaInsumo key={i.id} i={i} accion={accion?.id === i.id ? accion.que : null} onAccion={(que) => setAccion(accion?.id === i.id && accion.que === que ? null : { id: i.id, que })} diasConsumo={diasConsumo} />
        ))}
      </div>

      <Caja titulo="Últimos movimientos" className="mt-10">
        {movimientos.length === 0 ? (
          <Vacio>Aquí van a aparecer las compras, conteos y mermas.</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead className="text-[12px] tracking-[0.08em] text-texto-2 uppercase">
                <tr>
                  <th className="py-2 font-semibold">Fecha</th>
                  <th className="font-semibold">Insumo</th>
                  <th className="font-semibold">Tipo</th>
                  <th className="text-right font-semibold">Cantidad</th>
                  <th className="text-right font-semibold">Pagado</th>
                  <th className="pl-4 font-semibold">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {movimientos.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 whitespace-nowrap text-texto-2">{fecha(m.creado_en)}</td>
                    <td>{m.insumo}</td>
                    <td>
                      <Insignia clase={NOMBRE_MOV[m.tipo]?.clase}>{NOMBRE_MOV[m.tipo]?.texto ?? m.tipo}</Insignia>
                    </td>
                    <td className={`text-right font-semibold ${m.cantidad < 0 ? "text-aviso" : "text-exito"}`}>
                      {m.cantidad > 0 ? "+" : ""}
                      {cantidadConUnidad(m.cantidad, m.unidad)}
                    </td>
                    <td className="text-right">{m.costo_total !== null ? pesos(m.costo_total) : ""}</td>
                    <td className="pl-4 text-texto-2">{m.nota}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Caja>
    </div>
  );
}

function FilaInsumo({ i, accion, onAccion, diasConsumo }: { i: InsumoFila; accion: "compra" | "conteo" | "editar" | null; onAccion: (q: "compra" | "conteo" | "editar") => void; diasConsumo: number }) {
  const bajo = i.stock <= i.stock_minimo;
  const tope = Math.max(i.stock_minimo * 2, i.stock, 1);
  const pct = Math.max(0, Math.min(100, (i.stock / tope) * 100));
  return (
    <div className={`rounded-lg border bg-superficie transition-colors ${accion ? "border-destaque/60" : bajo && i.activo ? "border-aviso/50" : "border-linea"} ${i.activo ? "" : "opacity-55"}`}>
      <div className="grid items-center gap-3 p-3 sm:grid-cols-[1.4fr_1.3fr_1fr_auto]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {i.nombre}
            {!i.activo && <Insignia>Inactivo</Insignia>}
            {bajo && i.activo && <Insignia clase="bg-tomate text-white">Bajo el mínimo</Insignia>}
          </p>
          <p className="truncate text-[12px] text-texto-2" title={i.usadoEn.join(", ")}>
            {i.usadoEn.length ? `Lo usan: ${i.usadoEn.join(", ")}` : "No está en ninguna receta"}
          </p>
        </div>
        <div>
          <div className="flex items-baseline justify-between text-[14px]">
            <b className={bajo ? "text-aviso" : ""}>{cantidadConUnidad(i.stock, i.unidad)}</b>
            <span className="text-[12px] text-texto-2">mín. {cantidadConUnidad(i.stock_minimo, i.unidad)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-fondo">
            <div className={`h-full rounded-full transition-[width] duration-700 ease-[var(--ease-salto)] ${bajo ? "bg-aviso" : "bg-lechuga"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="text-[13px]">
          <p>{costoPorUnidad(i.costo_unitario, i.unidad)}</p>
          <p className="text-texto-2" title={`Promedio de los últimos ${diasConsumo} días`}>
            {i.alcanzaDias === null ? "Sin ventas recientes" : i.alcanzaDias < 1 ? "Alcanza para hoy" : `Alcanza ~${Math.floor(i.alcanzaDias)} días`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${claseBotonSuave} ${accion === "compra" ? "border-destaque text-destaque" : ""}`} onClick={() => onAccion("compra")}>
            Compra
          </button>
          <button type="button" className={`${claseBotonSuave} ${accion === "conteo" ? "border-destaque text-destaque" : ""}`} onClick={() => onAccion("conteo")}>
            Contar
          </button>
          <button type="button" className={`${claseBotonSuave} ${accion === "editar" ? "border-destaque text-destaque" : ""}`} onClick={() => onAccion("editar")} aria-label={`Editar ${i.nombre}`}>
            ✎
          </button>
        </div>
      </div>
      {accion && (
        <div key={accion} className="despliega border-t border-linea p-4">
          {accion === "compra" && <FormCompra i={i} onListo={() => onAccion("compra")} />}
          {accion === "conteo" && <FormConteo i={i} onListo={() => onAccion("conteo")} />}
          {accion === "editar" && <FormInsumo i={i} onListo={() => onAccion("editar")} />}
        </div>
      )}
    </div>
  );
}

function FormCompra({ i, onListo }: { i: InsumoFila; onListo: () => void }) {
  const [cantidad, setCantidad] = useState("");
  const [costo, setCosto] = useState("");
  const [nota, setNota] = useState("");
  const { pendiente, error, hecho, correr } = useAccion("panel/insumos/compra");
  const unit = num(cantidad) > 0 ? num(costo) / num(cantidad) : 0;
  return (
    <div className="grid items-end gap-3 sm:grid-cols-[140px_160px_1fr_auto]">
      <Etiqueta texto={`Cantidad (${i.unidad})`}>
        <input value={cantidad} onChange={(e) => setCantidad(e.target.value)} inputMode="decimal" autoFocus className={claseCampo} />
      </Etiqueta>
      <Etiqueta texto="Total pagado ($)" ayuda={unit ? `= ${costoPorUnidad(unit, i.unidad)}` : "Lo que dice la boleta"}>
        <input value={costo} onChange={(e) => setCosto(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={claseCampo} />
      </Etiqueta>
      <Etiqueta texto="Nota (opcional)" ayuda=" ">
        <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Proveedor, boleta…" maxLength={200} className={claseCampo} />
      </Etiqueta>
      <div className="pb-5">
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente || !num(cantidad)}
          onClick={() => correr(() => registrarCompra({ insumoId: i.id, cantidad: num(cantidad), costoTotal: Number(costo) || 0, nota }), onListo)}
        >
          {pendiente ? "…" : "Sumar al stock"}
        </button>
      </div>
      <div className="sm:col-span-4">
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}

function FormConteo({ i, onListo }: { i: InsumoFila; onListo: () => void }) {
  const [contado, setContado] = useState(String(Math.max(0, i.stock)));
  const [tipo, setTipo] = useState<"ajuste" | "merma">("ajuste");
  const [nota, setNota] = useState("");
  const { pendiente, error, hecho, correr } = useAccion("panel/insumos/conteo");
  const diferencia = num(contado) - i.stock;
  return (
    <div className="grid items-end gap-3 sm:grid-cols-[160px_200px_1fr_auto]">
      <Etiqueta texto={`Hay en bodega (${i.unidad})`} ayuda={diferencia ? `${diferencia > 0 ? "+" : ""}${cantidadConUnidad(diferencia, i.unidad)} vs. el sistema` : "Igual que el sistema"}>
        <input value={contado} onChange={(e) => setContado(e.target.value)} inputMode="decimal" autoFocus className={claseCampo} />
      </Etiqueta>
      <Etiqueta texto="Motivo" ayuda=" ">
        <select value={tipo} onChange={(e) => setTipo(e.target.value as "ajuste" | "merma")} className={claseCampo}>
          <option value="ajuste">Conteo (corrige el stock)</option>
          <option value="merma">Merma (se botó o se echó a perder)</option>
        </select>
      </Etiqueta>
      <Etiqueta texto="Nota (opcional)" ayuda=" ">
        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} className={claseCampo} />
      </Etiqueta>
      <div className="pb-5">
        <button type="button" className={claseBoton} disabled={pendiente || !diferencia} onClick={() => correr(() => ajustarStock({ insumoId: i.id, contado: num(contado), tipo, nota }), onListo)}>
          {pendiente ? "…" : "Guardar conteo"}
        </button>
      </div>
      <div className="sm:col-span-4">
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}

function FormInsumo({ i, onListo }: { i?: InsumoFila; onListo: () => void }) {
  const [f, setF] = useState({ nombre: i?.nombre ?? "", unidad: i?.unidad ?? "unidad", minimo: String(i?.stock_minimo ?? ""), activo: i?.activo ?? true, stock: "", costo: "" });
  const { pendiente, error, hecho, correr } = useAccion("panel/insumos/guardar");
  return (
    <div className="space-y-3">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_220px_150px]">
        <Etiqueta texto="Nombre">
          <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Pan brioche" maxLength={60} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Se mide en">
          <select value={f.unidad} onChange={(e) => setF({ ...f, unidad: e.target.value })} className={claseCampo}>
            {UNIDADES.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Etiqueta>
        <Etiqueta texto={`Mínimo (${f.unidad})`}>
          <input value={f.minimo} onChange={(e) => setF({ ...f, minimo: e.target.value })} inputMode="decimal" className={claseCampo} />
        </Etiqueta>
      </div>
      {!i && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Etiqueta texto={`Stock con el que partes (${f.unidad})`} ayuda="Opcional. Si lo pones, anota también cuánto costó.">
            <input value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} inputMode="decimal" className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Cuánto costó ese stock ($)">
            <input value={f.costo} onChange={(e) => setF({ ...f, costo: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {i && (
          <label className="flex items-center gap-2 text-[14px]">
            <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Activo" /> Activo
          </label>
        )}
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente}
          onClick={() =>
            correr(
              () =>
                guardarInsumo({
                  id: i?.id,
                  nombre: f.nombre,
                  unidad: f.unidad as "unidad",
                  stock_minimo: num(f.minimo),
                  activo: f.activo,
                  ...(i ? {} : { stock_inicial: num(f.stock), costo_inicial: Number(f.costo) || 0 }),
                }),
              onListo,
            )
          }
        >
          {pendiente ? "Guardando…" : i ? "Guardar" : "Crear insumo"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}
