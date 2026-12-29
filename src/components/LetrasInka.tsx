"use client";

import type { CSSProperties, PointerEvent } from "react";
import { preload } from "react-dom";

/* «INKA BURGER» del logo, letra por letra. Todas salen del mismo archivo; cada una muestra su pedazo. */
const ARCHIVO = "/marca/inka-letras.webp";
const [W, H] = [1195, 183];
/** Cada cuántos píxeles de alto se anota el borde entre dos letras. */
const PASO = 13;
/** Por dónde se separan las letras, de arriba a abajo: el camino que no cruza ningún trazo. */
const CORTES = [
  [0, 0],
  [71, 71, 71, 71, 71, 71, 71, 71, 71, 71, 71, 71, 71, 71, 67],
  [210, 212, 204, 203, 201, 200, 199, 198, 198, 197, 197, 196, 196, 195, 188],
  [325, 325, 322, 322, 322, 322, 322, 321, 316, 317, 317, 317, 317, 315, 320],
  [448, 448, 448, 448, 448, 448, 448, 448, 448, 448, 448, 448, 448, 448, 442],
  [619, 619, 619, 619, 619, 615, 615, 615, 615, 615, 615, 615, 612, 602, 595],
  [746, 750, 745, 745, 745, 745, 745, 744, 743, 740, 737, 732, 725, 715, 715],
  [855, 855, 855, 855, 855, 849, 846, 845, 845, 845, 847, 852, 861, 864, 855],
  [960, 966, 969, 971, 969, 969, 969, 969, 969, 962, 960, 958, 957, 955, 945],
  [1071, 1074, 1077, 1064, 1064, 1064, 1064, 1064, 1064, 1064, 1064, 1064, 1059, 1058, 1053],
  [W, W],
];

const pc = (n: number) => `${+(n * 100).toFixed(2)}%`;
const borde = (xs: number[]) => xs.map((x, i) => [x, i === xs.length - 1 ? H : i * PASO] as const);

const LETRAS = CORTES.slice(1).map((derecha, i) => {
  const izquierda = CORTES[i];
  const [x, fin] = [Math.min(...izquierda), Math.max(...derecha)];
  const w = fin - x;
  const contorno = [...borde(izquierda), ...borde(derecha).reverse()];
  const zona: CSSProperties = { left: pc(x / W), width: pc(w / W) };
  const dibujo: CSSProperties = {
    backgroundImage: `url(${ARCHIVO})`,
    backgroundSize: `${pc(W / w)} 100%`,
    backgroundPosition: `${pc(x / (W - w))} 0`,
    clipPath: `polygon(${contorno.map(([a, b]) => `${pc((a - x) / w)} ${pc(b / H)}`).join(",")})`,
  };
  return { zona, dibujo };
});

/** El mismo movimiento de la firma de Teo Labs (InteractiveLogo): la letra sigue al mouse, o al dedo. */
function mover(e: PointerEvent<HTMLElement>, i: number) {
  const caja = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - caja.left) / caja.width - 0.5;
  const letra = e.currentTarget.firstElementChild as HTMLElement;
  letra.style.transition = "transform 0.1s ease-out";
  letra.style.transform = `translateY(${Math.sin(i * 0.5 + x * 3) * 4}px) skewX(${x * 10}deg)`;
}
function soltar(e: PointerEvent<HTMLElement>) {
  const letra = e.currentTarget.firstElementChild as HTMLElement;
  letra.style.transition = "transform 0.3s ease-out";
  letra.style.transform = "";
}

/** Es un dibujo: el nombre lo pone quien lo usa (aria-label o texto). El alto sale del ancho. */
export default function LetrasInka({ className = "" }: { className?: string }) {
  preload(ARCHIVO, { as: "image" });
  return (
    <span aria-hidden="true" className={`relative block select-none ${className}`} style={{ aspectRatio: `${W} / ${H}` }}>
      {LETRAS.map(({ zona, dibujo }, i) => (
        <span key={i} className="absolute inset-y-0" style={zona} onPointerEnter={(e) => mover(e, i)} onPointerMove={(e) => mover(e, i)} onPointerLeave={soltar} onPointerCancel={soltar}>
          <span className="block h-full w-full motion-reduce:transform-none!" style={dibujo} />
        </span>
      ))}
    </span>
  );
}
