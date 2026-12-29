"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { calcular, useCarrito, type ExtraCarrito, type ItemCarrito } from "@/components/Carrito";
import { CLAVE_CUPON } from "@/components/CuponDelLink";
import { guardarDatos, leerDatos } from "@/lib/datos-guardados";
import { distanciaAlLocal, kmTexto, tieneNumero, zonaPara } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { mensajeParaPersona } from "@/lib/errores";
import { abiertoAhora, agendaConEspacio, bloqueParaAhora, demoraTexto, extraVigente, opcionesDeAgenda, preventaDe, textoEstado, type Ajustes, type Ocupados } from "@/lib/local";
import { fechaDeRegreso, hhmm, NEGOCIO } from "@/lib/negocio";
import { momentoDeChile } from "@/lib/ofertas";
import { AGREGADOS_POR_UNIDAD, type Carta, type MedioPago } from "@/lib/tipos";
import { anotarPagando, guardarUltimoPedido, leerUltimaCompra } from "@/lib/ultimo-pedido";
import Direccion from "./Direccion";


type Form = {
  nombre: string;
  telefono: string;
  email: string;
  apodo: string;
  direccion: string;
  detalle: string;
  lat: number | null;
  lon: number | null;
  /** La persona (o un número exacto) confirmó el punto del mapa. */
  confirmada: boolean;
  cuando: "ahora" | "agendado";
  fecha: string;
  minutos: string;
  salsaIncluida: string;
  notas: string;
  aceptaPublicidad: boolean;
  medio: MedioPago;
};

type CuponAplicado = { codigo: string; descuento: number; texto: string };

/** Mientras no se lee el carrito (servidor e hidratación) no se mira el reloj: no se muestra nada que dependa de él. */
const SIN_RELOJ = { fecha: "2000-01-01", minutos: 0, dia: 1, ahora: 0 };

function Bloque({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-linea bg-superficie p-5 sm:p-6">
      <h2 className="flex items-baseline gap-3 font-display text-[32px] leading-none">
        <span className="font-mono text-[13px] font-bold tracking-[0.14em] text-destaque">0{n}</span>
        {titulo}
      </h2>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

const claseCampo =
  "w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] text-texto placeholder:text-texto-2/70 focus:border-destaque focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-destaque/40 aria-[invalid=true]:border-aviso";

function Campo({ etiqueta, error, children, ayuda }: { etiqueta: string; error?: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] font-semibold text-texto/90">{etiqueta}</span>
      {children}
      {ayuda && !error && <span className="mt-1 block text-[14px] text-texto-2">{ayuda}</span>}
      {error && <span className="mt-1 block text-[14px] font-semibold text-aviso">{error}</span>}
    </label>
  );
}

function Opcion({ activa, onClick, titulo, detalle }: { activa: boolean; onClick: () => void; titulo: string; detalle: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`flex-1 rounded-md border-2 px-4 py-3 text-left transition-colors ${activa ? "border-destaque bg-corona/15" : "border-linea hover:border-texto-2"}`}
    >
      <span className={`block font-display text-[26px] leading-none ${activa ? "text-destaque" : "text-texto"}`}>{titulo}</span>
      <span className="mt-1 block text-[14px] text-texto-2">{detalle}</span>
    </button>
  );
}

/** En el orden en que aparecen en la página: el primero es al que se lleva a la persona. */
const ORDEN = ["salsaIncluida", "direccion", "fecha", "nombre", "telefono", "email", "medio"] as const;

