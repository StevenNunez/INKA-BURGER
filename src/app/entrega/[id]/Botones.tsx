"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { avanzar } from "./acciones";

export default function Botones({ id, token, siguiente }: { id: string; token: string; siguiente: "en_camino" | "entregado" }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function tocar() {
    setOcupado(true);
    setError("");
    try {
      const r = await avanzar(id, token, siguiente);
      if (r.error) setError(r.error);
      router.refresh();
    } catch (e) {
      setError(mensajeParaPersona(e, "entrega/avanzar"));
    }
    setOcupado(false);
  }
  return (
    <div className="mt-6">
      <button type="button" disabled={ocupado} onClick={() => void tocar()} className="boton-duro flex h-20 w-full items-center justify-center border-2 border-tinta bg-corona font-display text-[34px] tracking-[0.04em] text-carbon">
        {ocupado ? "Guardando…" : siguiente === "en_camino" ? "Voy saliendo" : "Entregado"}
      </button>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-aviso">
          {error}
        </p>
      )}
    </div>
  );
}
