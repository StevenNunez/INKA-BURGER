"use client";

import { useFormStatus } from "react-dom";

export default function BotonAprobar() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="boton-duro h-14 w-full border-2 border-tinta bg-corona px-6 font-display text-[26px] tracking-[0.05em] text-carbon disabled:opacity-60">
      {pending ? "Aprobando…" : "Aprobar el pago"}
    </button>
  );
}
