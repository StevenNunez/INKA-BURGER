import Image from "next/image";
import Link from "next/link";
import Avisame from "./Avisame";
import CuentaApertura from "./CuentaApertura";
import Sticker from "./Sticker";
import { aperturaDe, type Ajustes, type Regreso } from "@/lib/local";
import { fechaCompleta, fechaDeRegreso } from "@/lib/negocio";

/** El anuncio del regreso, arriba de la portada: fecha, cuenta regresiva, preventa y «avísame». */
export default function Volvemos({ ajustes, r, modo }: { ajustes: Ajustes; r: Regreso; modo: "volvemos" | "preventa" }) {
  const dia = fechaDeRegreso(r.fecha);
  const vende = modo === "preventa";
  return (
    <section className="relative overflow-hidden px-5 pt-6 pb-16 sm:px-8 sm:pt-14 sm:pb-24">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,var(--brillo-hero),transparent_60%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-x-12 gap-y-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="relative mx-auto w-[min(56vw,300px)] lg:order-2 lg:w-full lg:max-w-[440px]">
          <Image
            src="/marca/inka-logo.png"
            alt="Logo de Inka Burger: una hamburguesa con corona"
            width={756}
            height={670}
            priority
            data-logo-portada=""
            className="h-auto w-full"
          />
          <span className="absolute top-[34%] -right-12 lg:-right-4">
            <Sticker tono="tomate" giro={6}>Solo delivery</Sticker>
          </span>
        </div>
        <div>
          <p className="font-mono text-[12px] font-bold tracking-[0.18em] text-destaque uppercase">Hamburguesas a domicilio en La Serena</p>
          <h1 className="mt-3 font-display text-[clamp(56px,14vw,96px)] leading-[0.88] lg:text-[clamp(72px,6.6vw,104px)]">
            Volvemos el <span className="whitespace-nowrap text-destaque">{dia}</span>
          </h1>
          <p className="mt-4 max-w-lg text-[18px] leading-[1.5] text-texto/85">
            Esta vez, directo a tu puerta. Las burgers y los sándwiches de Inka vuelven el <time dateTime={r.fecha}>{fechaCompleta(r.fecha)}</time>, solo por delivery.
          </p>
          <div className="mt-6">
            <CuentaApertura fin={aperturaDe(ajustes, r).toISOString()} />
          </div>

          {r.preventa && (
            <div className="mt-8 max-w-lg border-2 border-tinta bg-tomate p-5 text-papel shadow-[6px_6px_0_var(--color-tinta)]">
              <p className="font-display text-[34px] leading-[0.95] sm:text-[40px]">
                Pide antes y paga <span className="text-corona">{r.porcentaje}% menos</span>
              </p>
              <p className="mt-2 text-[16px] leading-[1.5]">
                ¿Quieres comer Inka ese día? Haz tu pedido anticipado y te llega el {dia} con {r.porcentaje}% de descuento y {r.obsequio.charAt(0).toLowerCase() + r.obsequio.slice(1)}.
                {!vende && " Muy pronto abrimos los pedidos: deja tu correo y te avisamos primero."}
              </p>
              {vende && (
                <Link href="#burgers" className="boton-duro mt-4 inline-flex h-13 items-center border-2 border-tinta bg-corona px-4 font-display text-[23px] tracking-[0.04em] whitespace-nowrap text-carbon sm:px-7 sm:text-[26px]">
                  Pedir para el {dia}
                </Link>
              )}
            </div>
          )}

          <div id="avisame" className="mt-8 max-w-lg scroll-mt-24">
            <Avisame texto={vende ? "¿Prefieres pedir ese mismo día? Te avisamos cuando abramos:" : r.preventa ? "Te avisamos cuando parta la preventa y el día que abramos:" : "Te avisamos el día que abramos:"} />
            {ajustes.instagram && (
              <p className="mt-4">
                <a href={ajustes.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">
                  Síguenos en Instagram
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
