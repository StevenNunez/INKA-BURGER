"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Punto } from "@/lib/despacho";

/** El punto queda fijo al centro y lo que se mueve es el mapa: en el teléfono el dedo no tapa la casa. */
export default function Mapa({ punto, onMover }: { punto: Punto; onMover: (p: Punto) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const propio = useRef(false); // el movimiento lo hizo el código, no la persona
  const avisar = useRef(onMover);
  useEffect(() => {
    avisar.current = onMover;
  }, [onMover]);

  useEffect(() => {
    if (!caja.current) return;
    const m = L.map(caja.current, { scrollWheelZoom: "center", touchZoom: "center", doubleClickZoom: "center", inertia: false, minZoom: 12, maxZoom: 19 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' }).addTo(m);
    m.on("moveend", () => {
      if (propio.current) return;
      const c = m.getCenter();
      avisar.current({ lat: c.lat, lon: c.lng });
    });
    mapa.current = m;
    return () => {
      m.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    let c: L.LatLng | null = null;
    try {
      c = m.getCenter();
    } catch {} // todavía no tiene vista
    if (c && Math.abs(c.lat - punto.lat) < 1e-6 && Math.abs(c.lng - punto.lon) < 1e-6) return;
    propio.current = true;
    m.setView([punto.lat, punto.lon], 17, { animate: false });
    propio.current = false;
  }, [punto.lat, punto.lon]);

  return (
    <div className="relative isolate h-72 overflow-hidden rounded-md border border-linea">
      <div ref={caja} className="h-full w-full" role="application" aria-label="Mapa: muévelo hasta que el punto quede sobre tu casa" />
      <svg viewBox="0 0 32 42" className="pointer-events-none absolute top-1/2 left-1/2 z-[1000] h-11 -translate-x-1/2 -translate-y-full drop-shadow" aria-hidden="true">
        <path d="M16 41C16 41 30 25 30 15.500A14 14 0 1 0 2 15.500C2 25 16 41 16 41Z" fill="#B7150F" stroke="#1C0F0A" strokeWidth="2" />
        <circle cx="16" cy="15.500" r="5" fill="#FFF8EC" />
      </svg>
    </div>
  );
}
