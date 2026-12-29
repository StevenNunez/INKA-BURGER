"use client";

import { useEffect, useState } from "react";

const PARTES = [
  ["días", 86_400, Infinity],
  ["horas", 3600, 24],
  ["min", 60, 60],
  ["seg", 1, 60],
] as const;

/** Lo que falta para la apertura. Depende del reloj: en el servidor sale con guiones, del mismo tamaño. */
export default function CuentaApertura({ fin }: { fin: string }) {
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => {
    const mirar = () => setAhora(Date.now());
    const t0 = setTimeout(mirar, 0);
    const t = setInterval(mirar, 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, []);
  const resto = ahora === null ? null : Math.max(0, Math.floor((Date.parse(fin) - ahora) / 1000));
  if (resto === 0) return <p className="font-display text-[40px] leading-none text-destaque">¡Es hoy! Estamos prendiendo la plancha.</p>;
  const dias = resto === null ? null : Math.floor(resto / 86_400);
  return (
    <div role="timer" aria-label={dias === null ? "Cuenta regresiva" : dias > 0 ? `Faltan ${dias} ${dias === 1 ? "día" : "días"}` : "Falta menos de un día"} className="grid max-w-md grid-cols-4 gap-2 sm:gap-3">
      {PARTES.map(([nombre, segundos, vuelta]) => {
        const n = resto === null ? null : Math.floor(resto / segundos) % vuelta;
        return (
          <div key={nombre} aria-hidden="true" className="border-2 border-tinta bg-papel pt-2.5 pb-1.5 text-center text-tinta shadow-[4px_4px_0_var(--color-tinta)]">
            <span className="block font-display text-[clamp(38px,11vw,56px)] leading-none text-contorno tabular-nums">{n === null ? "--" : String(n).padStart(2, "0")}</span>
            <span className="font-mono text-[11px] font-bold tracking-[0.12em] uppercase">{nombre}</span>
          </div>
        );
      })}
    </div>
  );
}
