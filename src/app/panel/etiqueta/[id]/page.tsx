import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { direccionCompleta, paraQuien } from "@/lib/despacho";
import { fechaLarga } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import Imprimir from "./Imprimir";

export const metadata: Metadata = { title: "Etiqueta", robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/** La etiqueta que va pegada en el empaque, al ancho de una impresora térmica de 80 mm. Negro sobre blanco en ambos modos. */
export default function PaginaEtiqueta(props: Props) {
  return (
    <main className="min-h-dvh bg-white p-4 text-black print:min-h-0 print:p-0">
      <style>{"@page { size: 80mm auto; margin: 4mm }"}</style>
      <div className="mx-auto w-full max-w-[72mm]">
        <Suspense fallback={<div aria-busy="true" className="h-80 animate-pulse bg-black/5" />}>
          <Etiqueta {...props} />
        </Suspense>
      </div>
    </main>
  );
}

async function Etiqueta({ params }: Props) {
  const [{ id }, persona] = await Promise.all([params, exigirPersonal()]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: p } = await supabaseDeServicioObligatorio()
    .from("pedidos")
    .select("numero, nombre, apodo, telefono, direccion, direccion_detalle, agendado_para, notas, pedido_items(nombre, cantidad, nota), salsas(nombre)")
    .eq("id", id)
    .eq("es_demo", veDemo(persona))
    .maybeSingle();
  if (!p) notFound();
  const salsa = (p.salsas as unknown as { nombre: string } | null)?.nombre;

  return (
    <>
      <Imprimir />
      <article className="text-[15px] leading-snug">
        <p className="flex justify-between font-semibold">
          <span>Inka Burger</span>
          <span>#{p.numero}</span>
        </p>
        <h1 className="mt-2 border-y-2 border-black py-2 text-center font-display text-[46px] leading-[0.95] break-words">{paraQuien(p)}</h1>
        {p.agendado_para && <p className="mt-2 font-bold">Para el {fechaLarga(p.agendado_para)}</p>}
        <ul className="mt-2 space-y-1">
          {p.pedido_items.map((i, n) => (
            <li key={n}>
              <b>{i.cantidad} ×</b> {i.nombre}
              {i.nota && <span className="block pl-5 font-semibold">→ {i.nota}</span>}
            </li>
          ))}
          {salsa && <li>Salsa de regalo: {salsa}</li>}
        </ul>
        <div className="mt-2 border-t border-dashed border-black pt-2">
          <p className="font-bold">{direccionCompleta(p)}</p>
          <p>
            {p.nombre} · {p.telefono}
          </p>
          {p.notas && <p className="mt-1">Nota: {p.notas}</p>}
        </div>
      </article>
    </>
  );
}
