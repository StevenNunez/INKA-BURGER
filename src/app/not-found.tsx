import Image from "next/image";
import Link from "next/link";

export default function NoEncontrado() {
  return (
    <main className="grid min-h-svh place-items-center p-6 text-center">
      <div>
        <Image src="/marca/inka-isotipo.png" alt="" width={120} height={94} className="mx-auto h-auto w-28" />
        <h1 className="mt-4 font-display text-[64px] leading-none">Aquí no hay burger</h1>
        <p className="mt-3 text-texto-2">La página que buscas no existe o el enlace está incompleto.</p>
        <Link href="/" className="boton-duro mt-6 inline-flex h-12 items-center border-2 border-tinta bg-corona px-6 font-display text-[24px] tracking-[0.05em] text-carbon">
          Volver a la carta
        </Link>
      </div>
    </main>
  );
}
