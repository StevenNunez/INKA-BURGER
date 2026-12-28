"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { achicarFoto } from "@/lib/achicar-foto";
import { pesos } from "@/lib/dinero";
import { fotoDePromo, rutaImagenPromo } from "@/lib/foto-promo";
import { hhmm, horaDeChile, instanteDeChile } from "@/lib/negocio";
import { cuandoRige, esFlash, momentoDeChile, ofertaVigente, type Momento } from "@/lib/ofertas";
import type { Oferta, TipoOferta } from "@/lib/tipos";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo, Encabezado, Insignia, Vacio } from "../../ui";
import { borrarOferta, cambiarCupon, cambiarFotoOferta, cambiarOferta, guardarCupon, guardarOferta } from "./acciones";
import Compartir from "./Compartir";

type OfertaFila = Oferta & { activo: boolean };
type ProductoOpcion = { id: string; nombre: string; precio: number; categoria: string; foto: string | null; destacado: boolean };
export type CuponFila = {
  codigo: string;
  tipo: "porcentaje" | "monto";
  valor: number;
  minimo: number;
  desde: string | null;
  hasta: string | null;
  usos_max: number | null; por_cliente: number | null;
  usos: number;
  activo: boolean;
  pedidos: number;
  descontado: number;
  vendido: number;
};

const TIPOS: Record<TipoOferta, { titulo: string; detalle: string }> = {
  precio: { titulo: "Precio rebajado", detalle: "Un producto a un precio menor. Se ve tachado en la carta." },
  porcentaje: { titulo: "% de descuento", detalle: "A un producto o a toda la carta. Ideal para happy hour." },
  "2x1": { titulo: "2x1", detalle: "Lleva dos, paga uno, del mismo producto." },
};
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function describir(o: OfertaFila, productos: ProductoOpcion[]) {
  const p = productos.find((x) => x.id === o.producto_id);
  if (o.tipo === "precio") return `${p?.nombre ?? "?"} a ${pesos(o.precio_oferta ?? 0)}${p ? ` (antes ${pesos(p.precio)})` : ""}`;
  if (o.tipo === "porcentaje") return `${o.porcentaje}% en ${p ? p.nombre : "toda la carta"}`;
  return `2x1 en ${p?.nombre ?? "?"}`;
}

