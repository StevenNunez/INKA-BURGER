import Image from "next/image";
import Link from "next/link";
import InteractiveLogo from "./InteractiveLogo";
import { horarioTexto, NEGOCIO } from "@/lib/negocio";

export default function Pie() {
  return (
    <footer className="bg-fondo px-5 pt-14 pb-28 text-center sm:pb-14">
      <Image src="/marca/inka-isotipo.png" alt="" width={96} height={75} className="mx-auto h-auto w-24" />
      <p className="mt-4 font-display text-3xl tracking-[0.04em] text-destaque">INKA BURGER</p>
      <p className="mt-1 text-[15px] text-texto-2">{NEGOCIO.lema}</p>

      <div className="mx-auto mt-6 max-w-md space-y-1 text-[15px] text-texto/85">
        <p className="font-semibold text-texto">Solo delivery y retiro · sin consumo en el local</p>
        <p>{NEGOCIO.direccion}</p>
        <p>{horarioTexto()}</p>
        <p>
          <a href={`tel:${NEGOCIO.telefono.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center hover:text-destaque">
            {NEGOCIO.telefono}
          </a>
        </p>
      </div>

      <nav aria-label="Pie" className="mt-4 flex flex-wrap justify-center gap-x-4 text-[15px] font-semibold text-destaque [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:px-1">
        <Link href="/#burgers" className="hover:text-texto">Burgers</Link>
        <Link href="/#sandwiches" className="hover:text-texto">Sándwiches</Link>
        <Link href="/#salsas" className="hover:text-texto">Salsas</Link>
        <Link href="/pedir" transitionTypes={["nav-forward"]} className="hover:text-texto">Tu pedido</Link>
        <a href={NEGOCIO.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-texto">Instagram</a>
      </nav>

      <p className="mt-8 font-mono text-xs tracking-[0.12em] text-texto-2 uppercase">Pagos seguros con Mercado Pago</p>

      <p className="mt-4">
        <Link href="/panel" prefetch={false} className="inline-flex min-h-11 items-center px-2 text-[13px] text-texto-2/80 underline-offset-4 hover:text-texto hover:underline">
          Acceso del personal
        </Link>
      </p>

      <p className="mt-6 flex flex-wrap items-center justify-center gap-1.5 text-sm text-texto-2">
        Desarrollado por
        <a href="https://www.teolabs.app" target="_blank" rel="noopener noreferrer" aria-label="Teo Labs">
          <InteractiveLogo variant="footer-small" className="text-[14px]" />
        </a>
        ®
      </p>
    </footer>
  );
}
