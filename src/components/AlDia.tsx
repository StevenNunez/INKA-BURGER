"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Vuelve a pedir la página cada `cada` milisegundos, y al volver a ella (la app queda abierta por detrás). 0 = quieta. */
export default function AlDia({ cada }: { cada: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!cada) return;
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), cada);
    const alVolver = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cada, router]);
  return null;
}
