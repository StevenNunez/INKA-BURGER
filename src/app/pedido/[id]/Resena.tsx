"use client";

import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { dejarResena } from "./acciones";

const COMO = ["", "Muy mal", "Mal", "Más o menos", "Bien", "¡Buenísimo!"];

export default function Resena({ id, token }: { id: string; token?: string }) {
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError("");
    try {
      const r = await dejarResena(id, token, estrellas, comentario);
      if (r.error) setError(r.error);
    } catch (x) {
      setError(mensajeParaPersona(x, "pedido/resena"));
    }
    setOcupado(false);
  }
  return (
    <form onSubmit={enviar} className="mt-8 rounded-lg border-2 border-linea bg-superficie p-5">
      <fieldset>
        <legend className="font-display text-[30px] leading-none">¿Qué tal estuvo?</legend>
        <div className="mt-3 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded has-focus-visible:outline-2">
              <input type="radio" name="estrellas" className="sr-only" checked={estrellas === n} onChange={() => setEstrellas(n)} aria-label={`${n} de 5: ${COMO[n]}`} />
              <span aria-hidden="true" className={`grid h-12 w-11 place-items-center text-[38px] leading-none ${n <= estrellas ? "text-destaque" : "text-linea"}`}>
                ★
              </span>
            </label>
          ))}
          <span className="ml-2 text-[15px] font-semibold">{COMO[estrellas]}</span>
        </div>
      </fieldset>
      {estrellas > 0 && (
        <div className="despliega mt-3">
          <textarea
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            maxLength={500}
            rows={3}
            aria-label="Cuéntanos más"
            placeholder={estrellas <= 3 ? "Cuéntanos qué pasó, para arreglarlo" : "¿Algo que quieras contarnos? (opcional)"}
            className="w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] focus:border-destaque focus:outline-none"
          />
          <button disabled={ocupado} className="boton-duro mt-3 flex min-h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[23px] tracking-[0.04em] text-carbon">
            {ocupado ? "Enviando…" : "Enviar"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-aviso">
          {error}
        </p>
      )}
    </form>
  );
}
