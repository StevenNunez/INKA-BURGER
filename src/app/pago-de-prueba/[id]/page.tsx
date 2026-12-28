import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { pesos } from "@/lib/dinero";
import { quienSimula } from "@/lib/pago-simulado";
import { tokenValido } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { PAGO_SIMULADO } from "@/lib/tipos";
import { aprobarPago } from "./acciones";
import BotonAprobar from "./BotonAprobar";

export const metadata: Metadata = { title: "Pago de prueba", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

/** Ocupa el lugar de la pantalla de Mercado Pago en las compras de prueba del equipo. */
export default function PagoDePrueba(props: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Suspense fallback={<div aria-busy="true" className="h-80 animate-pulse rounded-lg bg-superficie" />}>
        <Contenido {...props} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params, searchParams }: Props) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !t || !(await quienSimula())) notFound();
  const { data: p } = await supabaseDeServicioObligatorio().from("pedidos").select("numero, total, estado, token_hash, mp_preference_id").eq("id", id).maybeSingle();
  if (!p || p.mp_preference_id !== PAGO_SIMULADO || !tokenValido(t, p.token_hash)) notFound();
  const seguimiento = `/pedido/${id}?t=${encodeURIComponent(t)}`;
  if (p.estado !== "pendiente_pago") redirect(seguimiento);

  return (
    <section className="rounded-lg border-2 border-linea bg-superficie p-6">
      <p className="font-mono text-[12px] font-bold tracking-[0.2em] text-aviso uppercase">Pago de prueba</p>
      <h1 className="mt-2 font-display text-[44px] leading-none">Pedido #{p.numero}</h1>
      <p className="mt-2 font-display text-[36px] leading-none text-destaque">{pesos(p.total)}</p>
      <p className="mt-4 text-[16px] text-texto-2">Aquí irá la pantalla de Mercado Pago. Mientras tanto, elige cómo termina el pago: no se cobra nada.</p>
      <form action={aprobarPago.bind(null, id, t)} className="mt-6">
        <BotonAprobar />
      </form>
      <Link href={seguimiento} className="mt-3 flex h-12 items-center justify-center rounded-md border-2 border-linea px-4 font-semibold">
        Salir sin pagar
      </Link>
      <p className="mt-4 text-[14px] text-texto-2">Solo lo ve el equipo del local. Las compras de prueba se borran desde el panel.</p>
    </section>
  );
}
