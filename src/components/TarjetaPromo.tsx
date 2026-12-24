import Image from "next/image";
import Link from "next/link";
import BotonAgregar from "./BotonAgregar";
import CuentaRegresiva from "./CuentaRegresiva";
import Sticker from "./Sticker";
import { pesos } from "@/lib/dinero";
import { cuandoRige, esFlash } from "@/lib/ofertas";
import type { Oferta, Producto } from "@/lib/tipos";

/** "2x1", "-20%" o "-$1.000": lo que va en el sticker. */
export function selloPromo(o: Oferta, p?: Producto) {
  if (o.tipo === "2x1") return "2x1";
  if (o.tipo === "porcentaje") return `-${o.porcentaje}%`;
  return p && o.precio_oferta ? `-${pesos(p.precio - o.precio_oferta)}` : "Oferta";
}

/** Una línea que explica la promo: "Llevas 2 Inka Clásica y pagas 1". */
export function detallePromo(o: Oferta, p?: Producto) {
  if (o.tipo === "2x1") return p ? `Llevas 2 ${p.nombre} y pagas 1` : "Lleva 2, paga 1";
  if (o.tipo === "porcentaje") return p ? `${o.porcentaje}% de descuento en ${p.nombre}` : `${o.porcentaje}% de descuento en toda la carta`;
  return p ? `${p.nombre} a ${pesos(o.precio_oferta ?? p.precio)}` : o.nombre;
}

/** Cuánto se paga con la promo y, si baja, cuánto costaba. Null si es de toda la carta. */
export function precioPromo(o: Oferta, p?: Producto) {
  const precio = p ? (o.tipo === "precio" ? (o.precio_oferta ?? p.precio) : o.tipo === "porcentaje" ? Math.round((p.precio * (100 - (o.porcentaje ?? 0))) / 100) : p.precio) : null;
  return { precio, antes: p && precio !== null && precio < p.precio ? p.precio : null };
}

/**
 * La tarjeta de una promo en /promos: foto, sello, precio, cuándo rige, cuenta
 * regresiva si es flash y el botón para sumarla al pedido. `vigente = false` la
 * muestra apagada ("más tarde hoy" o ya terminada), sin botón.
 */
export default function TarjetaPromo({ o, p, foto, vigente = true, grande = false }: { o: Oferta; p?: Producto; foto: string | null; vigente?: boolean; grande?: boolean }) {
  const { precio, antes } = precioPromo(o, p);

  return (
    <article
      className={`flex flex-col overflow-hidden border-2 border-tinta bg-papel text-tinta shadow-[5px_5px_0_var(--color-tinta)] sm:flex-row ${grande ? "sm:min-h-[340px]" : ""}`}
    >
      <div className={`relative aspect-[4/3] shrink-0 border-b-2 border-tinta sm:aspect-auto sm:border-r-2 sm:border-b-0 ${grande ? "sm:w-[48%]" : "sm:w-[42%]"}`}>
        {foto ? (
          <Image src={foto} alt={p?.nombre ?? o.nombre} fill sizes={grande ? "(min-width: 640px) 520px, 100vw" : "(min-width: 640px) 360px, 100vw"} className={`object-cover ${vigente ? "" : "grayscale"}`} priority={grande} />
        ) : (
          <div className="greca grid h-full min-h-44 place-items-center">
            <Image src="/marca/inka-isotipo.png" alt="" width={110} height={86} className="h-auto w-24" />
          </div>
        )}
        <span className="absolute top-3 left-3">
          <Sticker tono="tomate" giro={-6} className={grande ? "text-[30px]" : "text-[24px]"}>
            {selloPromo(o, p)}
          </Sticker>
        </span>
        {esFlash(o) && (
          <span className="absolute right-3 bottom-3">
            <Sticker tono="corona" giro={4}>⚡ Flash</Sticker>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-6">
        <div>
          <h3 className={`font-display leading-[0.92] text-contorno ${grande ? "text-[clamp(40px,7vw,60px)]" : "text-[34px]"}`}>{o.nombre}</h3>
          <p className="mt-2 text-[16px] font-semibold text-tinta/85">{detallePromo(o, p)}</p>
        </div>

        {precio !== null && (
          <p className="font-display text-[34px] leading-none">
            {antes && <s className="mr-3 text-[20px] text-tinta/75">{pesos(antes)}</s>}
            {pesos(precio)}
            {o.tipo === "2x1" && <span className="ml-2 font-sans text-[14px] font-semibold text-tinta/70">por las dos</span>}
          </p>
        )}

        <div className="text-[14px] text-tinta/80">
          {vigente && o.fin ? (
            <CuentaRegresiva fin={o.fin} className="inline-block rounded-md bg-tomate px-2.5 py-1 font-mono text-[15px] font-bold text-white" />
          ) : (
            <p>{cuandoRige(o)}</p>
          )}
        </div>

        <div className="mt-auto pt-1">
          {!vigente ? (
            <p className="text-[14px] font-semibold text-tomate">Todavía no rige: guarda el link y vuelve a la hora.</p>
          ) : p ? (
            <BotonAgregar productoId={p.id} nombre={p.nombre} agotado={p.agotado} grande={grande} cuantas={o.tipo === "2x1" ? 2 : 1} texto={o.tipo === "2x1" ? "¡Quiero mi 2x1!" : "¡La quiero!"} />
          ) : (
            <Link href="/#burgers" transitionTypes={["nav-back"]} className="boton-duro inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[23px] tracking-[0.05em] text-carbon">
              Elegir de la carta
            </Link>
          )}
          {vigente && o.tipo === "2x1" && p && <p className="mt-2 text-[13px] text-tinta/70">Suma las 2 a tu pedido: la segunda sale gratis al pagar.</p>}
        </div>
      </div>
    </article>
  );
}
