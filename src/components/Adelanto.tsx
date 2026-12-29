import Image from "next/image";
import Aparece from "./Aparece";
import Rasgado from "./Rasgado";
import type { Carta } from "@/lib/tipos";

/** Un adelanto de la carta, sin precios ni botones: lo que va a haber cuando vuelvan. */
export default function Adelanto({ carta }: { carta: Carta }) {
  const productos = carta.productos.filter((p) => p.categoria !== "combo" && p.foto);
  if (!productos.length) return null;
  return (
    <>
      <Rasgado color="var(--color-papel)" semilla={3} />
      <section id="adelanto" className="greca-clara scroll-mt-16 px-5 py-16 text-tinta sm:px-8 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-tomate uppercase">Un adelanto</p>
          <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9] text-contorno">Lo que viene</h2>
          <ul className="mt-8 grid gap-5 sm:mt-10 sm:grid-cols-2 sm:gap-8 lg:grid-cols-3">
            {productos.map((p, i) => (
              <li key={p.id}>
                <Aparece retraso={(i % 3) * 80} className="h-full">
                  <article className="flex h-full flex-col border-2 border-tinta bg-papel shadow-[6px_6px_0_var(--color-tinta)]">
                    <div className="relative aspect-[4/3] border-b-2 border-tinta">
                      <Image src={p.foto!} alt={`${p.nombre}, ${p.categoria === "burger" ? "hamburguesa" : "sándwich"} de Inka Burger`} fill sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw" className="object-cover" />
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-[32px] leading-[0.95] text-contorno">{p.nombre}</h3>
                      <p className="mt-2 text-[16px] leading-[1.5] text-tinta/85">{p.descripcion}</p>
                    </div>
                  </article>
                </Aparece>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Rasgado color="var(--color-fondo)" semilla={23} className="bg-papel" />
    </>
  );
}
