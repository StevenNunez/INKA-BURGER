import type { Metadata } from "next";
import { Suspense } from "react";
import { bajaValida } from "@/lib/campana";
import BotonBaja from "./BotonBaja";

export const metadata: Metadata = { title: "Dejar de recibir ofertas", robots: { index: false } };

type Props = { searchParams: Promise<{ e?: string; t?: string }> };

export default function PaginaBaja(props: Props) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 pt-20 text-center">
      <Suspense fallback={<div aria-busy="true" className="h-48 animate-pulse rounded-lg bg-superficie" />}>
        <Contenido {...props} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: Props) {
  const { e = "", t = "" } = await searchParams;
  if (!bajaValida(e, t)) return <p className="text-[18px]">Este enlace no es válido. Ábrelo desde el correo que te llegó.</p>;
  return (
    <>
      <h1 className="font-display text-[52px] leading-[0.95]">¿Dejamos de escribirte?</h1>
      <p className="mt-3 text-[17px] text-texto-2">
        No le mandaremos más ofertas a <b className="break-all text-texto">{e}</b>. Los avisos de tus pedidos siguen llegando.
      </p>
      <BotonBaja email={e} token={t} />
    </>
  );
}
