"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { achicarFoto } from "@/lib/achicar-foto";
import { margen, nivelDeMargen } from "@/lib/costos";
import { pesos } from "@/lib/dinero";
import type { Categoria } from "@/lib/tipos";
import { Aviso, EditorReceta, Etiqueta, Interruptor, useAccion, type FilaRecetaEditable, type InsumoOpcion } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo, Encabezado, Insignia, Vacio } from "../../ui";
import { armarTramos, cambiarProducto, guardarAgregado, guardarProducto, guardarSalsa, guardarZona, subirFoto } from "./acciones";

export type ProductoAdmin = {
  id: string;
  categoria: Categoria;
  nombre: string;
  descripcion: string;
  precio: number;
  foto: string | null;
  etiqueta: string | null;
  destacado: boolean;
  orden: number;
  activo: boolean;
  agotado: boolean;
  costo: number | null;
  receta: FilaRecetaEditable[];
  componentes: { productoId: string; cantidad: number }[];
};
export type SalsaAdmin = { id: string; nombre: string; descripcion: string; color: string; precio_extra: number; orden: number; activo: boolean; costo: number | null; receta: FilaRecetaEditable[] };
export type ZonaAdmin = { id: string; nombre: string; hasta_km: number | null; costo: number; pago_repartidor: number; orden: number; activo: boolean };
export type AgregadoAdmin = { id: string; nombre: string; precio: number; activo: boolean; costo: number | null; receta: FilaRecetaEditable[] };

const GRUPOS: { categoria: Categoria; titulo: string }[] = [
  { categoria: "burger", titulo: "Burgers" },
  { categoria: "sandwich", titulo: "Sándwiches" },
  { categoria: "combo", titulo: "Combos" },
];

