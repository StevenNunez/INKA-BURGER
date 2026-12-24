import Link from "next/link";
import TarjetaPromo from "@/components/TarjetaPromo";
import { fotoDePromo } from "@/lib/foto-promo";
import type { Carta, Oferta } from "@/lib/tipos";

/** Las promos de ahora y las de más tarde hoy, menos `sin` (la que ya se muestra arriba). */
export default function ListaPromos({ carta, sin, titulo = "Promos de hoy" }: { carta: Carta; sin?: string; titulo?: string }) {
  const porId = new Map(carta.productos.map((p) => [p.id, p]));
  const de = (ids?: string[]) => carta.ofertas.filter((o) => ids?.includes(o.id) && o.id !== sin);
  // Las flash primero: son las que se acaban.
  const orden = (a: Oferta, b: Oferta) => Number(!!b.fin) - Number(!!a.fin) || (a.fin ?? "").localeCompare(b.fin ?? "");
  const ahora = de(carta.ofertasVigentes).sort(orden);
  const despues = de(carta.ofertasMasTarde).sort(orden);

  return (
    <>
      <section aria-labelledby="promos-ahora" className="mt-12">
        <h2 id="promos-ahora" className="font-display text-[clamp(40px,8vw,64px)] leading-[0.9] text-destaque">
          {titulo}
        </h2>
        {ahora.length === 0 ? (
          <div className="mt-6 rounded-lg border border-linea bg-superficie p-6 text-center">
            <p className="text-[17px]">{sin ? "No hay otras promos en este momento." : "En este momento no hay promos activas."}</p>
            <p className="mt-1 text-texto-2">Sigue nuestras historias: las flash duran pocas horas. Mientras, la carta completa te espera.</p>
            <Link href="/#burgers" transitionTypes={["nav-back"]} className="boton-duro mt-5 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[23px] tracking-[0.05em] text-carbon">
              Ver la carta
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            {ahora.map((o) => (
              <TarjetaPromo key={o.id} o={o} p={o.producto_id ? porId.get(o.producto_id) : undefined} foto={fotoDePromo(o, carta.productos)} />
            ))}
          </div>
        )}
      </section>

      {despues.length > 0 && (
        <section aria-labelledby="promos-despues" className="mt-14">
          <h2 id="promos-despues" className="font-display text-[40px] leading-none">Más tarde hoy</h2>
          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            {despues.map((o) => (
              <TarjetaPromo key={o.id} o={o} p={o.producto_id ? porId.get(o.producto_id) : undefined} foto={fotoDePromo(o, carta.productos)} vigente={false} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
