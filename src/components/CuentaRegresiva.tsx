"use client";

import { useEffect, useState } from "react";

const dos = (n: number) => String(n).padStart(2, "0");

/**
 * "Quedan 1:23:45" para una promo flash. Depende del reloj, así que se dibuja
 * en el navegador (en el servidor sale vacío) y se renueva cada segundo.
 */
export default function CuentaRegresiva({ fin, className = "" }: { fin: string; className?: string }) {
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => {
    const t0 = setTimeout(() => setAhora(Date.now()), 0);
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);

  if (ahora === null) return <span className={className} aria-hidden="true">&nbsp;</span>;
  const quedan = Math.max(0, Math.floor((Date.parse(fin) - ahora) / 1000));
  if (quedan === 0) return <span className={className}>Terminó</span>;
  const h = Math.floor(quedan / 3600);
  const m = Math.floor((quedan % 3600) / 60);
  const s = quedan % 60;
  return (
    <span className={`tabular-nums ${className}`} role="timer" aria-label={`Quedan ${h} horas y ${m} minutos`}>
      Quedan {h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${m}:${dos(s)}`}
    </span>
  );
}
