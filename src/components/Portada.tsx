import Image from "next/image";
import Link from "next/link";
import Aparece from "@/components/Aparece";
import BotonAgregar from "@/components/BotonAgregar";
import CuentaRegresiva from "@/components/CuentaRegresiva";
import Cabecera from "@/components/Cabecera";
import FranjaApp from "@/components/FranjaApp";
import EstadoLocal from "@/components/EstadoLocal";
import Pie from "@/components/Pie";
import PildoraPedido from "@/components/PildoraPedido";
import Rasgado from "@/components/Rasgado";
import SaltosCarta from "@/components/SaltosCarta";
import Sticker from "@/components/Sticker";
import TarjetaProducto from "@/components/TarjetaProducto";
import { PaginaSitio } from "@/components/Transicion";
import { pesos } from "@/lib/dinero";
import type { Ajustes } from "@/lib/local";
import { fechaDeRegreso } from "@/lib/negocio";
import { preventaDe } from "@/lib/local";
import { cuandoRige } from "@/lib/ofertas";
import type { ModoSitio } from "@/lib/regreso";
import type { Carta } from "@/lib/tipos";
import Nosotros from "./Nosotros";
import Volvemos from "./Volvemos";


function Antetitulo({ children, claro = false, banda = false }: { children: React.ReactNode; claro?: boolean; banda?: boolean }) {
  return <p className={`font-mono text-[12px] font-bold tracking-[0.2em] uppercase ${claro ? "text-tomate" : banda ? "text-corona" : "text-destaque"}`}>{children}</p>;
}