/** `tarjeta`: "prueba" es el equipo del local con el pago simulado; "no", todavía no hay cómo pagar con tarjeta. */
export default function Pedir({ carta, ajustes, ocupados, tarjeta }: { carta: Carta; ajustes: Ajustes; ocupados: Ocupados; tarjeta: "si" | "prueba" | "no" }) {
  const transfiere = !!ajustes.transferencia?.activa;
  const conTarjeta = tarjeta !== "no" || !transfiere;
  const sinPago = tarjeta === "no" && !transfiere;
  /** Pedido anticipado: todo es para el día de la apertura. */
  const preventa = preventaDe(ajustes);
  const router = useRouter();
  const c = useCarrito();
  // El formulario recién se muestra con el carrito ya leído (en el navegador), así que
  // leer aquí los datos guardados y la hora no choca con lo que dibujó el servidor.
  const [f, setF] = useState<Form>(() => {
    const base: Form = {
      nombre: "",
      telefono: "",
      email: "",
      apodo: "",
      direccion: "",
      detalle: "",
      lat: null,
      lon: null,
      confirmada: false,
      cuando: "ahora",
      fecha: "",
      minutos: "",
      salsaIncluida: "",
      notas: "",
      aceptaPublicidad: false,
      medio: conTarjeta ? "mercadopago" : "transferencia",
    };
    if (typeof window === "undefined") return base;
    try {
      const guardado = leerDatos();
      return { ...base, ...(guardado ?? {}), ...(preventa ? { cuando: "agendado" as const, fecha: preventa.fecha } : abiertoAhora(ajustes) ? {} : { cuando: "agendado" as const }) };
    } catch {
      return base;
    }
  });
  const [errores, setErrores] = useState<Partial<Record<keyof Form | "general" | "cupon", string>>>({});
  const [codigo, setCodigo] = useState("");
  const [cupon, setCupon] = useState<CuponAplicado | null>(null);
  const [revisandoCupon, setRevisandoCupon] = useState(false);
  const [enviando, setEnviando] = useState(false);
  // El total que dijo el servidor si no coincidía con el de pantalla; vale mientras no cambie el pedido.
  const [totalServidor, setTotalServidor] = useState<{ firma: string; total: number } | null>(null);
  // Una promo puede empezar o terminar con la página abierta: se vuelve a mirar el reloj cada 10 segundos.
  const [tic, setTic] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTic((n) => n + 1), 10_000);
    return () => clearInterval(t);
  }, []);
  // Se recalcula al cambiar de modo: así la lista de horas no queda vieja si la página estuvo abierta mucho rato.
  const agenda = useMemo(
    () =>
      (c.listo ? opcionesDeAgenda(ajustes) : [])
        // Las horas con la plancha llena no se ofrecen.
        .map((d) => ({ ...d, horas: d.horas.filter((m) => agendaConEspacio(ajustes, ocupados, d.fecha, m)) }))
        .filter((d) => d.horas.length),
    [c.listo, f.cuando, ajustes, ocupados], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const abierto = useMemo(() => (c.listo ? !preventa && abiertoAhora(ajustes) : true), [c.listo, f.cuando, tic, ajustes]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Cuánto se atrasa uno "para ahora" por los que ya están en la plancha. Null: está llena. */
  const cupo = useMemo(() => (c.listo ? bloqueParaAhora(ajustes, ocupados) : { atraso: 0 }), [c.listo, tic, ajustes, ocupados]); // eslint-disable-line react-hooks/exhaustive-deps
  const demora = useMemo(() => (c.listo ? demoraTexto(ajustes, new Date(), cupo?.atraso) : ajustes.demora.delivery), [c.listo, tic, ajustes, cupo]); // eslint-disable-line react-hooks/exhaustive-deps
  const conDemanda = c.listo && ((cupo?.atraso ?? 0) > 0 || extraVigente(ajustes) > 0);
  // En pausa sin hora de vuelta: ni ahora ni agendado.
  const sinPedidos = c.listo && !abierto && agenda.length === 0;

  const pon = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrores((e) => ({ ...e, [k]: undefined, general: undefined }));
  };

  // Las ofertas dependen del día y la hora: se mira el reloj con el carrito ya leído (en el navegador).
  const momento = useMemo(() => (c.listo ? momentoDeChile() : SIN_RELOJ), [c.listo, tic]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuenta = useMemo(() => calcular(carta, c.items, c.extras, momento), [carta, c.items, c.extras, momento]);
  const km = f.lat !== null && f.lon !== null ? distanciaAlLocal({ lat: f.lat, lon: f.lon }) : null;
  const zona = f.confirmada && km !== null ? zonaPara(carta.zonas, km) : null;
  const despacho = zona?.costo ?? 0;
  const descuento = cupon ? Math.min(cupon.descuento, cuenta.subtotal) : 0;
  const firma = JSON.stringify([c.items.map((i) => [i.productoId, i.cantidad, i.agregados]), c.extras, cupon?.codigo, zona?.id]);
  const total = totalServidor?.firma === firma ? totalServidor.total : cuenta.subtotal - descuento + despacho;

  async function revisarCupon(cod: string, subtotal: number) {
    setRevisandoCupon(true);
    setErrores((e) => ({ ...e, cupon: undefined }));
    try {
      const r = await fetch("/api/cupon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: cod, subtotal }) });
      const d = (await r.json().catch(() => ({}))) as Partial<CuponAplicado> & { error?: string };
      if (!r.ok || !d.codigo) {
        setCupon(null);
        setErrores((e) => ({ ...e, cupon: d.error ?? "No pudimos revisar el código." }));
      } else setCupon({ codigo: d.codigo, descuento: d.descuento ?? 0, texto: d.texto ?? "" });
    } catch (e) {
      setCupon(null);
      setErrores((x) => ({ ...x, cupon: mensajeParaPersona(e, "pedir/cupon") }));
    } finally {
      setRevisandoCupon(false);
    }
  }

  // Si cambia lo que lleva, el descuento del cupón se vuelve a calcular con el subtotal nuevo.
  const codigoAplicado = cupon?.codigo;
  useEffect(() => {
    if (codigoAplicado) void revisarCupon(codigoAplicado, cuenta.subtotal);
  }, [cuenta.subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Un código que llegó por un link de redes (/promos?cupon=…) se aplica solo, una vez que hay algo que descontar.
  const hayQueCobrar = cuenta.subtotal > 0;
  useEffect(() => {
    if (!hayQueCobrar || codigoAplicado || preventa) return;
    const t = setTimeout(() => {
      let cod: string | null = null;
      try {
        cod = localStorage.getItem(CLAVE_CUPON);
        localStorage.removeItem(CLAVE_CUPON);
      } catch {}
      if (!cod) return;
      setCodigo(cod);
      void revisarCupon(cod, cuenta.subtotal);
    }, 0);
    return () => clearTimeout(t);
  }, [hayQueCobrar]); // eslint-disable-line react-hooks/exhaustive-deps
  const dia = agenda.find((d) => d.fecha === f.fecha);

  function revisar(): boolean {
    const e: typeof errores = {};
    if (f.nombre.trim().length < 2) e.nombre = "Escribe tu nombre.";
    if (!/^\+?\d{8,15}$/.test(f.telefono.replace(/[\s()-]/g, ""))) e.telefono = "Escribe un teléfono válido, por ejemplo +56 9 1234 5678.";
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = "Ese correo no se ve bien.";
    if (f.direccion.trim().length < 5) e.direccion = "Escribe la dirección de entrega.";
    else if (!tieneNumero(f.direccion)) e.direccion = "Falta el número de la casa. Si no tiene, escribe s/n.";
    else if (km === null) e.direccion = "Elige tu dirección de la lista o márcala en el mapa.";
    else if (!f.confirmada) e.direccion = "Confirma el punto en el mapa con «Aquí es mi casa».";
    else if (!zona) e.direccion = `Todavía no llegamos a esa dirección: queda a ${kmTexto(km)} del local.`;
    if (f.cuando === "agendado" && (!f.fecha || f.minutos === "")) e.fecha = "Elige el día y la hora.";
    if (f.cuando === "ahora" && !abierto) e.fecha = `${textoEstado(ajustes).texto}.`;
    if (f.cuando === "ahora" && abierto && !cupo) e.fecha = "Estamos a tope en este momento. Agenda tu pedido para un poco más tarde.";
    if (!f.salsaIncluida) e.salsaIncluida = "Elige tu salsa de regalo.";
    if (cuenta.agotados.length) e.general = `${cuenta.agotados.join(" y ")} se agotó por hoy. Quítalo para seguir.`;
    setErrores(e);
    return !Object.keys(e).length;
  }

  /** Espera a que el aviso esté dibujado y lo deja a la vista. */
  const mostrarFalta = () => void setTimeout(() => document.querySelector("#boleta [role=alert]")?.scrollIntoView({ block: "center" }), 50);

  async function pagar() {
    if (enviando) return;
    if (!revisar()) return mostrarFalta();
    setEnviando(true);
    try {
      const { nombre, apodo, telefono, email, direccion, detalle, lat, lon, confirmada } = f;
      guardarDatos({ nombre, apodo, telefono, email, direccion, detalle, lat, lon, confirmada });
      const r = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre,
          telefono,
          email: email.trim() || undefined,
          apodo: apodo.trim() || undefined,
          direccion,
          direccionDetalle: detalle.trim() || undefined,
          lat,
          lon,
          cuando: f.cuando,
          fecha: f.cuando === "agendado" ? f.fecha : undefined,
          minutos: f.cuando === "agendado" ? Number(f.minutos) : undefined,
          salsaIncluida: f.salsaIncluida,
          notas: f.notas.trim() || undefined,
          items: c.items.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad, nota: i.nota?.trim() || undefined, agregados: i.agregados?.filter((a) => a.cantidad > 0 && carta.agregados.some((g) => g.id === a.id)) })),
          extras: c.extras,
          cupon: cupon?.codigo,
          aceptaPublicidad: f.aceptaPublicidad,
          medio: f.medio,
          totalEsperado: total,
        }),
      });
      const datos = (await r.json().catch(() => ({}))) as { pago?: string; seguimiento?: string; error?: string; campo?: keyof Form | "cupon"; total?: number };
      if (!r.ok || !datos.pago) {
        if (r.status === 409 && datos.total !== undefined) {
          setTotalServidor({ firma, total: datos.total });
          router.refresh(); // trae la carta con los precios nuevos
        }
        if (datos.campo === "fecha") router.refresh(); // el local cambió su horario o pausó: trae lo nuevo
        setErrores(datos.campo ? { [datos.campo]: datos.error } : { general: datos.error ?? "No pudimos crear tu pedido. Prueba de nuevo." });
        setEnviando(false);
        mostrarFalta();
        return;
      }
      if (datos.seguimiento) {
        guardarUltimoPedido(datos.seguimiento);
        anotarPagando(datos.seguimiento);
      }
      window.location.href = datos.pago;
    } catch (e) {
      setErrores({ general: mensajeParaPersona(e, "pedir/pagar") });
      setEnviando(false);
    }
  }

  /** Todo lo que falta, para mostrarlo junto al botón: el campo puede estar muy arriba, fuera de la vista. */
  const faltan = Object.entries(errores)
    .filter(([k, texto]) => texto && k !== "general" && k !== "cupon")
    .sort(([a], [b]) => (ORDEN as readonly string[]).indexOf(a) - (ORDEN as readonly string[]).indexOf(b));
  function llevarA(campo: string) {
    const bloque = document.getElementById(`paso-${campo}`) ?? document.querySelector<HTMLElement>(`[name="${campo}"]`);
    bloque?.scrollIntoView({ block: "center" });
    document.querySelector<HTMLElement>(`[name="${campo}"]`)?.focus({ preventScroll: true });
  }

  if (!c.listo) return <div className="mt-10 h-64 animate-pulse rounded-lg bg-superficie" />;

  if (cuenta.lineas.length === 0) {
    return (
      <div className="mt-10 max-w-lg rounded-lg border border-linea bg-superficie p-8">
        <p className="font-display text-[40px] leading-none">Tu pedido está vacío</p>
        <p className="mt-3 text-texto-2">Pasa por la carta y elige tu Inka. Aquí te esperamos.</p>
        <Link href="/#burgers" transitionTypes={["nav-back"]} className="boton-duro mt-6 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[24px] tracking-[0.05em] text-carbon">
          Ver la carta
        </Link>
        <Repetir />
      </div>
    );
  }

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Bloque n={1} titulo="Lo que llevas">
          <ul className="divide-y divide-linea">
            {cuenta.lineas.map((l) => (
              <li key={l.productoId} className="flex gap-4 py-4 first:pt-0">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-fondo">
                  {l.producto.foto ? (
                    <Image src={l.producto.foto} alt="" fill sizes="80px" className="object-cover" />
                  ) : (
                    <Image src="/marca/inka-isotipo.png" alt="" fill sizes="80px" className="object-contain p-2" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <p className="font-display text-[26px] leading-none">{l.producto.nombre}</p>
                    <p className="text-right font-display text-[22px] leading-none text-destaque">
                      {l.monto < l.sinOferta && <s className="mr-2 text-[17px] text-texto-2">{pesos(l.sinOferta)}</s>}
                      {pesos(l.monto)}
                    </p>
                  </div>
                  {l.oferta && (
                    <p className="mt-1 text-[13px] font-semibold text-exito">
                      {l.oferta}
                      {l.gratis ? ` · ${l.gratis} de regalo` : ""}
                    </p>
                  )}
                  {l.producto.categoria !== "combo" && carta.agregados.length > 0 && (
                    <details className="mt-2" open={l.agregados.length > 0}>
                      <summary className="flex min-h-10 cursor-pointer items-center text-[15px] font-semibold text-destaque">+ Agrégale algo</summary>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {carta.agregados.map((g) => {
                          const n = l.agregados.find((a) => a.id === g.id)?.cantidad ?? 0;
                          return (
                            <div key={g.id} className={`flex items-center gap-1 rounded-full border px-1 ${n ? "border-destaque" : "border-linea"}`}>
                              <button type="button" onClick={() => c.ponerAgregado(l.productoId, g.id, n - 1)} disabled={!n} className="h-9 w-8 disabled:opacity-30" aria-label={`Quitar ${g.nombre}`}>
                                −
                              </button>
                              <span className="text-[14px]">
                                {g.nombre} {n ? <b className="text-destaque">×{n}</b> : <span className="text-texto-2">{g.agotado ? "agotado" : pesos(g.precio)}</span>}
                              </span>
                              <button type="button" onClick={() => c.ponerAgregado(l.productoId, g.id, n + 1)} disabled={g.agotado || n >= l.cantidad * AGREGADOS_POR_UNIDAD} className="h-9 w-8 disabled:opacity-30" aria-label={`Sumar ${g.nombre}`}>
                                +
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  )}
                  {l.producto.agotado && <p className="mt-1 text-[14px] font-semibold text-aviso">Se agotó por hoy: quítalo para poder pagar.</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-md border border-linea">
                      <button type="button" onClick={() => c.cambiar(l.productoId, l.cantidad - 1)} className="h-10 w-10 text-xl hover:text-destaque" aria-label={`Quitar una ${l.producto.nombre}`}>
                        −
                      </button>
                      <span className="w-8 text-center font-semibold" aria-live="polite">{l.cantidad}</span>
                      <button type="button" onClick={() => c.cambiar(l.productoId, l.cantidad + 1)} className="h-10 w-10 text-xl hover:text-destaque" aria-label={`Sumar una ${l.producto.nombre}`}>
                        +
                      </button>
                    </div>
                    <input
                      value={l.nota ?? ""}
                      onChange={(e) => c.anotar(l.productoId, e.target.value)}
                      placeholder="¿Sin cebolla? Anótalo aquí"
                      maxLength={140}
                      aria-label={`Nota para ${l.producto.nombre}`}
                      className={`${claseCampo} min-w-0 flex-1 basis-44 py-2`}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="rounded-md border border-dashed border-linea p-4">
            <p className="font-semibold">¿Salsas extra? {pesos(carta.salsas[0]?.precio_extra ?? 0)} cada una</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {carta.salsas.map((s) => {
                const n = c.extras.find((x) => x.salsaId === s.id)?.cantidad ?? 0;
                return (
                  <div key={s.id} className={`flex items-center gap-1 rounded-full border px-1 ${n ? "border-destaque" : "border-linea"}`}>
                    <button type="button" onClick={() => c.cambiarExtra(s.id, n - 1)} disabled={!n} className="h-9 w-8 disabled:opacity-30" aria-label={`Quitar ${s.nombre} extra`}>
                      −
                    </button>
                    <span className="text-[14px]">
                      {s.nombre}
                      {n ? <b className="ml-1 text-destaque">×{n}</b> : null}
                    </span>
                    <button type="button" onClick={() => c.cambiarExtra(s.id, n + 1)} disabled={s.agotado} className="h-9 w-8 disabled:opacity-30" aria-label={`Sumar ${s.nombre} extra`}>
                      +
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </Bloque>

        <Bloque n={2} titulo="Tu salsa de regalo">
          <p className="text-[15px] text-texto-2">Cada pedido incluye un pote de 2 oz. ¿Cuál quieres?</p>
          <div id="paso-salsaIncluida" className="flex flex-wrap gap-2" role="radiogroup" aria-label="Salsa de regalo">
            {carta.salsas.map((s, i) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                name={i === 0 ? "salsaIncluida" : undefined}
                aria-checked={f.salsaIncluida === s.id}
                disabled={s.agotado}
                onClick={() => pon("salsaIncluida", s.id)}
                className={`flex h-12 items-center gap-2 rounded-full border-2 pr-4 pl-2 text-[15px] font-semibold transition-colors ${
                  f.salsaIncluida === s.id ? "border-corona bg-corona text-carbon" : "border-linea hover:border-texto-2 disabled:opacity-40 disabled:hover:border-linea"
                }`}
              >
                <span className="h-7 w-7 rounded-full border border-tinta" style={{ background: s.color }} aria-hidden="true" />
                {s.nombre}
                {s.agotado && <span className="text-[12px] text-aviso">agotada</span>}
              </button>
            ))}
          </div>
          {errores.salsaIncluida && <p className="text-[14px] font-semibold text-aviso">{errores.salsaIncluida}</p>}
        </Bloque>

        <Bloque n={3} titulo="¿Dónde te lo llevamos?">
          <p className="text-[15px] text-texto-2">Trabajamos solo con delivery. {preventa ? `Te lo llevamos el ${fechaDeRegreso(preventa.fecha)}, a la hora que elijas.` : `Llega en ${demora} min.`}{!preventa && conDemanda && <span className="font-semibold text-aviso"> Hay harta demanda en este momento.</span>}</p>
          <Direccion
            valor={f}
            onCambiar={(v) => {
              setF((x) => ({ ...x, ...v }));
              setErrores((e) => ({ ...e, direccion: undefined, general: undefined }));
            }}
            zonas={carta.zonas}
            error={errores.direccion}
            claseCampo={claseCampo}
          />
        </Bloque>

        <Bloque n={4} titulo="¿Para cuándo?">
          {preventa && <p id="paso-fecha" className="text-[17px]">Tu pedido anticipado te llega el <b>{fechaDeRegreso(preventa.fecha)}</b>, el día que volvemos. Elige la hora.</p>}
          {!preventa && (
          <div id="paso-fecha" className="flex flex-col gap-3 sm:flex-row">
            <Opcion
              activa={f.cuando === "ahora"}
              onClick={() => abierto && pon("cuando", "ahora")}
              titulo="Lo antes posible"
              detalle={abierto ? (cupo ? `En ${demora} min` : "A tope por ahora: agenda para más tarde") : textoEstado(ajustes).texto}
            />
            <Opcion activa={f.cuando === "agendado"} onClick={() => pon("cuando", "agendado")} titulo="Agendar" detalle={`Hasta ${NEGOCIO.agendaMaximoDias} días adelante`} />
          </div>
          )}
          {sinPedidos && <p className="text-[15px] font-semibold text-aviso">Por ahora no estamos recibiendo pedidos. Lo que elegiste queda guardado: vuelve en un rato.</p>}
          {f.cuando === "agendado" && !sinPedidos && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Día" error={errores.fecha}>
                <select
                  name="fecha"
                  value={f.fecha}
                  onChange={(e) => {
                    pon("fecha", e.target.value);
                    pon("minutos", "");
                  }}
                  aria-invalid={!!errores.fecha}
                  className={`${claseCampo} capitalize`}
                >
                  <option value="">Elige el día…</option>
                  {agenda.map((d) => (
                    <option key={d.fecha} value={d.fecha}>
                      {d.etiqueta}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Hora">
                <select name="minutos" value={f.minutos} onChange={(e) => pon("minutos", e.target.value)} disabled={!dia} className={`${claseCampo} disabled:opacity-50`}>
                  <option value="">{dia ? "Elige la hora…" : "Primero el día"}</option>
                  {dia?.horas.map((m) => (
                    <option key={m} value={m}>
                      {hhmm(m)}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
          )}
          {f.cuando === "ahora" && errores.fecha && <p className="text-[14px] font-semibold text-aviso">{errores.fecha}</p>}
        </Bloque>

        <Bloque n={5} titulo="Tus datos">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" error={errores.nombre}>
              <input name="nombre" value={f.nombre} onChange={(e) => pon("nombre", e.target.value)} autoComplete="name" maxLength={80} aria-invalid={!!errores.nombre} className={claseCampo} />
            </Campo>
            <Campo etiqueta="Teléfono" error={errores.telefono} ayuda="Te llamamos solo si hay algún problema.">
              <input
                name="telefono"
                value={f.telefono}
                onChange={(e) => pon("telefono", e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                placeholder="+56 9 1234 5678"
                aria-invalid={!!errores.telefono}
                className={claseCampo}
              />
            </Campo>
          </div>
          <Campo etiqueta="Nombre o apodo para tu pedido (opcional)" ayuda="Va escrito en el empaque. Si lo dejas vacío, usamos tu nombre.">
            <input name="apodo" value={f.apodo} onChange={(e) => pon("apodo", e.target.value)} autoComplete="off" maxLength={30} placeholder="El Rey del Tocino" className={claseCampo} />
          </Campo>
          <Campo etiqueta="Correo (opcional)" error={errores.email} ayuda="Para mandarte el comprobante.">
            <input name="email" type="email" value={f.email} onChange={(e) => pon("email", e.target.value)} autoComplete="email" maxLength={120} aria-invalid={!!errores.email} className={claseCampo} />
          </Campo>
          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-linea p-3">
            <input
              type="checkbox"
              name="aceptaPublicidad"
              checked={f.aceptaPublicidad}
              onChange={(e) => pon("aceptaPublicidad", e.target.checked)}
              className="mt-1 h-5 w-5 accent-[var(--color-corona)]"
            />
            <span className="text-[15px]">
              Quiero recibir ofertas de Inka Burger por WhatsApp o correo.
              <span className="block text-[13px] text-texto-2">Opcional. Puedes pedir que te saquemos cuando quieras.</span>
            </span>
          </label>
          <Campo etiqueta="Algo más que debamos saber (opcional)">
            <textarea name="notas" value={f.notas} onChange={(e) => pon("notas", e.target.value)} rows={2} maxLength={300} placeholder="Timbre malo, toca la puerta…" className={claseCampo} />
          </Campo>
        </Bloque>
      </div>

      {/* ---------------------------------------------------------- resumen */}
      <aside id="boleta" className="scroll-mt-20 lg:sticky lg:top-24">
        <div className="bg-papel px-5 pt-5 pb-7 text-tinta shadow-[0_16px_18px_var(--sombra-fuerte)]">
          <p className="flex justify-between font-mono text-[12px] font-bold tracking-[0.12em] uppercase">
            <span>Tu cuenta</span>
            <span>Inka Burger</span>
          </p>
          <hr className="my-3 border-t border-dashed border-tinta/35" />
          <ul className="space-y-1.5 text-[15px]">
            {cuenta.lineas.map((l) => (
              <li key={l.productoId} className="flex justify-between gap-3">
                <span>
                  {l.cantidad} × {l.producto.nombre}
                  {l.oferta && <span className="block text-[12px] font-semibold text-lechuga-osc">{l.oferta}</span>}
                </span>
                <span className="font-semibold">{pesos(l.monto)}</span>
              </li>
            ))}
            {cuenta.lineas.flatMap((l) =>
              l.agregados.map((a) => (
                <li key={`${l.productoId}-${a.id}`} className="flex justify-between gap-3">
                  <span>
                    + {a.cantidad} × {a.nombre} <span className="text-tinta/70">en {l.producto.nombre}</span>
                  </span>
                  <span className="font-semibold">{pesos(a.monto)}</span>
                </li>
              )),
            )}
            {cuenta.extras.map((x) => (
              <li key={x.salsaId} className="flex justify-between gap-3">
                <span>
                  {x.cantidad} × Salsa {x.salsa.nombre}
                </span>
                <span className="font-semibold">{pesos(x.monto)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 text-lechuga-osc">
              <span>1 × Salsa de regalo</span>
              <span className="font-semibold">{pesos(0)}</span>
            </li>
            {preventa && (
              <li className="flex justify-between gap-3 text-lechuga-osc">
                <span>🎁 {preventa.obsequio}</span>
                <span className="font-semibold">{pesos(0)}</span>
              </li>
            )}
            {cupon && descuento > 0 && (
              <li className="flex justify-between gap-3 text-lechuga-osc">
                <span>
                  Cupón {cupon.codigo} <span className="text-[12px]">({cupon.texto})</span>
                </span>
                <span className="font-semibold">−{pesos(descuento)}</span>
              </li>
            )}
            <li className="flex justify-between gap-3">
              <span>Despacho{zona && km !== null ? ` (${kmTexto(km)})` : ""}</span>
              <span className="font-semibold">{zona ? pesos(despacho) : "según tu dirección"}</span>
            </li>
          </ul>
          <hr className="my-3 border-t border-dashed border-tinta/35" />
          <p className="flex items-baseline justify-between">
            <span className="font-display text-[28px]">Total</span>
            <span className="font-display text-[40px] leading-none text-contorno">{pesos(total)}</span>
          </p>

          {cuenta.ahorro > 0 && <p className="mt-2 text-right text-[13px] font-semibold text-lechuga-osc">Te ahorras {pesos(cuenta.ahorro + descuento)}</p>}

          {/* La preventa ya trae su descuento y no se suma con cupones. */}
          {!preventa && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const cod = codigo.trim().toUpperCase();
              if (cod) void revisarCupon(cod, cuenta.subtotal);
            }}
          >
            {cupon ? (
              <p className="flex h-11 flex-1 items-center justify-between rounded-md border-2 border-dashed border-lechuga-osc px-3 text-[14px] font-semibold text-lechuga-osc">
                {cupon.codigo} aplicado
                <button type="button" onClick={() => setCupon(null)} className="text-tinta/70 underline">
                  Quitar
                </button>
              </p>
            ) : (
              <>
                <input
                  name="cupon"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  maxLength={20}
                  placeholder="¿Tienes un código?"
                  aria-label="Código de descuento"
                  aria-invalid={!!errores.cupon}
                  className="h-11 min-w-0 flex-1 rounded-md border-2 border-tinta/30 bg-white px-3 text-[16px] tracking-[0.08em] text-tinta uppercase placeholder:tracking-normal placeholder:normal-case focus:border-tinta focus:outline-none"
                />
                <button type="submit" disabled={revisandoCupon || !codigo} className="h-11 rounded-md border-2 border-tinta px-4 font-display text-[20px] tracking-[0.05em] disabled:opacity-40">
                  {revisandoCupon ? "…" : "Aplicar"}
                </button>
              </>
            )}
          </form>
          )}
          {errores.cupon && <p className="mt-2 text-[13px] font-semibold text-tomate">{errores.cupon}</p>}

          {transfiere && conTarjeta && (
            <fieldset className="mt-4">
              <legend className="text-[14px] font-semibold">¿Cómo quieres pagar?</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(
                  [
                    ["mercadopago", "Tarjeta"],
                    ["transferencia", "Transferencia"],
                  ] as const
                ).map(([medio, nombre]) => (
                  <label key={medio} className={`flex h-12 cursor-pointer items-center justify-center rounded-md border-2 text-[15px] font-semibold has-focus-visible:outline-2 ${f.medio === medio ? "border-tinta bg-corona/40" : "border-tinta/25"}`}>
                    <input type="radio" name="medio" className="sr-only" checked={f.medio === medio} onChange={() => pon("medio", medio)} />
                    {nombre}
                  </label>
                ))}
              </div>
              {errores.medio && <p className="mt-2 text-[13px] font-semibold text-tomate">{errores.medio}</p>}
            </fieldset>
          )}

          {faltan.length > 0 && (
            <div role="alert" className="mt-4 rounded-md border-2 border-tomate px-3 py-2 text-[14px]">
              <p className="font-semibold text-tomate">Falta esto para seguir:</p>
              <ul>
                {faltan.map(([campo, texto]) => (
                  <li key={campo}>
                    <button type="button" onClick={() => llevarA(campo)} className="min-h-10 w-full py-1.5 text-left underline underline-offset-2">
                      {texto}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sinPago && (
            <p className="mt-4 rounded-md border-2 border-tinta/30 px-3 py-2 text-[14px]">
              <b>Estamos por abrir:</b> todavía no se puede pagar en línea. Si eres del equipo y quieres probar,{" "}
              <Link href="/panel/entrar" className="underline underline-offset-2">
                entra con tu cuenta
              </Link>{" "}
              y vuelve aquí.
            </p>
          )}
          {errores.general && <p role="alert" className="mt-4 rounded-md bg-tomate px-3 py-2 text-[14px] font-semibold text-white">{errores.general}</p>}

          <button
            type="button"
            onClick={pagar}
            disabled={enviando || sinPedidos || sinPago || cuenta.agotados.length > 0}
            className="boton-duro mt-5 flex h-14 w-full items-center justify-center gap-2 border-2 border-tinta bg-corona font-display text-[26px] tracking-[0.05em] text-carbon disabled:opacity-60"
          >
            {sinPedidos ? "En pausa por ahora" : enviando ? (f.medio === "transferencia" ? "Creando tu pedido…" : tarjeta === "prueba" ? "Abriendo la prueba…" : "Abriendo Mercado Pago…") : f.medio === "transferencia" ? `Transferir ${pesos(total)}` : tarjeta === "prueba" ? `Compra de prueba ${pesos(total)}` : `Pagar ${pesos(total)}`}
          </button>
          <p className="mt-3 text-center text-[13px] text-tinta/75">
            {f.medio === "transferencia" ? "Te mostramos los datos de la cuenta. Tu pedido entra a la plancha cuando confirmamos la transferencia." : tarjeta === "prueba" ? "Estás con tu cuenta del equipo: el pago es simulado y no se cobra nada." : "Pagas en Mercado Pago, con tarjeta o saldo. Vuelves aquí para seguir tu pedido."}
          </p>
          <p className="mt-2 text-center text-[13px] text-tinta/75">
            Al pagar aceptas los <Link href="/terminos" target="_blank" className="underline underline-offset-2">términos</Link> y la <Link href="/privacidad" target="_blank" className="underline underline-offset-2">política de privacidad</Link>.
          </p>
        </div>
      </aside>
      <BarraPago total={total} unidades={cuenta.lineas.reduce((n, l) => n + l.cantidad, 0)} />
    </div>
  );
}

/** Lo mismo de la última compra en este teléfono. Precios, ofertas y agotados son los de hoy. */
function Repetir() {
  const { reponer } = useCarrito();
  const [compra] = useState(() => leerUltimaCompra<{ items: ItemCarrito[]; extras: ExtraCarrito[] }>());
  if (!compra) return null;
  return (
    <button type="button" onClick={() => reponer(compra)} className="mt-3 flex min-h-12 items-center rounded-md border-2 border-linea px-5 text-[16px] font-semibold hover:border-destaque">
      Repetir mi último pedido
    </button>
  );
}

/**
 * En el teléfono la boleta queda al fondo de la página: esta barra lleva el total siempre a la vista
 * y baja a la boleta con un toque. Se esconde sola cuando la boleta ya se ve.
 */
function BarraPago({ total, unidades }: { total: number; unidades: number }) {
  const [boletaVisible, setBoletaVisible] = useState(true);
  useEffect(() => {
    const boleta = document.getElementById("boleta");
    if (!boleta) return;
    const o = new IntersectionObserver(([e]) => setBoletaVisible(e.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    o.observe(boleta);
    return () => o.disconnect();
  }, []);
  return (
    <div
      aria-hidden={boletaVisible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-tinta bg-papel px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-tinta shadow-[0_-10px_24px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-[var(--ease-salto)] lg:hidden ${
        boletaVisible ? "pointer-events-none translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <p className="min-w-0 flex-1 leading-none">
          <span className="block text-[12px] font-semibold text-tinta/70">
            {unidades} {unidades === 1 ? "producto" : "productos"} · total
          </span>
          <span className="font-display text-[30px] text-contorno">{pesos(total)}</span>
        </p>
        <button
          type="button"
          tabIndex={boletaVisible ? -1 : 0}
          onClick={() => document.getElementById("boleta")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="boton-duro flex h-12 items-center gap-2 border-2 border-tinta bg-corona px-5 font-display text-[22px] tracking-[0.05em] text-carbon"
        >
          Ir a pagar ↓
        </button>
      </div>
    </div>
  );
}
