import Image from "next/image";
import BotonAgregar from "./BotonAgregar";
import Sticker from "./Sticker";
import { pesos } from "@/lib/dinero";
import type { Producto } from "@/lib/tipos";

/**
 * Tarjeta de la carta. `papel` (sobre fondo claro, borde recto, sombra dura)
 * para las burgers; `oscura` (tostado, borde, radio 8) para los sándwiches.
 * En el teléfono es horizontal (foto a la izquierda) para que la carta no sea eterna.
 */
export default function TarjetaProducto({ p, tono = "papel" }: { p: Producto; tono?: "papel" | "oscura" }) {
  const papel = tono === "papel";
  const v = p.vitrina ?? { precio: p.precio, antes: null, oferta: null, dosPorUno: false };
  return (
    <article
      className={`flex h-full flex-row sm:flex-col ${
        papel ? "border-2 border-tinta bg-papel text-tinta shadow-[4px_4px_0_var(--color-tinta)] sm:shadow-[6px_6px_0_var(--color-tinta)]" : "overflow-hidden rounded-lg border border-linea bg-superficie text-texto"
      }`}
    >
      <div className={`relative w-[38%] max-w-40 shrink-0 overflow-hidden sm:aspect-[4/3] sm:w-auto sm:max-w-none ${papel ? "border-r-2 border-tinta sm:border-r-0 sm:border-b-2" : ""}`}>
        {p.foto ? (
          <Image
            src={p.foto}
            alt={p.nombre}
            fill
            sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 160px"
            className={`object-cover transition-[filter] duration-500 ${p.agotado ? "grayscale" : ""}`}
          />
        ) : (
          <div className="greca grid h-full place-items-center">
            <div className="text-center">
              <Image src="/marca/inka-isotipo.png" alt="" width={110} height={86} className="mx-auto h-auto w-16 opacity-90 sm:w-24" />
              <p className="mt-2 hidden font-mono text-[12px] font-bold tracking-[0.14em] text-papel uppercase sm:block">Foto en camino</p>
            </div>
          </div>
        )}
        {p.etiqueta && (
          <span className="absolute top-2 left-2 origin-top-left scale-[0.8] sm:top-3 sm:left-3 sm:scale-100">
            <Sticker tono={p.etiqueta === "XXL" ? "tomate" : "corona"} giro={-4}>
              {p.etiqueta}
            </Sticker>
          </span>
        )}
        {v.oferta && !p.agotado && (
          <span className="absolute right-2 bottom-2 origin-bottom-right scale-[0.8] sm:right-3 sm:bottom-3 sm:scale-100">
            <Sticker tono="tomate" giro={5}>
              {v.dosPorUno ? "2x1" : "Oferta"}
            </Sticker>
          </span>
        )}
        {p.agotado && (
          <span className="absolute inset-0 grid place-items-center bg-carbon/45">
            <Sticker tono="papel" giro={-6} className="scale-[0.8] sm:scale-100">
              Agotado por hoy
            </Sticker>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:gap-3 sm:p-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <h3 className={`font-display text-[25px] leading-[0.95] sm:text-[32px] ${papel ? "text-contorno" : "text-texto"}`}>{p.nombre}</h3>
          <p className={`shrink-0 font-display text-[22px] leading-none sm:pt-1 sm:text-right sm:text-[26px] ${papel ? "text-tinta" : "text-destaque"}`}>
            {v.antes && <s className={`mr-2 text-[16px] sm:mr-0 sm:block sm:text-[17px] ${papel ? "text-tinta/55" : "text-texto-2"}`}>{pesos(v.antes)}</s>}
            {pesos(v.precio)}
          </p>
        </div>
        {v.oferta && <p className={`-mt-1 text-[13px] font-bold ${papel ? "text-tomate" : "text-exito"}`}>{v.oferta}</p>}
        {p.incluye && p.incluye.length > 0 && (
          <ul className={`text-[13px] sm:text-[14px] ${papel ? "text-tinta/80" : "text-texto-2"}`}>
            {p.incluye.map((x) => (
              <li key={x.productoId}>
                {x.cantidad} × {x.nombre}
              </li>
            ))}
          </ul>
        )}
        <p className={`line-clamp-3 flex-1 text-[14px] leading-[1.45] sm:line-clamp-none sm:text-[16px] sm:leading-[1.5] ${papel ? "text-tinta/85" : "text-texto-2"}`}>{p.descripcion}</p>
        <BotonAgregar productoId={p.id} nombre={p.nombre} agotado={p.agotado} texto={p.categoria === "burger" ? "¡La quiero!" : "¡Lo quiero!"} />
      </div>
    </article>
  );
}