export default function EditorCarta({ productos, agregados, salsas, zonas, insumos }: { productos: ProductoAdmin[]; agregados: AgregadoAdmin[]; salsas: SalsaAdmin[]; zonas: ZonaAdmin[]; insumos: InsumoOpcion[] }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [pestana, setPestana] = useState<"productos" | "agregados" | "salsas" | "zonas">("productos");
  const sinReceta = productos.filter((p) => p.activo && p.costo === null).length;

  return (
    <div>
      <Encabezado
        antetitulo="Lo que se vende"
        titulo="Carta"
        bajada="Precios, fotos, recetas y combos. Lo que cambies aquí se ve en el sitio al tiro. El costo sale de la receta y del costo actual de cada insumo."
      >
        {pestana === "productos" && (
          <button type="button" className={claseBoton} onClick={() => setAbierto(abierto === "nuevo" ? null : "nuevo")}>
            + Nuevo producto
          </button>
        )}
      </Encabezado>

      <div role="tablist" className="mt-6 flex gap-1 overflow-x-auto border-b border-linea">
        {(
          [
            ["productos", `Productos (${productos.length})`],
            ["agregados", `Agregados (${agregados.length})`],
            ["salsas", `Salsas (${salsas.length})`],
            ["zonas", `Zonas de despacho (${zonas.length})`],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            role="tab"
            aria-selected={pestana === k}
            onClick={() => setPestana(k)}
            className={`shrink-0 border-b-2 px-4 py-2.5 text-[14px] whitespace-nowrap font-semibold transition-colors ${pestana === k ? "border-destaque text-destaque" : "border-transparent text-texto-2 hover:text-texto"}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div key={pestana} className="despliega mt-6 space-y-8">
        {pestana === "productos" && (
          <>
            {sinReceta > 0 && (
              <p className="rounded-md border border-pan/40 bg-pan/10 px-4 py-3 text-[14px] text-ambar">
                {sinReceta} producto(s) a la venta no tienen receta: no descuentan stock ni muestran su margen. Ábrelos y agrega sus insumos.
              </p>
            )}
            {abierto === "nuevo" && (
              <Caja titulo="Nuevo producto">
                <FormProducto productos={productos} insumos={insumos} onListo={() => setAbierto(null)} />
              </Caja>
            )}
            {GRUPOS.map((g) => {
              const lista = productos.filter((p) => p.categoria === g.categoria);
              return (
                <section key={g.categoria}>
                  <h2 className="font-display text-[30px] leading-none">{g.titulo}</h2>
                  <div className="mt-3 space-y-2">
                    {lista.length ? (
                      lista.map((p) => <FilaProducto key={p.id} p={p} abierto={abierto === p.id} onAbrir={() => setAbierto(abierto === p.id ? null : p.id)} productos={productos} insumos={insumos} />)
                    ) : (
                      <Vacio>{g.categoria === "combo" ? "Sin combos todavía. Crea uno con «Nuevo producto» y categoría Combo." : "Nada en esta categoría."}</Vacio>
                    )}
                  </div>
                </section>
              );
            })}
          </>
        )}
        {pestana === "agregados" && <ListaAgregados agregados={agregados} insumos={insumos} />}
        {pestana === "salsas" && <ListaSalsas salsas={salsas} insumos={insumos} />}
        {pestana === "zonas" && <ListaZonas zonas={zonas} />}
      </div>
    </div>
  );
}

function Miniatura({ foto, nombre }: { foto: string | null; nombre: string }) {
  return (
    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-fondo">
      <Image src={foto ?? "/marca/inka-isotipo.png"} alt={nombre} fill sizes="56px" className={foto ? "object-cover" : "object-contain p-2"} />
    </div>
  );
}

function MargenDe({ precio, costo }: { precio: number; costo: number | null }) {
  if (costo === null) return <Insignia clase="bg-pan/15 text-ambar">Sin receta</Insignia>;
  const m = margen(precio, costo);
  const n = nivelDeMargen(m);
  return (
    <span className="text-right text-[13px]">
      <span className="block text-texto-2">Costo {pesos(costo)}</span>
      <Insignia clase={n.clase}>
        {Math.round(m)}% · {n.texto}
      </Insignia>
    </span>
  );
}

function FilaProducto({ p, abierto, onAbrir, productos, insumos }: { p: ProductoAdmin; abierto: boolean; onAbrir: () => void; productos: ProductoAdmin[]; insumos: InsumoOpcion[] }) {
  const { pendiente, error, correr } = useAccion("panel/carta/cambiar");
  return (
    <div className={`rounded-lg border bg-superficie transition-colors ${abierto ? "border-destaque/60" : "border-linea"} ${p.activo ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto">
          <Miniatura foto={p.foto} nombre={p.nombre} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {p.nombre}
              {p.etiqueta && <Insignia>{p.etiqueta}</Insignia>}
              {p.destacado && <Insignia clase="bg-corona/20 text-destaque">Destacado</Insignia>}
              {p.agotado && <Insignia clase="bg-tomate text-white">Agotado a mano</Insignia>}
            </p>
            <p className="line-clamp-2 text-[13px] text-texto-2 sm:truncate">
              {p.categoria === "combo" ? `Trae: ${p.componentes.map((c) => `${c.cantidad} × ${productos.find((x) => x.id === c.productoId)?.nombre ?? "?"}`).join(", ")}` : p.descripcion}
            </p>
          </div>
          <p className="shrink-0 font-display text-[24px] leading-none text-destaque sm:text-[26px]">{pesos(p.precio)}</p>
        </div>
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
          <MargenDe precio={p.precio} costo={p.costo} />
          <div className="flex items-center gap-4">
            <label className="flex flex-col items-center gap-1 text-[11px] text-texto-2">
              <Interruptor activo={p.activo} etiqueta="En la carta" disabled={pendiente} onCambiar={(v) => correr(() => cambiarProducto(p.id, "activo", v))} />
              En carta
            </label>
            <label className="flex flex-col items-center gap-1 text-[11px] text-texto-2">
              <Interruptor activo={p.agotado} etiqueta="Agotado hoy" disabled={pendiente} onCambiar={(v) => correr(() => cambiarProducto(p.id, "agotado", v))} />
              Agotado
            </label>
            <button type="button" onClick={onAbrir} className={claseBotonSuave} aria-expanded={abierto}>
              {abierto ? "Cerrar" : "Editar"}
            </button>
          </div>
        </div>
      </div>
      {error && <p className="px-3 pb-3 text-[14px] font-semibold text-aviso">{error}</p>}
      {abierto && (
        <div className="despliega border-t border-linea p-4">
          <FormProducto p={p} productos={productos} insumos={insumos} onListo={onAbrir} />
        </div>
      )}
    </div>
  );
}

function FormProducto({ p, productos, insumos, onListo }: { p?: ProductoAdmin; productos: ProductoAdmin[]; insumos: InsumoOpcion[]; onListo: () => void }) {
  const [f, setF] = useState({
    nombre: p?.nombre ?? "",
    categoria: p?.categoria ?? ("burger" as Categoria),
    descripcion: p?.descripcion ?? "",
    precio: p ? String(p.precio) : "",
    etiqueta: p?.etiqueta ?? "",
    destacado: p?.destacado ?? false,
    orden: String(p?.orden ?? 100),
  });
  const [receta, setReceta] = useState<FilaRecetaEditable[]>(p?.receta.length ? p.receta : [{ insumoId: "", cantidad: "" }]);
  const [componentes, setComponentes] = useState(p?.componentes ?? []);
  const { pendiente, error, hecho, correr } = useAccion("panel/carta/guardar");
  const foto = useAccion("panel/carta/foto");
  const archivo = useRef<HTMLInputElement>(null);
  const pon = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  const porId = new Map(insumos.map((i) => [i.id, i]));
  const costoReceta = receta.reduce((s, r) => s + (Number(r.cantidad) || 0) * (porId.get(r.insumoId)?.costo_unitario ?? 0), 0);
  const costoComp = componentes.reduce((s, c) => s + c.cantidad * (productos.find((x) => x.id === c.productoId)?.costo ?? 0), 0);
  const costo = Math.round(costoReceta + (f.categoria === "combo" ? costoComp : 0));
  const precio = Number(f.precio) || 0;
  const m = margen(precio, costo);
  const sueltos = productos.filter((x) => x.categoria !== "combo" && x.id !== p?.id);
  const precioSuelto = componentes.reduce((s, c) => s + c.cantidad * (productos.find((x) => x.id === c.productoId)?.precio ?? 0), 0);

  function guardar() {
    correr(
      () =>
        guardarProducto({
          id: p?.id,
          nombre: f.nombre,
          categoria: f.categoria,
          descripcion: f.descripcion,
          precio,
          etiqueta: f.etiqueta.trim() || null,
          destacado: f.destacado,
          orden: Number(f.orden) || 0,
          receta: receta.filter((r) => r.insumoId && Number(r.cantidad) > 0).map((r) => ({ insumoId: r.insumoId, cantidad: Number(r.cantidad) })),
          componentes: f.categoria === "combo" ? componentes : [],
        }),
      () => {
        if (!p) onListo();
      },
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <Etiqueta texto="Nombre">
            <input value={f.nombre} onChange={(e) => pon("nombre", e.target.value)} maxLength={60} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Categoría">
            <select value={f.categoria} onChange={(e) => pon("categoria", e.target.value)} className={claseCampo} disabled={!!p}>
              <option value="burger">Burger</option>
              <option value="sandwich">Sándwich</option>
              <option value="combo">Combo</option>
            </select>
          </Etiqueta>
        </div>
        <Etiqueta texto="Descripción" ayuda="Lo que lleva, en una o dos frases. Es lo que lee el cliente.">
          <textarea value={f.descripcion} onChange={(e) => pon("descripcion", e.target.value)} rows={3} maxLength={400} className={claseCampo} />
        </Etiqueta>
        <div className="grid gap-4 sm:grid-cols-3">
          <Etiqueta texto="Precio (con IVA)">
            <input value={f.precio} onChange={(e) => pon("precio", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Sticker" ayuda="Ej.: XXL, Nuevo, Picantita">
            <input value={f.etiqueta} onChange={(e) => pon("etiqueta", e.target.value)} maxLength={20} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Orden" ayuda="Menor aparece antes">
            <input value={f.orden} onChange={(e) => pon("orden", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
        </div>
        <label className="flex items-center gap-3 text-[14px]">
          <Interruptor activo={f.destacado} onCambiar={(v) => pon("destacado", v)} etiqueta="Destacado" />
          Destacado en la portada (la sección grande de la burger estrella)
        </label>

        {p && (
          <div className="flex items-center gap-4 rounded-md border border-dashed border-linea p-3">
            <Miniatura foto={p.foto} nombre={p.nombre} />
            <div className="flex-1 text-[13px] text-texto-2">Foto cuadrada o 4:3. Sirve la del teléfono: se achica sola.</div>
            <input
              ref={archivo}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const a = e.target.files?.[0];
                if (!a) return;
                foto.correr(async () => {
                  const fd = new FormData();
                  fd.set("foto", await achicarFoto(a));
                  fd.set("productoId", p.id);
                  return subirFoto(fd);
                });
                e.target.value = "";
              }}
            />
            <button type="button" className={claseBotonSuave} disabled={foto.pendiente} onClick={() => archivo.current?.click()}>
              {foto.pendiente ? "Subiendo…" : p.foto ? "Cambiar foto" : "Subir foto"}
            </button>
          </div>
        )}
        <Aviso error={foto.error} hecho={foto.hecho} textoHecho="Foto lista" />
      </div>

      <div className="space-y-4">
        {f.categoria === "combo" && (
          <div className="rounded-md border border-linea p-3">
            <p className="mb-2 text-[13px] font-semibold text-texto/85">Qué trae el combo</p>
            <div className="space-y-2">
              {componentes.map((c, i) => (
                <div key={i} className="despliega grid grid-cols-[1fr_80px_auto] gap-2">
                  <select
                    value={c.productoId}
                    onChange={(e) => setComponentes(componentes.map((x, n) => (n === i ? { ...x, productoId: e.target.value } : x)))}
                    className={claseCampo}
                    aria-label="Producto del combo"
                  >
                    <option value="">Elige…</option>
                    {sueltos.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                  </select>
                  <input
                    value={c.cantidad}
                    onChange={(e) => setComponentes(componentes.map((x, n) => (n === i ? { ...x, cantidad: Math.max(1, Math.min(10, Number(e.target.value.replace(/\D/g, "")) || 1)) } : x)))}
                    inputMode="numeric"
                    aria-label="Cantidad"
                    className={claseCampo}
                  />
                  <button type="button" onClick={() => setComponentes(componentes.filter((_, n) => n !== i))} className="h-10 w-9 rounded-md text-texto-2 hover:text-aviso" aria-label="Quitar">
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setComponentes([...componentes, { productoId: "", cantidad: 1 }])} className="text-[14px] font-semibold text-destaque hover:underline">
                + Agregar producto
              </button>
              {precioSuelto > 0 && precio > 0 && (
                <p className="text-[13px] text-texto-2">
                  Por separado cuesta {pesos(precioSuelto)}: el combo ahorra {pesos(Math.max(0, precioSuelto - precio))} al cliente.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="rounded-md border border-linea p-3">
          <p className="mb-2 text-[13px] font-semibold text-texto/85">{f.categoria === "combo" ? "Insumos propios del combo (bebida, papas extra…)" : "Receta (por unidad)"}</p>
          <EditorReceta filas={receta} onCambiar={setReceta} insumos={insumos} />
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-md bg-fondo p-3 text-center">
          <div>
            <p className="text-[11px] tracking-[0.12em] text-texto-2 uppercase">Costo</p>
            <p className="font-display text-[26px] leading-none">{pesos(costo)}</p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.12em] text-texto-2 uppercase">Ganancia</p>
            <p className="font-display text-[26px] leading-none">{pesos(precio - costo)}</p>
          </div>
          <div>
            <p className="text-[11px] tracking-[0.12em] text-texto-2 uppercase">Margen</p>
            <p className="font-display text-[26px] leading-none">{precio && costo ? <span className={nivelDeMargen(m).clase + " rounded px-1.5"}>{Math.round(m)}%</span> : "—"}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" className={claseBoton} disabled={pendiente} onClick={guardar}>
            {pendiente ? "Guardando…" : p ? "Guardar cambios" : "Crear producto"}
          </button>
          <Aviso error={error} hecho={hecho} />
        </div>
      </div>
    </div>
  );
}

function ListaSalsas({ salsas, insumos }: { salsas: SalsaAdmin[]; insumos: InsumoOpcion[] }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <p className="text-[14px] text-texto-2">Cada pedido lleva una de regalo; las extra se cobran al precio que pongas. La receta es la de un pote.</p>
      {salsas.map((s) => (
        <div key={s.id} className={`rounded-lg border bg-superficie ${abierta === s.id ? "border-destaque/60" : "border-linea"} ${s.activo ? "" : "opacity-60"}`}>
          <div className="flex flex-wrap items-center gap-3 p-3">
            <span className="h-9 w-9 shrink-0 rounded-full border border-tinta" style={{ background: s.color }} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{s.nombre}</p>
              <p className="truncate text-[13px] text-texto-2">{s.descripcion}</p>
            </div>
            <span className="text-[14px]">Extra {pesos(s.precio_extra)}</span>
            <span className="text-[13px] text-texto-2">{s.costo === null ? "Sin receta" : `Costo ${pesos(s.costo)}`}</span>
            <button type="button" className={claseBotonSuave} onClick={() => setAbierta(abierta === s.id ? null : s.id)}>
              {abierta === s.id ? "Cerrar" : "Editar"}
            </button>
          </div>
          {abierta === s.id && (
            <div className="despliega border-t border-linea p-4">
              <FormSalsa s={s} insumos={insumos} />
            </div>
          )}
        </div>
      ))}
      <div className="pt-2">
        {abierta === "nueva" ? (
          <Caja titulo="Nueva salsa">
            <FormSalsa insumos={insumos} onListo={() => setAbierta(null)} />
          </Caja>
        ) : (
          <button type="button" className={claseBotonSuave} onClick={() => setAbierta("nueva")}>
            + Nueva salsa
          </button>
        )}
      </div>
    </div>
  );
}

function FormSalsa({ s, insumos, onListo }: { s?: SalsaAdmin; insumos: InsumoOpcion[]; onListo?: () => void }) {
  const [f, setF] = useState({ nombre: s?.nombre ?? "", descripcion: s?.descripcion ?? "", color: s?.color ?? "#F6E7B8", precio: String(s?.precio_extra ?? 790), activo: s?.activo ?? true });
  const [receta, setReceta] = useState<FilaRecetaEditable[]>(s?.receta.length ? s.receta : [{ insumoId: "", cantidad: "" }]);
  const { pendiente, error, hecho, correr } = useAccion("panel/carta/salsa");
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="grid grid-cols-[1fr_80px] gap-3">
          <Etiqueta texto="Nombre">
            <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={40} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Color">
            <input type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} className="h-[46px] w-full cursor-pointer rounded-md border border-linea bg-fondo p-1" />
          </Etiqueta>
        </div>
        <Etiqueta texto="Descripción">
          <input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} maxLength={120} className={claseCampo} />
        </Etiqueta>
        <div className="flex items-end gap-6">
          <Etiqueta texto="Precio extra">
            <input value={f.precio} onChange={(e) => setF({ ...f, precio: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
          <label className="flex items-center gap-2 pb-3 text-[14px]">
            <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Disponible" /> Disponible
          </label>
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-md border border-linea p-3">
          <p className="mb-2 text-[13px] font-semibold text-texto/85">Receta de un pote</p>
          <EditorReceta filas={receta} onCambiar={setReceta} insumos={insumos} />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className={claseBoton}
            disabled={pendiente}
            onClick={() =>
              correr(
                () =>
                  guardarSalsa({
                    id: s?.id,
                    nombre: f.nombre,
                    descripcion: f.descripcion,
                    color: f.color,
                    precio_extra: Number(f.precio) || 0,
                    activo: f.activo,
                    receta: receta.filter((r) => r.insumoId && Number(r.cantidad) > 0).map((r) => ({ insumoId: r.insumoId, cantidad: Number(r.cantidad) })),
                  }),
                () => onListo?.(),
              )
            }
          >
            {pendiente ? "Guardando…" : s ? "Guardar" : "Crear salsa"}
          </button>
          <Aviso error={error} hecho={hecho} />
        </div>
      </div>
    </div>
  );
}

function ListaAgregados({ agregados, insumos }: { agregados: AgregadoAdmin[]; insumos: InsumoOpcion[] }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <p className="text-[14px] text-texto-2">Lo que el cliente le suma a su burger o sándwich, pagado aparte: doble carne, queso, tocino… Con su receta descuenta stock y se agota solo.</p>
      {agregados.map((g) => (
        <div key={g.id} className={`rounded-lg border bg-superficie ${abierto === g.id ? "border-destaque/60" : "border-linea"} ${g.activo ? "" : "opacity-60"}`}>
          <div className="flex flex-wrap items-center gap-3 p-3">
            <p className="min-w-0 flex-1 font-semibold">{g.nombre}</p>
            <span>{pesos(g.precio)}</span>
            <MargenDe precio={g.precio} costo={g.costo} />
            <button type="button" className={claseBotonSuave} onClick={() => setAbierto(abierto === g.id ? null : g.id)}>
              {abierto === g.id ? "Cerrar" : "Editar"}
            </button>
          </div>
          {abierto === g.id && (
            <div className="despliega border-t border-linea p-4">
              <FormAgregado g={g} insumos={insumos} />
            </div>
          )}
        </div>
      ))}
      <div className="pt-2">
        {abierto === "nuevo" ? (
          <Caja titulo="Nuevo agregado">
            <FormAgregado insumos={insumos} onListo={() => setAbierto(null)} />
          </Caja>
        ) : (
          <button type="button" className={claseBotonSuave} onClick={() => setAbierto("nuevo")}>
            + Nuevo agregado
          </button>
        )}
      </div>
    </div>
  );
}

function FormAgregado({ g, insumos, onListo }: { g?: AgregadoAdmin; insumos: InsumoOpcion[]; onListo?: () => void }) {
  const [f, setF] = useState({ nombre: g?.nombre ?? "", precio: String(g?.precio ?? ""), activo: g?.activo ?? true });
  const [receta, setReceta] = useState<FilaRecetaEditable[]>(g?.receta.length ? g.receta : [{ insumoId: "", cantidad: "" }]);
  const { pendiente, error, hecho, correr } = useAccion("panel/carta/agregado");
  return (
    <div className="space-y-4">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_140px_auto]">
        <Etiqueta texto="Nombre">
          <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={40} placeholder="Doble carne" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Precio">
          <input value={f.precio} onChange={(e) => setF({ ...f, precio: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <label className="flex items-center gap-2 pb-3 text-[14px]">
          <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Disponible" /> Disponible
        </label>
      </div>
      <div className="rounded-md border border-linea p-3">
        <p className="mb-2 text-[13px] font-semibold text-texto/85">Qué lleva</p>
        <EditorReceta filas={receta} onCambiar={setReceta} insumos={insumos} />
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente}
          onClick={() =>
            correr(
              () =>
                guardarAgregado({
                  id: g?.id,
                  nombre: f.nombre,
                  precio: Number(f.precio) || 0,
                  activo: f.activo,
                  receta: receta.filter((r) => r.insumoId && Number(r.cantidad) > 0).map((r) => ({ insumoId: r.insumoId, cantidad: Number(r.cantidad) })),
                }),
              () => onListo?.(),
            )
          }
        >
          {pendiente ? "Guardando…" : g ? "Guardar" : "Crear agregado"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}

const decimal = (t: string) => Number(t.replace(",", "."));

/** La tarifa por kilómetro: con cuatro números se arman todas las zonas. */
function Tramos() {
  const [f, setF] = useState({ cada: "2", hasta: "6", pago: "2000", cobro: "2000" });
  const { pendiente, error, hecho, correr } = useAccion("panel/carta/tramos");
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value.replace(k === "cada" || k === "hasta" ? /[^\d.,]/g : /\D/g, "") });
  const [cada, hasta] = [decimal(f.cada), decimal(f.hasta)];
  const n = cada > 0 && hasta > 0 ? Math.min(15, Math.ceil(hasta / cada)) : 0;
  return (
    <Caja titulo="Calcular por kilómetro">
      <p className="mb-4 text-[14px] text-texto-2">Escribe la tarifa del tramo y se arman todas las zonas: el segundo tramo vale el doble, el tercero el triple, y así. Después puedes ajustar cada zona a mano.</p>
      <div className="grid gap-3 sm:grid-cols-4">
        <Etiqueta texto="Cada cuántos km">
          <input value={f.cada} onChange={pon("cada")} inputMode="decimal" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Llegamos hasta (km)">
          <input value={f.hasta} onChange={pon("hasta")} inputMode="decimal" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Al repartidor, por tramo">
          <input value={f.pago} onChange={pon("pago")} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Al cliente, por tramo">
          <input value={f.cobro} onChange={pon("cobro")} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
      </div>
      {n > 0 && (
        <p className="mt-3 text-[14px]">
          Quedaría así:{" "}
          {Array.from({ length: n }, (_, i) => `${Math.min(hasta, Math.round(cada * (i + 1) * 100) / 100).toLocaleString("es-CL")} km, ${pesos(Number(f.cobro) * (i + 1))} al cliente y ${pesos(Number(f.pago) * (i + 1))} al repartidor`).join(" · ")}
        </p>
      )}
      <div className="mt-4 flex items-center gap-3">
        <button type="button" disabled={pendiente || !n} className={claseBoton} onClick={() => window.confirm("Esto reemplaza las zonas y los valores de ahora. ¿Seguimos?") && correr(() => armarTramos({ cadaKm: cada, hastaKm: hasta, pago: Number(f.pago) || 0, cobro: Number(f.cobro) || 0 }))}>
          {pendiente ? "Guardando…" : "Usar esta tarifa"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </Caja>
  );
}

function ListaZonas({ zonas }: { zonas: ZonaAdmin[] }) {
  const [nueva, setNueva] = useState(false);
  return (
    <div className="space-y-2">
      <p className="text-[14px] text-texto-2">El cliente escribe su dirección y se le cobra la zona más cercana que la cubre, según la distancia en línea recta al local. Más allá de la última zona activa no se puede pedir.</p>
      {zonas.map((z) => (
        // La clave lleva los valores: al armar los tramos, los campos muestran lo nuevo.
        <FormZona key={`${z.id}-${z.nombre}-${z.hasta_km}-${z.costo}-${z.pago_repartidor}-${z.activo}`} z={z} />
      ))}
      {nueva ? (
        <FormZona onListo={() => setNueva(false)} />
      ) : (
        <button type="button" className={claseBotonSuave} onClick={() => setNueva(true)}>
          + Nueva zona
        </button>
      )}
      <div className="pt-4">
        <Tramos />
      </div>
    </div>
  );
}

function FormZona({ z, onListo }: { z?: ZonaAdmin; onListo?: () => void }) {
  const [f, setF] = useState({ nombre: z?.nombre ?? "", hastaKm: z?.hasta_km?.toLocaleString("es-CL") ?? "", costo: String(z?.costo ?? ""), pago: String(z?.pago_repartidor ?? ""), activo: z?.activo ?? true });
  const { pendiente, error, hecho, correr } = useAccion("panel/carta/zona");
  const pierde = (Number(f.pago) || 0) - (Number(f.costo) || 0);
  return (
    <div className="despliega rounded-lg border border-linea bg-superficie p-3">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_130px_130px_130px_auto_auto]">
        <Etiqueta texto="Zona">
          <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Hasta (km del local)">
          <input value={f.hastaKm} onChange={(e) => setF({ ...f, hastaKm: e.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" placeholder="2" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Paga el cliente">
          <input value={f.costo} onChange={(e) => setF({ ...f, costo: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Gana el repartidor">
          <input value={f.pago} onChange={(e) => setF({ ...f, pago: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <label className="flex items-center gap-2 pb-3 text-[13px] text-texto-2">
          <Interruptor activo={f.activo} onCambiar={(v) => setF({ ...f, activo: v })} etiqueta="Activa" /> Activa
        </label>
        <button
          type="button"
          className={claseBotonSuave}
          disabled={pendiente}
          onClick={() =>
            correr(
              () => guardarZona({ id: z?.id, nombre: f.nombre, hastaKm: Number(f.hastaKm.replace(",", ".")), costo: Number(f.costo) || 0, pago: Number(f.pago) || 0, activo: f.activo }),
              () => onListo?.(),
            )
          }
        >
          {pendiente ? "…" : z ? "Guardar" : "Crear"}
        </button>
      </div>
      {pierde > 0 && f.activo && <p className="mt-2 text-[13px] font-semibold text-aviso">En esta zona el local pone {pesos(pierde)} por cada despacho.</p>}
      <div className="mt-1">
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}
