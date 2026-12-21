"use client";

import { useEffect, useState } from "react";
import { abiertoAhora, hhmm, NEGOCIO } from "@/lib/negocio";

/** "● ABIERTO · HASTA 23:00", calculado en el navegador para que no quede viejo. */
export default function EstadoLocal({ className = "" }: { className?: string }) {
  const [abierto, setAbierto] = useState<boolean | null>(null);
  useEffect(() => {
    const revisar = () => setAbierto(abiertoAhora());
    revisar();
    const t = setInterval(revisar, 60_000);
    return () => clearInterval(t);
  }, []);
  if (abierto === null) return <span className={className}>&nbsp;</span>;
  return (
    <span className={`inline-flex items-center gap-2 font-mono text-[12px] font-bold tracking-[0.14em] uppercase ${className}`}>
      <span className={`h-2 w-2 rounded-full ${abierto ? "bg-lechuga" : "bg-aviso"}`} aria-hidden="true" />
      {abierto ? `Abierto · hasta ${hhmm(NEGOCIO.cierra)}` : `Cerrado · abrimos ${hhmm(NEGOCIO.abre)} · puedes agendar`}
    </span>
  );
}
