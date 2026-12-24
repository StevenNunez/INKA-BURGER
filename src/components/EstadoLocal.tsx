"use client";

import { useEffect, useState } from "react";
import { opcionesDeAgenda, textoEstado, type Ajustes } from "@/lib/local";

/** "● ABIERTO · HASTA 23:00", calculado en el navegador para que no quede viejo. */
export default function EstadoLocal({ ajustes, className = "" }: { ajustes: Ajustes; className?: string }) {
  const [estado, setEstado] = useState<{ abierto: boolean; texto: string; agenda: boolean } | null>(null);
  useEffect(() => {
    const revisar = () => setEstado({ ...textoEstado(ajustes), agenda: opcionesDeAgenda(ajustes).length > 0 });
    revisar();
    const t = setInterval(revisar, 60_000);
    return () => clearInterval(t);
  }, [ajustes]);
  if (estado === null) return <span className={className}>&nbsp;</span>;
  return (
    <span className={`inline-flex items-center gap-2 font-mono text-[12px] font-bold tracking-[0.14em] uppercase ${className}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${estado.abierto ? "bg-lechuga" : "bg-aviso"}`} aria-hidden="true" />
      {estado.texto}
      {!estado.abierto && estado.agenda && " · puedes agendar"}
    </span>
  );
}
