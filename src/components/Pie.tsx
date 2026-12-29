import Image from "next/image";
import Link from "next/link";
import InteractiveLogo from "./InteractiveLogo";
import { obtenerAjustes } from "@/lib/ajustes";
import { enlacesDe } from "@/lib/enlaces";
import { horarioTexto, volviendo } from "@/lib/local";
import { fechaDeRegreso, NEGOCIO } from "@/lib/negocio";
import { modoDelSitio } from "@/lib/regreso";

export default async function Pie() {
  const ajustes = await obtenerAjustes();
  const modo = modoDelSitio(ajustes);
  const regreso = volviendo(ajustes);
  return (
    <footer className="bg-fondo px-5 pt-14 pb-28 text-center sm:pb-14">
      <Image src="/marca/inka-isotipo.png" alt="" width={96} height={75} className="mx-auto h-auto w-24" />
      <p className="mt-4 font-display text-3xl tracking-[0.04em] text-destaque">INKA BURGER</p>
      <p className="mt-1 text-[15px] text-texto-2">{NEGOCIO.lema}</p>

      <div className="mx-auto mt-6 max-w-md space-y-1 text-[15px] text-texto/85">
        <p className="font-semibold text-texto">Solo delivery · sin retiro ni consumo en el local</p>
        <p>{regreso ? `Volvemos el ${fechaDeRegreso(regreso.fecha)}` : horarioTexto(ajustes)}</p>
        {ajustes.telefono && (
          <p>
            <a href={`tel:${ajustes.telefono.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center hover:text-destaque">
              {ajustes.telefono}
            </a>
          </p>
        )}
      </div>

      <nav aria-label="Pie" className="mt-4 flex flex-wrap justify-center gap-x-4 text-[15px] font-semibold text-destaque [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:px-1">
        {enlacesDe(modo).map(([href, texto]) => (
          <Link key={href} href={href} className="hover:text-texto">{texto}</Link>
        ))}
        {modo !== "volvemos" && <Link href="/pedir" transitionTypes={["nav-forward"]} className="hover:text-texto">Tu pedido</Link>}
        <Link href="/reparto" className="hover:text-texto">Envíos para repartidores</Link>
        {ajustes.instagram && <a href={ajustes.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-texto">Instagram</a>}
      </nav>

      <p className="flex flex-wrap justify-center gap-x-4 text-[14px] text-texto-2 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:px-1 [&>a]:underline-offset-4">
        <Link href="/terminos" className="hover:text-texto hover:underline">Términos</Link>
        <Link href="/privacidad" className="hover:text-texto hover:underline">Privacidad</Link>
      </p>

      {modo !== "volvemos" && <p className="mt-8 font-mono text-xs tracking-[0.12em] text-texto-2 uppercase">Pagos seguros con Mercado Pago</p>}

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