export default function Ofertas({ ofertas, cupones, productos, sitio }: { ofertas: OfertaFila[]; cupones: CuponFila[]; productos: ProductoOpcion[]; sitio: string }) {
  const [momento, setMomento] = useState<Momento | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [nuevoCupon, setNuevoCupon] = useState(false);
  // "Rige ahora" depende del reloj: se calcula en el navegador y se renueva cada minuto.
  useEffect(() => {
    const t0 = setTimeout(() => setMomento(momentoDeChile()), 0);
    const t = setInterval(() => setMomento(momentoDeChile()), 60_000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);

  return (
    <div>
      <Encabezado
        antetitulo="Para vender más"
        titulo="Ofertas"
        bajada="Las ofertas se aplican solas en la carta y al cobrar, en los días y horas que elijas. Si a un producto le tocan dos, el cliente se lleva la que más le conviene (no se suman)."
      >
        <button type="button" className={claseBoton} onClick={() => setAbierta(abierta === "nueva" ? null : "nueva")}>
          + Nueva oferta
        </button>
      </Encabezado>

      <Caja titulo="Link para tus redes" className="mt-6">
        <p className="mb-3 text-[14px] text-texto-2">
          Ponlo en la bio de Instagram, en las historias y en los estados: siempre muestra las promos que rigen en ese momento, listas para agregar al pedido. Cada oferta tiene además su propio link (abajo), y cada código de descuento uno que lo deja aplicado al pagar.
        </p>
        <Compartir url={`${sitio}/promos`} titulo="Promos de Inka Burger" texto="Las promos de hoy en Inka Burger 🍔" />
      </Caja>

      <p className="mt-4 text-[14px] text-texto-2">
        ¿Un combo? Se arma como producto en{" "}
        <Link href="/panel/carta" className="font-semibold text-destaque hover:underline">
          Carta
        </Link>{" "}
        con la categoría Combo, y aparece en su propia sección del sitio.
      </p>

      {abierta === "nueva" && (
        <Caja titulo="Nueva oferta" className="despliega mt-6">
          <FormOferta productos={productos} onListo={() => setAbierta(null)} />
        </Caja>
      )}

      <div className="mt-6 space-y-2">
        {ofertas.length === 0 && <Vacio>Sin ofertas todavía. Prueba con un «Martes 2x1» o un «Happy hour 20%».</Vacio>}
        {ofertas.map((o) => (
          <FilaOferta key={o.id} o={o} sitio={sitio} productos={productos} rige={momento ? o.activo && ofertaVigente(o, momento) : false} abierta={abierta === o.id} onAbrir={() => setAbierta(abierta === o.id ? null : o.id)} />
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[34px] leading-none">Códigos de descuento</h2>
          <p className="mt-1 max-w-2xl text-[14px] text-texto-2">El cliente lo escribe al pagar. Sirven para campañas por WhatsApp o Instagram y para recuperar clientes del CRM.</p>
        </div>
        <button type="button" className={claseBotonSuave} onClick={() => setNuevoCupon(!nuevoCupon)}>
          + Nuevo código
        </button>
      </div>
      {nuevoCupon && (
        <Caja className="despliega mt-4">
          <FormCupon onListo={() => setNuevoCupon(false)} />
        </Caja>
      )}
      <div className="mt-4 space-y-2">
        {cupones.length === 0 && <Vacio>Sin códigos. Crea uno, por ejemplo INKA10 para el 10% de descuento.</Vacio>}
        {cupones.map((c) => (
          <FilaCupon key={c.codigo} c={c} sitio={sitio} hoy={momento?.fecha ?? null} />
        ))}
      </div>
    </div>
  );
}

function FilaOferta({ o, sitio, productos, rige, abierta, onAbrir }: { o: OfertaFila; sitio: string; productos: ProductoOpcion[]; rige: boolean; abierta: boolean; onAbrir: () => void }) {
  const { pendiente, error, correr } = useAccion("panel/ofertas/fila");
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className={`rounded-lg border bg-superficie transition-colors ${abierta ? "border-destaque/60" : rige ? "border-lechuga/50" : "border-linea"} ${o.activo ? "" : "opacity-55"}`}>
      <div className="flex flex-wrap items-center gap-3 p-3">
        <Insignia clase="bg-tomate text-white">{TIPOS[o.tipo].titulo}</Insignia>
        {esFlash(o) && <Insignia clase="bg-corona text-carbon">⚡ Flash</Insignia>}
        <div className="min-w-0 flex-1 basis-[14rem]">
          <p className="font-semibold">
            {o.nombre}
            {rige && (
              <span className="ml-2 inline-flex items-center gap-1 text-[12px] font-bold text-exito">
                <span className="h-2 w-2 animate-pulse rounded-full bg-lechuga" /> Rige ahora
              </span>
            )}
          </p>
          <p className="text-[13px] text-texto-2">
            {describir(o, productos)} · {cuandoRige(o)}
          </p>
        </div>
        <Interruptor activo={o.activo} etiqueta="Activa" disabled={pendiente} onCambiar={(v) => correr(() => cambiarOferta(o.id, v))} />
        <button type="button" className={claseBotonSuave} onClick={onAbrir}>
          {abierta ? "Cerrar" : "Editar"}
        </button>
        {confirmar ? (
          <span className="flex items-center gap-2 text-[13px]">
            ¿Borrar?
            <button type="button" className="font-bold text-aviso hover:underline" disabled={pendiente} onClick={() => correr(() => borrarOferta(o.id))}>
              Sí
            </button>
            <button type="button" className="text-texto-2 hover:underline" onClick={() => setConfirmar(false)}>
              No
            </button>
          </span>
        ) : (
          <button type="button" className="h-9 w-9 rounded-md text-texto-2 hover:bg-superficie-2 hover:text-aviso" onClick={() => setConfirmar(true)} aria-label={`Borrar ${o.nombre}`}>
            🗑
          </button>
        )}
      </div>
      {o.activo && (
        <div className="flex flex-wrap items-center gap-3 px-3 pb-3 [&>div]:min-w-0 [&>div]:flex-1">
          <a href={rutaImagenPromo(o, productos)} target="_blank" rel="noopener noreferrer" title="Así sale al compartir el link. Toca para verla grande.">
            {/* eslint-disable-next-line @next/next/no-img-element -- ya viene armada y liviana */}
            <img src={rutaImagenPromo(o, productos)} alt={`Imagen que sale al compartir ${o.nombre}`} width={120} height={63} loading="lazy" className="h-[63px] w-[120px] rounded border border-linea object-cover" />
          </a>
          <Compartir compacto url={`${sitio}/promos/${o.slug}`} titulo={`${o.nombre} · Inka Burger`} texto={`${o.nombre} en Inka Burger 🍔 ${cuandoRige(o)}`} />
        </div>
      )}
      {error && <p className="px-3 pb-3 text-[14px] font-semibold text-aviso">{error}</p>}
      {abierta && (
        <div className="despliega border-t border-linea p-4">
          <FormOferta o={o} productos={productos} onListo={onAbrir} />
        </div>
      )}
    </div>
  );
}

const minutos = (t: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);

/** Un instante como "AAAA-MM-DDTHH:MM" en hora de Chile (lo que muestra un campo datetime-local). */
function localDeChile(d: Date) {
  const { fecha, minutos: m } = horaDeChile(d);
  return `${fecha}T${hhmm(m)}`;
}
const sumarHoras = (local: string, horas: number) => {
  const d = instanteDeChile(local.slice(0, 10), Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16)));
  return d ? localDeChile(new Date(d.getTime() + horas * 3_600_000)) : "";
};
const DURACIONES = [1, 2, 3, 4, 6];

function FormOferta({ o, productos, onListo }: { o?: OfertaFila; productos: ProductoOpcion[]; onListo: () => void }) {
  const [f, setF] = useState({
    nombre: o?.nombre ?? "",
    tipo: o?.tipo ?? ("precio" as TipoOferta),
    producto: o?.producto_id ?? "",
    precio: o?.precio_oferta ? String(o.precio_oferta) : "",
    porcentaje: o?.porcentaje ? String(o.porcentaje) : "",
    desde: o?.desde ?? "",
    hasta: o?.hasta ?? "",
    dias: o?.dias ?? ([] as number[]),
    horaDesde: o?.hora_desde !== null && o?.hora_desde !== undefined ? hhmm(o.hora_desde) : "",
    horaHasta: o?.hora_hasta !== null && o?.hora_hasta !== undefined ? hhmm(o.hora_hasta) : "",
    flash: !!o?.fin,
    inicio: o?.inicio ? localDeChile(new Date(o.inicio)) : "",
    fin: o?.fin ? localDeChile(new Date(o.fin)) : "",
  });
  const { pendiente, error, hecho, correr } = useAccion("panel/ofertas/guardar");
  // La foto elegida se sube al guardar. "quitar" vuelve a la del producto.
  const [foto, setFoto] = useState<{ archivo: File; vista: string } | "quitar" | null>(null);
  const [idCreada, setIdCreada] = useState<string>();
  const id = o?.id ?? idCreada;
  const propia = foto === "quitar" ? null : (foto?.vista ?? o?.foto ?? null);
  const vista = propia ?? fotoDePromo({ producto_id: f.producto || null } as Oferta, productos);

  async function guardar() {
    const r = await guardarOferta({
      id,
      nombre: f.nombre,
      tipo: f.tipo,
      producto_id: f.producto || null,
      precio_oferta: f.tipo === "precio" ? Number(f.precio) || null : null,
      porcentaje: f.tipo === "porcentaje" ? Number(f.porcentaje) || null : null,
      ...(f.flash
        ? { desde: null, hasta: null, dias: null, hora_desde: null, hora_hasta: null, inicio: f.inicio || null, fin: f.fin || null }
        : {
            desde: f.desde || null,
            hasta: f.hasta || null,
            dias: f.dias.length ? f.dias : null,
            hora_desde: minutos(f.horaDesde),
            hora_hasta: f.horaHasta === "00:00" ? 1440 : minutos(f.horaHasta),
            inicio: null,
            fin: null,
          }),
    });
    if (r.error || !r.id || !foto) return r;
    // Si la foto falla, la oferta ya quedó creada: al reintentar se edita esa y no se crea otra.
    setIdCreada(r.id);
    const fd = new FormData();
    fd.set("ofertaId", r.id);
    if (foto !== "quitar") fd.set("foto", await achicarFoto(foto.archivo));
    const r2 = await cambiarFotoOferta(fd);
    if (!r2.error) setFoto(null);
    return r2;
  }
  const pon = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const prod = productos.find((p) => p.id === f.producto);
  const ahorro = f.tipo === "precio" && prod && Number(f.precio) ? prod.precio - Number(f.precio) : 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tipo de oferta">
        {(Object.keys(TIPOS) as TipoOferta[]).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={f.tipo === t}
            onClick={() => pon("tipo", t)}
            className={`rounded-md border-2 px-3 py-2.5 text-left transition-colors ${f.tipo === t ? "border-destaque bg-corona/15" : "border-linea hover:border-texto-2"}`}
          >
            <span className={`block font-display text-[22px] leading-none ${f.tipo === t ? "text-destaque" : ""}`}>{TIPOS[t].titulo}</span>
            <span className="mt-1 block text-[12px] text-texto-2">{TIPOS[t].detalle}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Etiqueta texto="Nombre (lo ve el cliente)">
          <input value={f.nombre} onChange={(e) => pon("nombre", e.target.value)} placeholder={f.tipo === "2x1" ? "Martes 2x1" : f.tipo === "porcentaje" ? "Happy hour 20%" : "Clásica a luca menos"} maxLength={60} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Producto">
          <select value={f.producto} onChange={(e) => pon("producto", e.target.value)} className={claseCampo}>
            <option value="">{f.tipo === "porcentaje" ? "Toda la carta" : "Elige…"}</option>
            {productos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} · {pesos(p.precio)}
              </option>
            ))}
          </select>
        </Etiqueta>
        {f.tipo === "precio" && (
          <Etiqueta texto="Precio de oferta" ayuda={ahorro > 0 ? `El cliente ahorra ${pesos(ahorro)}` : undefined}>
            <input value={f.precio} onChange={(e) => pon("precio", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
        )}
        {f.tipo === "porcentaje" && (
          <Etiqueta texto="Descuento (%)">
            <input value={f.porcentaje} onChange={(e) => pon("porcentaje", e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" className={claseCampo} />
          </Etiqueta>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-md border border-dashed border-linea p-3">
        {vista ? (
          // eslint-disable-next-line @next/next/no-img-element -- puede ser un archivo recién elegido, que aún no está en el servidor
          <img src={vista} alt="" className="h-20 w-20 rounded-md object-cover" />
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-md bg-superficie-2 text-[12px] text-texto-2">Sin foto</span>
        )}
        <div className="min-w-0 flex-1 basis-[12rem] text-[13px] text-texto-2">
          <b className="block text-[14px] text-texto">{propia ? "Foto propia de la promo" : f.producto ? "Usa la foto del producto" : "Usa la foto de la burger destacada"}</b>
          Sale en la página y al compartir el link por WhatsApp o Instagram. Sirve la del teléfono: se achica sola.
        </div>
        <label className={`${claseBotonSuave} cursor-pointer focus-within:ring-2 focus-within:ring-destaque`}>
          {propia ? "Cambiar foto" : "Subir foto propia"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const a = e.target.files?.[0];
              if (a) setFoto({ archivo: a, vista: URL.createObjectURL(a) });
              e.target.value = "";
            }}
          />
        </label>
        {propia && (
          <button type="button" className={claseBotonSuave} onClick={() => setFoto(o?.foto ? "quitar" : null)}>
            Quitar
          </button>
        )}
      </div>

      <div className={`rounded-md border-2 p-3 transition-colors ${f.flash ? "border-destaque bg-corona/10" : "border-linea"}`}>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={f.flash}
            onChange={(e) => {
              const on = e.target.checked;
              const inicio = f.inicio || localDeChile(new Date());
              setF((x) => ({ ...x, flash: on, inicio, fin: x.fin || sumarHoras(inicio, 2) }));
            }}
            className="mt-1 h-5 w-5 accent-[var(--color-destaque)]"
          />
          <span>
            <span className="block font-display text-[22px] leading-none">⚡ Promo flash</span>
            <span className="mt-1 block text-[13px] text-texto-2">Empieza a una hora y dura unas pocas horas («2x1 solo por 2 horas»). En el sitio sale con cuenta regresiva y, al terminar, se apaga sola.</span>
          </span>
        </label>
        {f.flash && (
          <div className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Etiqueta texto="Empieza">
                <input type="datetime-local" value={f.inicio} onChange={(e) => pon("inicio", e.target.value)} className={claseCampo} />
              </Etiqueta>
              <Etiqueta texto="Termina">
                <input type="datetime-local" value={f.fin} onChange={(e) => pon("fin", e.target.value)} className={claseCampo} />
              </Etiqueta>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[13px] text-texto-2">Dura:</span>
              {DURACIONES.map((h) => {
                const fin = f.inicio ? sumarHoras(f.inicio, h) : "";
                const on = !!fin && fin === f.fin;
                return (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={on}
                    onClick={() => f.inicio && pon("fin", fin)}
                    className={`h-9 rounded-md border px-3 text-[13px] font-semibold transition-colors ${on ? "border-corona bg-corona text-carbon" : "border-linea text-texto-2 hover:text-texto"}`}
                  >
                    {h} {h === 1 ? "hora" : "horas"}
                  </button>
                );
              })}
              <button type="button" onClick={() => setF((x) => ({ ...x, inicio: localDeChile(new Date()), fin: sumarHoras(localDeChile(new Date()), 2) }))} className="ml-auto text-[13px] font-semibold text-destaque hover:underline">
                Empezar ahora
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={`rounded-md border border-linea p-3 ${f.flash ? "hidden" : ""}`}>
        <p className="text-[13px] font-semibold text-texto/85">¿Cuándo rige? (todo opcional: vacío = siempre)</p>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Días">
          {DIAS.map((d, i) => {
            const n = i + 1;
            const on = f.dias.includes(n);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => pon("dias", on ? f.dias.filter((x) => x !== n) : [...f.dias, n].sort())}
                className={`h-9 w-12 rounded-md border text-[13px] font-semibold transition-colors ${on ? "border-corona bg-corona text-carbon" : "border-linea text-texto-2 hover:text-texto"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <Etiqueta texto="Desde la hora">
            <input type="time" value={f.horaDesde} onChange={(e) => pon("horaDesde", e.target.value)} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Hasta la hora">
            <input type="time" value={f.horaHasta} onChange={(e) => pon("horaHasta", e.target.value)} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Desde el día">
            <input type="date" value={f.desde} onChange={(e) => pon("desde", e.target.value)} className={claseCampo} />
          </Etiqueta>
          <Etiqueta texto="Hasta el día">
            <input type="date" value={f.hasta} onChange={(e) => pon("hasta", e.target.value)} className={claseCampo} />
          </Etiqueta>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente}
          onClick={() =>
            correr(
              guardar,
              () => {
                if (!o) onListo();
              },
            )
          }
        >
          {pendiente ? "Guardando…" : o ? "Guardar oferta" : "Crear oferta"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}

function FilaCupon({ c, sitio, hoy }: { c: CuponFila; sitio: string; hoy: string | null }) {
  const { pendiente, error, correr } = useAccion("panel/cupones/fila");
  const [editar, setEditar] = useState(false);
  const vencido = !!(hoy && c.hasta && hoy > c.hasta);
  const agotado = c.usos_max !== null && c.usos >= c.usos_max;
  return (
    <div className={`rounded-lg border border-linea bg-superficie ${c.activo && !vencido && !agotado ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-4 p-3">
        <span className="rounded-md border-2 border-dashed border-destaque px-3 py-1 font-mono text-[16px] font-bold tracking-[0.1em] text-destaque">{c.codigo}</span>
        <div className="min-w-0 flex-1 basis-[14rem] text-[14px]">
          <p className="font-semibold">
            {c.tipo === "porcentaje" ? `${c.valor}% de descuento` : `${pesos(c.valor)} de descuento`}
            {c.minimo > 0 && <span className="font-normal text-texto-2"> · compra mínima {pesos(c.minimo)}</span>}
          </p>
          <p className="text-[13px] text-texto-2">
            Usado {c.usos}
            {c.usos_max ? ` de ${c.usos_max}` : ""} veces
            {c.hasta ? ` · vence el ${c.hasta.split("-").reverse().join("-")}` : ""}
            {c.pedidos > 0 && ` · trajo ${pesos(c.vendido)} en ventas por ${pesos(c.descontado)} descontados`}
          </p>
        </div>
        {vencido && <Insignia clase="bg-tomate/30 text-aviso">Vencido</Insignia>}
        {agotado && <Insignia clase="bg-tomate/30 text-aviso">Sin usos</Insignia>}
        <Interruptor activo={c.activo} etiqueta="Activo" disabled={pendiente} onCambiar={(v) => correr(() => cambiarCupon(c.codigo, v))} />
        <button type="button" className={claseBotonSuave} onClick={() => setEditar(!editar)}>
          {editar ? "Cerrar" : "Editar"}
        </button>
      </div>
      {c.activo && !vencido && !agotado && (
        <div className="px-3 pb-3">
          <Compartir
            compacto
            url={`${sitio}/promos?cupon=${c.codigo}`}
            titulo={`Código ${c.codigo} · Inka Burger`}
            texto={`${c.tipo === "porcentaje" ? `${c.valor}%` : pesos(c.valor)} de descuento en Inka Burger con el código ${c.codigo} 🍔`}
          />
        </div>
      )}
      {error && <p className="px-3 pb-3 text-[14px] font-semibold text-aviso">{error}</p>}
      {editar && (
        <div className="despliega border-t border-linea p-4">
          <FormCupon c={c} onListo={() => setEditar(false)} />
        </div>
      )}
    </div>
  );
}

function FormCupon({ c, onListo }: { c?: CuponFila; onListo: () => void }) {
  const [f, setF] = useState({
    codigo: c?.codigo ?? "",
    tipo: c?.tipo ?? ("porcentaje" as "porcentaje" | "monto"),
    valor: c ? String(c.valor) : "",
    minimo: c ? String(c.minimo) : "",
    desde: c?.desde ?? "",
    hasta: c?.hasta ?? "",
    usos: c?.usos_max ? String(c.usos_max) : "",
    porCliente: c ? (c.por_cliente ? String(c.por_cliente) : "") : "1",
  });
  const { pendiente, error, hecho, correr } = useAccion("panel/cupones/guardar");
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Etiqueta texto="Código">
          <input
            value={f.codigo}
            onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
            disabled={!!c}
            maxLength={20}
            placeholder="INKA10"
            className={`${claseCampo} font-mono tracking-[0.1em]`}
          />
        </Etiqueta>
        <Etiqueta texto="Tipo">
          <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as "porcentaje" | "monto" })} className={claseCampo}>
            <option value="porcentaje">Porcentaje</option>
            <option value="monto">Monto fijo ($)</option>
          </select>
        </Etiqueta>
        <Etiqueta texto={f.tipo === "porcentaje" ? "Descuento (%)" : "Descuento ($)"}>
          <input value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Compra mínima ($)">
          <input value={f.minimo} onChange={(e) => setF({ ...f, minimo: e.target.value.replace(/\D/g, "") })} inputMode="numeric" placeholder="0" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Desde el día">
          <input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Hasta el día">
          <input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Máximo de usos" ayuda="Vacío = sin límite">
          <input value={f.usos} onChange={(e) => setF({ ...f, usos: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
        <Etiqueta texto="Usos por persona" ayuda="Por teléfono o correo. Vacío = sin límite">
          <input value={f.porCliente} onChange={(e) => setF({ ...f, porCliente: e.target.value.replace(/\D/g, "") })} inputMode="numeric" className={claseCampo} />
        </Etiqueta>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={claseBoton}
          disabled={pendiente}
          onClick={() =>
            correr(
              () =>
                guardarCupon({
                  codigo: f.codigo,
                  tipo: f.tipo,
                  valor: Number(f.valor) || 0,
                  minimo: Number(f.minimo) || 0,
                  desde: f.desde || null,
                  hasta: f.hasta || null,
                  usos_max: Number(f.usos) || null,
                  por_cliente: Number(f.porCliente) || null,
                  nuevo: !c,
                }),
              onListo,
            )
          }
        >
          {pendiente ? "Guardando…" : c ? "Guardar código" : "Crear código"}
        </button>
        <Aviso error={error} hecho={hecho} />
      </div>
    </div>
  );
}
