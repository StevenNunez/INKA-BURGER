import { preguntasDe } from "@/lib/seo";
import type { Ajustes } from "@/lib/local";
import type { ModoSitio } from "@/lib/regreso";
import type { Carta } from "@/lib/tipos";

/** Quiénes son, dónde reparten y las dudas de siempre. Es también lo que lee Google. */
export default function Nosotros({ carta, ajustes, modo }: { carta: Carta; ajustes: Ajustes; modo: ModoSitio }) {
  return (
    <section id="nosotros" className="scroll-mt-16 px-5 pb-16 sm:px-8 sm:pb-24">
      <div className="mx-auto grid max-w-6xl gap-10 border-t border-linea pt-14 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-destaque uppercase">Desde 2017</p>
          <h2 className="mt-3 font-display text-[clamp(44px,8vw,72px)] leading-[0.92]">Hamburguesas con sabor peruano en La Serena</h2>
          <p className="mt-5 max-w-lg text-[17px] leading-[1.6] text-texto/85">
            Inka Burger nació en La Serena en 2017 con una idea simple: hamburguesas contundentes y sándwiches con sazón peruana, como el de lomo salteado. Hoy trabajamos solo con delivery, así que todo el local está dedicado a tu pedido.
          </p>
        </div>
        <dl className="divide-y divide-linea border-y border-linea">
          {preguntasDe(carta, ajustes, modo).map(([p, r]) => (
            <div key={p} className="py-5">
              <dt className="text-[18px] font-bold">{p}</dt>
              <dd className="mt-1.5 text-[16px] leading-[1.55] text-texto-2">{r}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
