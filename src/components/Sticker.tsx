import type { ReactNode } from "react";

const TONOS = {
  tomate: "bg-tomate text-white",
  corona: "bg-corona text-carbon",
  papel: "bg-papel text-contorno",
  carbon: "bg-carbon text-corona",
} as const;

/** Etiqueta tipo sticker, girada, con sombra dura. */
export default function Sticker({
  children,
  tono = "corona",
  giro = -3,
  className = "",
}: {
  children: ReactNode;
  tono?: keyof typeof TONOS;
  giro?: number;
  className?: string;
}) {
  return (
    <span
      style={{ transform: `rotate(${giro}deg)` }}
      className={`inline-block px-3 pt-1.5 pb-1 font-display text-[19px] leading-none tracking-[0.04em] shadow-[3px_3px_0_rgba(36,20,12,0.55)] ${TONOS[tono]} ${className}`}
    >
      {children}
    </span>
  );
}
