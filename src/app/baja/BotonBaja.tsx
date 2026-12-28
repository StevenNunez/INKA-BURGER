"use client";

import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { darDeBaja } from "./acciones";

export default function BotonBaja({ email, token }: { email: string; token: string }) {
  const [estado, setEstado] = useState<"" | "guardando" | "listo">("");
  const [error, setError] = useState("");
  async function tocar() {
    setEstado("guardando");
    try {
      const r = await darDeBaja(email, token);
      setError(r.error ?? "");
      setEstado(r.error ? "" : "listo");
    } catch (e) {
      setError(mensajeParaPersona(e, "baja"));
      setEstado("");
    }
  }
  if (estado === "listo") return <p role="status" className="mt-8 text-[18px] font-semibold text-exito">✓ Listo, no te escribimos más ofertas.</p>;
  return (
    <>
      <button type="button" disabled={estado !== ""} onClick={() => void tocar()} className="boton-duro mt-8 inline-flex min-h-14 items-center border-2 border-tinta bg-corona px-8 font-display text-[26px] tracking-[0.04em] text-carbon">
        {estado ? "Guardando…" : "Sí, no me escriban"}
      </button>
      {error && <p role="alert" className="mt-3 font-semibold text-aviso">{error}</p>}
    </>
  );
}