/** La carta para vender. En preventa cambia el comienzo (la cuenta regresiva) y los pasos: todo es para el día de la apertura. */
export default function Portada({ carta, ajustes, modo }: { carta: Carta; ajustes: Ajustes; modo: ModoSitio }) {
  const preventa = modo === "preventa" ? preventaDe(ajustes) : null;
  const burgers = carta.productos.filter((p) => p.categoria === "burger");
  const sandwiches = carta.productos.filter((p) => p.categoria === "sandwich");
  const combos = carta.productos.filter((p) => p.categoria === "combo");
  const vigentes = carta.ofertas.filter((o) => carta.ofertasVigentes?.includes(o.id));
  const nombreDe = new Map(carta.productos.map((p) => [p.id, p.nombre]));
  const estrella = carta.productos.find((p) => p.destacado) ?? burgers[0];
  const salsaExtra = carta.salsas[0]?.precio_extra ?? 0;

  return (
    <>
      <Cabecera modo={modo} />
      <FranjaApp />
      <PaginaSitio>
      <main>
        {/* ---------------------------------------------------------- hero */}
        {preventa ? <Volvemos ajustes={ajustes} r={preventa} modo="preventa" /> : (
        <section className="relative overflow-hidden px-5 pt-10 pb-16 sm:px-8 sm:pt-16 sm:pb-24">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_40%,var(--brillo-hero),transparent_60%)]"
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <EstadoLocal ajustes={ajustes} className="text-texto-2" />
              <h1 className="mt-4 font-display text-[clamp(56px,13vw,96px)] leading-[0.88] lg:text-[clamp(72px,6.6vw,104px)] tracking-[0.005em] [text-shadow:0_8px_24px_var(--sombra-titulo)]">
                Pan casero.
                <br />
                Carne de verdad.
                <br />
                <span className="relative inline-block text-destaque">
                  Hambre resuelta.
                  <svg aria-hidden="true" viewBox="0 0 400 20" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full sm:h-4">
                    <path d="M4 14 C 90 4, 220 2, 396 10" fill="none" stroke="var(--color-trazo)" strokeWidth="6" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
              <p className="mt-8 max-w-md text-[17px] leading-[1.55] text-texto/85">
                Burgers artesanales con papas al hilo, sándwiches calientes y salsas de autor. Trabajamos solo con delivery: no tenemos mesas, así que todo el local está dedicado a tu pedido. Pide aquí, paga con Mercado Pago y te lo llevamos.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="#burgers"
                  className="boton-duro flex h-14 items-center border-2 border-tinta bg-corona px-8 font-display text-[28px] tracking-[0.05em] text-carbon"
                >
                  Ver la carta
                </Link>
                <Link
                  href="#como-pedir"
                  className="flex h-14 items-center border-2 border-destaque px-6 font-display text-[24px] tracking-[0.05em] text-destaque transition-colors hover:bg-corona hover:text-carbon"
                >
                  ¿Cómo pido?
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[460px]">
              <Image
                src="/marca/inka-logo.png"
                alt="Logo de Inka Burger: una hamburguesa con corona"
                width={756}
                height={670}
                priority
                data-logo-portada=""
                className="h-auto w-full drop-shadow-[0_20px_30px_var(--sombra-fuerte)]"
              />
              <span className="absolute top-[30%] -left-2 sm:-left-6">
                <Sticker tono="tomate" giro={-6}>165 g de carne</Sticker>
              </span>
              <span className="absolute top-[52%] -right-1 sm:-right-4">
                <Sticker tono="papel" giro={4}>Pan brioche casero</Sticker>
              </span>
            </div>
          </div>
        </section>
        )}

        {/* ---------------------------------------------------------- ofertas de hoy */}
        {vigentes.length > 0 && (
          <section aria-label="Ofertas de hoy" className="border-y-2 border-tinta bg-tomate px-5 py-4 sm:px-8">
            <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 text-center">
              <li className="font-mono text-[12px] font-bold tracking-[0.2em] text-papel uppercase">Hoy</li>
              {vigentes.map((o) => (
                <li key={o.id} className="font-display text-[24px] leading-none tracking-[0.03em] text-papel">
                  <Link href={`/promos/${o.slug}`} className="decoration-corona decoration-2 underline-offset-4 hover:underline">
                    {o.fin && <span aria-hidden="true">⚡ </span>}
                    {o.nombre}
                    {o.producto_id && nombreDe.get(o.producto_id) && !o.nombre.toLowerCase().includes(nombreDe.get(o.producto_id)!.toLowerCase()) ? <span className="text-corona"> · {nombreDe.get(o.producto_id)}</span> : null}
                  </Link>
                  {o.fin ? (
                    <CuentaRegresiva fin={o.fin} className="ml-2 font-mono text-[13px] font-bold tracking-normal text-papel" />
                  ) : (
                    <span className="ml-2 font-sans text-[13px] tracking-normal text-papel">{cuandoRige(o)}</span>
                  )}
                </li>
              ))}
              <li>
                <Link href="/promos" className="font-mono text-[12px] font-bold tracking-[0.16em] text-papel uppercase hover:underline">
                  Ver promos →
                </Link>
              </li>
            </ul>
          </section>
        )}

        {/* ---------------------------------------------------------- saltos de categoría (teléfono) */}
        <SaltosCarta secciones={[["burgers", "Burgers"], ["sandwiches", "Sándwiches"], ...(combos.length ? ([["combos", "Combos"]] as [string, string][]) : []), ["salsas", "Salsas"], ["como-pedir", "Cómo pedir"]]} />

        {/* ---------------------------------------------------------- burgers */}
        <Rasgado color="var(--color-papel)" semilla={3} />
        <section id="burgers" className="greca-clara scroll-mt-32 md:scroll-mt-16 px-5 py-16 text-tinta sm:px-8 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <Antetitulo claro>Burgers artesanales · con papas al hilo</Antetitulo>
            <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9] text-contorno">Elige tu Inka</h2>
            <p className="mt-4 max-w-xl text-[17px] text-tinta/85">
              Medallón de 165 g (280 g en la XXL), pan brioche casero, papel antigrasa y caja individual. Todas vienen con papas al hilo.
            </p>
            <div className="mt-8 grid gap-5 sm:mt-10 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
              {burgers.map((p, i) => (
                <Aparece key={p.id} retraso={i * 80}>
                  <TarjetaProducto p={p} />
                </Aparece>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- estrella */}
        {estrella && (
          <>
            <Rasgado color="var(--color-pan)" semilla={11} />
            <section className="bg-pan px-5 py-16 text-carbon sm:px-8 sm:py-24">
              <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
                <div className="relative mx-auto w-full max-w-[520px]">
                  {estrella.foto && (
                    <div className="animate-mecer origin-top border-2 border-tinta bg-papel p-3 shadow-[0_16px_18px_rgba(0,0,0,0.35)]">
                      <Image src={estrella.foto} alt={estrella.nombre} width={685} height={675} sizes="(min-width: 1024px) 500px, 90vw" className="h-auto w-full" />
                    </div>
                  )}
                  <span className="absolute -top-4 -right-2">
                    <Sticker tono="tomate" giro={6} className="!text-[30px]">XXL · 280 g</Sticker>
                  </span>
                </div>
                <div>
                  <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-contorno uppercase">La más contundente</p>
                  <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9] text-contorno">{estrella.nombre}</h2>
                  <p className="mt-5 max-w-md text-[18px] leading-[1.55]">{estrella.descripcion}</p>
                  <p className="mt-6 font-display text-[44px] leading-none">
                    {estrella.vitrina?.antes && <s className="mr-3 text-[28px] text-carbon/55">{pesos(estrella.vitrina.antes)}</s>}
                    {pesos(estrella.vitrina?.precio ?? estrella.precio)}
                  </p>
                  {estrella.vitrina?.oferta && <p className="mt-2 font-bold text-tomate">{estrella.vitrina.oferta}</p>}
                  <div className="mt-6 max-w-xs">
                    <BotonAgregar productoId={estrella.id} nombre={estrella.nombre} texto="¡Me la llevo!" grande agotado={estrella.agotado} />
                  </div>
                </div>
              </div>
            </section>
            <Rasgado color="var(--color-fondo)" semilla={23} className="bg-pan" />
          </>
        )}

        {/* ---------------------------------------------------------- sándwiches */}
        <section id="sandwiches" className="scroll-mt-32 md:scroll-mt-16 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <Antetitulo>Sándwiches calientes</Antetitulo>
            <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9]">
              Salteados al wok y <span className="text-destaque">cocción lenta</span>
            </h2>
            <p className="mt-4 max-w-xl text-[17px] text-texto-2">Lomo salteado al wok y carne mechada que se cocina sin apuro. En pan casero, bien calientes.</p>
            <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
              {sandwiches.map((p, i) => (
                <Aparece key={p.id} retraso={i * 80}>
                  <TarjetaProducto p={p} tono="oscura" />
                </Aparece>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- combos */}
        {combos.length > 0 && (
          <section id="combos" className="scroll-mt-32 md:scroll-mt-16 px-5 pb-16 sm:px-8 sm:pb-24">
            <div className="mx-auto max-w-6xl">
              <Antetitulo>Para compartir o para el hambre grande</Antetitulo>
              <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9]">
                Combos <span className="text-destaque">Inka</span>
              </h2>
              <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {combos.map((p, i) => (
                  <Aparece key={p.id} retraso={i * 80}>
                    <TarjetaProducto p={p} tono="oscura" />
                  </Aparece>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ---------------------------------------------------------- salsas */}
        <Rasgado color="var(--color-contorno)" semilla={31} />
        <section id="salsas" className="greca scroll-mt-32 md:scroll-mt-16 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-6xl text-center">
            <Antetitulo banda>Salsas de autor</Antetitulo>
            <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9] text-papel">
              Una <span className="text-corona">de regalo</span> en cada pedido
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-[17px] text-papel/90">
              Cada pedido trae un pote de 2 oz de la que elijas. ¿Quieres más? Las extra van a {pesos(salsaExtra)}.
            </p>
            <ul className="mt-10 flex flex-wrap justify-center gap-4 sm:gap-5">
              {carta.salsas.map((s, i) => (
                <li key={s.id} className="w-[calc(50%-0.5rem)] max-w-40 sm:w-40">
                  <Aparece retraso={i * 70} className="h-full">
                    <div className="h-full border-2 border-tinta bg-papel p-4 text-tinta shadow-[6px_6px_0_var(--color-tinta)]">
                      <span className="mx-auto block h-16 w-16 rounded-full border-2 border-tinta" style={{ background: s.color }} aria-hidden="true" />
                      <p className="mt-3 font-display text-[26px] leading-none text-contorno">{s.nombre}</p>
                      <p className="mt-2 text-[14px] leading-snug text-tinta/80">{s.descripcion}</p>
                    </div>
                  </Aparece>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <Rasgado color="var(--color-fondo)" semilla={41} className="bg-contorno" />

        {/* ---------------------------------------------------------- cómo pedir */}
        <section id="como-pedir" className="scroll-mt-32 md:scroll-mt-16 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <Antetitulo>Así de fácil</Antetitulo>
            <h2 className="mt-3 font-display text-[clamp(52px,10vw,92px)] leading-[0.9]">Pide en tres pasos</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {[
                ["Arma tu pedido", "Elige tus burgers o sándwiches y tu salsa de regalo."],
                ["Paga con Mercado Pago", "Tarjeta de crédito, débito o saldo Mercado Pago. Seguro y al tiro."],
                [
                  "Recíbelo en tu casa",
                  preventa
                    ? `Escribes tu dirección, eliges la hora y te lo llevamos el ${fechaDeRegreso(preventa.fecha)}, con tu obsequio.`
                    : `Escribes tu dirección, ves el despacho al tiro y llega en ${ajustes.demora.delivery} min. Si es para más tarde, lo agendas.`,
                ],
              ].map(([t, d], i) => (
                <li key={t}>
                  <Aparece retraso={i * 100}>
                    <div className="animate-mecer origin-top bg-papel px-5 pt-5 pb-7 text-tinta shadow-[0_16px_18px_var(--sombra-fuerte)]" style={{ animationDelay: `${-i * 1.5}s` }}>
                      <p className="flex justify-between font-mono text-[12px] font-bold tracking-[0.12em] uppercase">
                        <span>Paso {i + 1}</span>
                        <span className="text-naranja">●</span>
                      </p>
                      <hr className="my-3 border-t border-dashed border-tinta/35" />
                      <p className="font-display text-[40px] leading-[0.95] text-contorno">{t}</p>
                      <p className="mt-3 text-[16px] leading-[1.5]">{d}</p>
                    </div>
                  </Aparece>
                </li>
              ))}
            </ol>
            <div className="mt-12 flex justify-center">
              <Link
                href="/pedir"
                transitionTypes={["nav-forward"]}
                className="boton-duro flex h-14 items-center border-2 border-tinta bg-corona px-8 font-display text-[28px] tracking-[0.05em] text-carbon"
              >
                Ir a mi pedido
              </Link>
            </div>
          </div>
        </section>
        <Nosotros carta={carta} ajustes={ajustes} modo={modo} />
      </main>
      </PaginaSitio>
      <Pie />
      <PildoraPedido carta={carta} />
    </>
  );
}
