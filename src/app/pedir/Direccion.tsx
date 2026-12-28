"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { distanciaAlLocal, kmTexto, type Punto, zonaPara } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import type { Sugerencia } from "@/lib/direcciones";
import { mensajeParaPersona } from "@/lib/errores";
import { NEGOCIO } from "@/lib/negocio";
import type { Zona } from "@/lib/tipos";

const Mapa = dynamic(() => import("./Mapa"), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-md bg-superficie-2" aria-busy="true" /> });

export type Entrega = { direccion: string; detalle: string; lat: number | null; lon: number | null; confirmada: boolean };

const BOTON = "min-h-11 rounded-md border-2 border-linea px-4 text-[15px] font-semibold hover:border-texto-2 disabled:opacity-50";

/** Dirección de entrega: se escribe, se ubica en el mapa y de ahí sale el valor del despacho. */
export default function Direccion({ valor, onCambiar, zonas, error, claseCampo }: { valor: Entrega; onCambiar: (v: Partial<Entrega>) => void; zonas: Zona[]; error?: string; claseCampo: string }) {
  const [lugares, setLugares] = useState<Sugerencia[]>([]);
  const [estado, setEstado] = useState<"" | "buscando" | "sin-resultados">("");
  const [aviso, setAviso] = useState("");
  const [ubicando, setUbicando] = useState(false);
  const pedido = useRef(0);
  const punto: Punto | null = valor.lat !== null && valor.lon !== null ? { lat: valor.lat, lon: valor.lon } : null;
  const ubicada = !!punto;
  const texto = valor.direccion.trim();

  // Busca cuando la persona deja de escribir. Con el punto ya puesto no hace falta.
  useEffect(() => {
    const n = ++pedido.current;
    if (ubicada || texto.length < 4) return;
    const t = setTimeout(async () => {
      setEstado("buscando");
      setAviso("");
      try {
        const r = await fetch("/api/direccion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: texto }) });
        const d = (await r.json().catch(() => ({}))) as { lugares?: Sugerencia[]; error?: string };
        if (n !== pedido.current) return;
        setLugares(d.lugares ?? []);
        setEstado(d.lugares?.length ? "" : "sin-resultados");
        if (d.error) setAviso(d.error);
      } catch (e) {
        if (n !== pedido.current) return;
        setLugares([]);
        setEstado("sin-resultados");
        setAviso(mensajeParaPersona(e, "pedir/direccion"));
      }
    }, 400);
    return () => clearTimeout(t);
  }, [texto, ubicada]);

  const escribir = (direccion: string) => {
    if (direccion.trim().length < 4) {
      setLugares([]);
      setEstado("");
    }
    // Agregar o corregir el número no pierde el punto; cambiar de calle, sí.
    const calle = (s: string) => s.replace(/\s*\d+\D?$/, "").trim().toLowerCase();
    if (ubicada && calle(direccion).length > 2 && calle(direccion) === calle(valor.direccion)) onCambiar({ direccion, confirmada: false });
    else onCambiar({ direccion, lat: null, lon: null, confirmada: false });
  };
  const elegir = (l: Sugerencia) => {
    setLugares([]);
    onCambiar({ direccion: l.texto, lat: l.lat, lon: l.lon, confirmada: l.exacta });
  };
  const miUbicacion = () => {
    setUbicando(true);
    setAviso("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUbicando(false);
        onCambiar({ lat: coords.latitude, lon: coords.longitude, confirmada: false });
      },
      () => {
        setUbicando(false);
        setAviso("No pudimos ver tu ubicación. Mueve el mapa hasta tu casa.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const km = punto ? distanciaAlLocal(punto) : 0;
  const zona = punto ? zonaPara(zonas, km) : null;

  return (
    <div className="space-y-4">
      <div>
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold">Calle y número</span>
          <input
            name="direccion"
            value={valor.direccion}
            onChange={(e) => escribir(e.target.value)}
            autoComplete="off"
            maxLength={120}
            aria-invalid={!!error}
            aria-describedby="ayuda-direccion"
            placeholder="Avenida del Mar 2500"
            className={claseCampo}
          />
        </label>
        <p id="ayuda-direccion" className={`mt-1.5 text-[13px] ${error ? "font-semibold text-aviso" : "text-texto-2"}`} role={error ? "alert" : undefined}>
          {error ?? "Escríbela y elígela de la lista: el despacho se calcula solo."}
        </p>
        <div aria-live="polite">
          {!ubicada && estado === "buscando" && <p className="mt-2 text-[14px] text-texto-2">Buscando…</p>}
          {!ubicada && estado !== "buscando" && texto.length >= 4 && lugares.length > 0 && (
            <ul className="mt-2 divide-y divide-linea overflow-hidden rounded-md border border-linea bg-fondo">
              {lugares.map((l) => (
                <li key={`${l.texto}${l.sector}`}>
                  <button type="button" onClick={() => elegir(l)} className="block min-h-12 w-full px-3.5 py-2 text-left hover:bg-superficie-2">
                    <span className="block font-semibold">{l.texto}</span>
                    <span className="block text-[13px] text-texto-2">{l.sector}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!ubicada && estado === "sin-resultados" && texto.length >= 4 && <p className="mt-2 text-[14px] text-texto-2">{aviso || "No encontramos esa calle. Revisa cómo está escrita o márcala en el mapa."}</p>}
        </div>
        {!ubicada && texto.length >= 4 && estado !== "buscando" && (
          <button type="button" onClick={() => onCambiar({ ...NEGOCIO.centroMapa, confirmada: false })} className={`${BOTON} mt-3`}>
            Marcarla en el mapa
          </button>
        )}
      </div>

      {punto && (
        <div className="space-y-3">
          <p className="text-[15px]">{valor.confirmada ? "Si el punto no está justo en tu casa, mueve el mapa." : <b>Mueve el mapa hasta que el punto quede sobre tu casa.</b>}</p>
          <Mapa punto={punto} onMover={(p) => onCambiar(p)} />
          <div className="flex flex-wrap gap-2">
            {!valor.confirmada && (
              <button type="button" onClick={() => onCambiar({ confirmada: true })} className="boton-duro min-h-12 border-2 border-tinta bg-corona px-5 font-display text-[22px] tracking-[0.04em] text-carbon">
                Aquí es mi casa
              </button>
            )}
            <button type="button" onClick={miUbicacion} disabled={ubicando} className={BOTON}>
              {ubicando ? "Ubicando…" : "Usar mi ubicación"}
            </button>
          </div>
          {aviso && <p className="text-[14px] font-semibold text-aviso">{aviso}</p>}
          {valor.confirmada && (
            <p aria-live="polite" className={`rounded-md border-2 p-3 text-[16px] font-semibold ${zona ? "border-exito" : "border-aviso text-aviso"}`}>
              {zona ? `Despacho: ${pesos(zona.costo)} · a ${kmTexto(km)} del local` : `Todavía no llegamos hasta ahí: queda a ${kmTexto(km)} del local.`}
            </p>
          )}
        </div>
      )}

      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold">Depto, casa o referencia (opcional)</span>
        <input value={valor.detalle} onChange={(e) => onCambiar({ detalle: e.target.value })} maxLength={120} placeholder="Torre B, depto 21. Portón negro" className={claseCampo} />
      </label>
    </div>
  );
}
