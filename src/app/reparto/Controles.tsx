"use client";

import { useState, useTransition } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { aceptarEnvio, activarme, quieroRepartir, soltarEnvio } from "./acciones";

const CAMPO = "w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] text-texto focus:border-destaque focus:outline-none focus:ring-2 focus:ring-destaque/40";
const BOTON = "boton-duro flex min-h-14 w-full items-center justify-center border-2 border-tinta bg-corona px-5 font-display text-[28px] tracking-[0.04em] text-carbon disabled:opacity-60";

function useHacer(donde: string) {
  const [ocupado, iniciar] = useTransition();
  const [error, setError] = useState("");
  const hacer = (que: () => Promise<{ error?: string }>) =>
    iniciar(async () => {
      setError("");
      try {
        setError((await que()).error ?? "");
      } catch (e) {
        setError(mensajeParaPersona(e, `reparto/${donde}`));
      }
    });
  return { ocupado, hacer, error: error && <p role="alert" className="mt-3 font-semibold text-aviso">{error}</p> };
}

export function Inscribirme({ nombre: n0, telefono: t0 }: { nombre: string; telefono: string }) {
  const [f, setF] = useState({ nombre: n0, telefono: t0, vehiculo: "", mayor: false });
  const { ocupado, hacer, error } = useHacer("postular");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        hacer(() => quieroRepartir(f));
      }}
      className="mt-6 space-y-4 rounded-lg border border-linea bg-superficie p-5"
    >
      <h2 className="font-display text-[32px] leading-none">Tus datos</h2>
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-semibold">Nombre y apellido</span>
        <input name="nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" maxLength={60} className={CAMPO} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-semibold">Teléfono</span>
        <input name="telefono" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} inputMode="tel" autoComplete="tel" placeholder="+56 9 1234 5678" maxLength={20} className={CAMPO} />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-[15px] font-semibold">¿En qué repartes?</legend>
        <div className="grid grid-cols-3 gap-2">
          {(["moto", "auto", "bicicleta"] as const).map((v) => (
            <label key={v} className={`flex h-12 cursor-pointer items-center justify-center rounded-md border-2 font-semibold capitalize has-focus-visible:outline-2 ${f.vehiculo === v ? "border-destaque bg-corona/20" : "border-linea"}`}>
              <input type="radio" name="vehiculo" value={v} checked={f.vehiculo === v} onChange={() => setF({ ...f, vehiculo: v })} className="sr-only" />
              {v}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-11 items-start gap-3 text-[15px]">
        <input type="checkbox" name="mayor" checked={f.mayor} onChange={(e) => setF({ ...f, mayor: e.target.checked })} className="mt-1 h-5 w-5 shrink-0 accent-corona" />
        Reparto por mi cuenta, soy mayor de 18 y, si uso moto o auto, tengo mi licencia y los papeles al día. Uso los datos del cliente solo para entregarle su pedido.
      </label>
      <button disabled={ocupado} className={BOTON}>
        {ocupado ? "Enviando…" : "Quiero repartir"}
      </button>
      {error}
    </form>
  );
}

export function Activo({ activo, hasta }: { activo: boolean; hasta: string }) {
  const { ocupado, hacer, error } = useHacer("activarme");
  return (
    <section className={`mt-6 rounded-lg border-2 p-5 ${activo ? "border-exito" : "border-linea bg-superficie"}`}>
      <p className="font-display text-[34px] leading-none">{activo ? <span className="text-exito">● Estás activo</span> : "Estás desconectado"}</p>
      <p className="mt-1 text-[15px] text-texto-2">{activo ? `Te llegan los envíos nuevos. La conexión se apaga sola a las ${hasta}.` : "Conéctate cuando quieras repartir. Te desconectas cuando quieras."}</p>
      {activo ? (
        <button type="button" disabled={ocupado} onClick={() => hacer(() => activarme(false))} className="mt-3 min-h-12 w-full rounded-md border-2 border-linea font-semibold hover:border-destaque disabled:opacity-60">
          {ocupado ? "Guardando…" : "Desconectarme"}
        </button>
      ) : (
        <button type="button" disabled={ocupado} onClick={() => hacer(() => activarme(true))} className={`${BOTON} mt-4`}>
          {ocupado ? "Conectando…" : "Estoy activo"}
        </button>
      )}
      {error}
    </section>
  );
}

export function Aceptar({ id }: { id: string }) {
  const { ocupado, hacer, error } = useHacer("aceptar");
  return (
    <>
      <button type="button" disabled={ocupado} onClick={() => hacer(() => aceptarEnvio(id))} className={`${BOTON} mt-3`}>
        {ocupado ? "Aceptando…" : "Lo llevo yo"}
      </button>
      {error}
    </>
  );
}

export function Soltar({ id }: { id: string }) {
  const { ocupado, hacer, error } = useHacer("soltar");
  return (
    <>
      <button type="button" disabled={ocupado} onClick={() => window.confirm("¿Dejar este envío? Se lo ofrecemos a otra persona.") && hacer(() => soltarEnvio(id))} className="mt-2 min-h-11 text-[15px] text-texto-2 underline underline-offset-4 hover:text-texto">
        {ocupado ? "Soltando…" : "No puedo llevarlo"}
      </button>
      {error}
    </>
  );
}
