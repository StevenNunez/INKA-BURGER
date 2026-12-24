"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { completarEntrada } from "@/app/mi-cuenta/acciones";
import { mensajeParaPersona } from "@/lib/errores";

/** Con sesión abierta, un pedido hecho sin ella se guarda en la cuenta con un toque (nunca solo: el enlace puede ser de otra persona). */
export default function GuardarPedido({ pedido }: { pedido: { id: string; t: string } }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  async function guardar() {
    setOcupado(true);
    setError("");
    try {
      const r = await completarEntrada(pedido);
      if (r.error) setError(r.error);
      else router.refresh();
    } catch (e) {
      setError(mensajeParaPersona(e, "pedido/guardar"));
    }
    setOcupado(false);
  }
  return (
    <div className="mt-6">
      <button type="button" disabled={ocupado} onClick={() => void guardar()} className="min-h-12 w-full rounded-md border-2 border-linea px-4 font-semibold hover:border-destaque disabled:opacity-60">
        Guardar este pedido en mi cuenta
      </button>
      {error && <p role="alert" className="mt-2 text-[14px] font-semibold text-aviso">{error}</p>}
    </div>
  );
}
