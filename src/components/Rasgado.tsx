/**
 * Borde de papel rasgado entre secciones. Es un SVG con el
 * color de la sección que viene; los picos salen de una semilla fija, así el
 * dibujo es igual en el servidor y en el navegador.
 */
function picos(semilla: number, ancho = 1440, alto = 28, paso = 18) {
  let s = semilla;
  const azar = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const puntos: string[] = [`0,${alto}`];
  for (let x = 0; x <= ancho; x += paso) puntos.push(`${x},${Math.round(4 + azar() * (alto - 10))}`);
  puntos.push(`${ancho},${alto}`);
  return puntos.join(" ");
}

export default function Rasgado({
  color,
  semilla = 7,
  volteado = false,
  className = "",
}: {
  /** Color de la sección de abajo (o de arriba, si va volteado). */
  color: string;
  semilla?: number;
  volteado?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 28"
      preserveAspectRatio="none"
      className={`pointer-events-none block h-[18px] w-full sm:h-[28px] ${volteado ? "rotate-180" : ""} ${className}`}
    >
      <polygon points={picos(semilla)} fill={color} />
    </svg>
  );
}
