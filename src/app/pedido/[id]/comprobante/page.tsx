import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Imprimir from "@/app/panel/imprimir/[id]/Imprimir";
import InteractiveLogo from "@/components/InteractiveLogo";
import { obtenerAjustes } from "@/lib/ajustes";
import { clienteActual, esSuyo } from "@/lib/cuenta";
import { direccionCompleta } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { fechaLarga } from "@/lib/negocio";
import { tokenValido } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Comprobante de compra", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

/** El comprobante propio de Inka Burger: qué se compró y la confirmación del pago. No es una boleta tributaria, y lo dice. */
export default function PaginaComprobante(props: Props) {
  return (
    <main className="min-h-dvh bg-white px-4 py-8 text-black print:min-h-0 print:p-0">
      <div className="mx-auto max-w-md">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse bg-black/5" />}>
          <Comprobante {...props} />
        </Suspense>
      </div>
    </main>
  );
}

async function Comprobante({ params, searchParams }: Props) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("*, pedido_items(id, nombre, precio_unit, cantidad, tipo, para), salsas(nombre)").eq("id", id).maybeSingle();
  if (!p?.pagado_en || !(tokenValido(t, p.token_hash) || esSuyo(p, await clienteActual()))) notFound();
  const { razonSocial, rut, telefono } = await obtenerAjustes();
  const items = (p.pedido_items as { id: number; nombre: string; precio_unit: number; cantidad: number; tipo: string; para: string | null }[]).sort((a, b) => a.id - b.id);
  const fila = "flex justify-between gap-4";
  return (
    <>
      <Imprimir />
      <header className="flex items-center gap-4 border-b-2 border-black pb-4">
        <Image src="/marca/inka-isotipo.png" alt="" width={64} height={64} className="h-16 w-16 object-contain" />
        <div>
          <p className="font-display text-[34px] leading-none">Inka Burger</p>
          <p className="text-[14px]">{[razonSocial, rut && `RUT ${rut}`, telefono].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      <h1 className="mt-5 text-[22px] font-bold">Comprobante de compra</h1>
      <p className="mt-2 border-2 border-black p-3 text-[16px] font-semibold">
        {p.reembolsado_en ? `Pago devuelto el ${fechaLarga(p.reembolsado_en)}` : `✓ Pago recibido: ${pesos(p.total)}`}
        <span className="block text-[14px] font-normal">
          {p.medio_pago === "transferencia" ? "Transferencia bancaria" : "Mercado Pago"} · {fechaLarga(p.pagado_en)}
        </span>
      </p>
      <dl className="mt-4 space-y-1 text-[15px]">
        <div className={fila}>
          <dt>Pedido</dt>
          <dd className="font-semibold">#{p.numero}</dd>
        </div>
        <div className={fila}>
          <dt>Cliente</dt>
          <dd className="text-right font-semibold">{p.nombre}</dd>
        </div>
        {p.direccion && (
          <div className={fila}>
            <dt>Entrega</dt>
            <dd className="text-right font-semibold">{direccionCompleta(p)}</dd>
          </div>
        )}
      </dl>
      <ul className="mt-4 space-y-1.5 border-y border-dashed border-black py-3 text-[15px]">
        {items.map((i) => (
          <li key={i.id} className={fila}>
            <span>{i.tipo === "agregado" ? `+ ${i.cantidad} × ${i.nombre} en ${i.para}` : `${i.cantidad} × ${i.nombre}`}</span>
            <span>{pesos(i.precio_unit * i.cantidad)}</span>
          </li>
        ))}
        <li className={fila}>
          <span>1 × Salsa de regalo: {(p.salsas as { nombre: string } | null)?.nombre}</span>
          <span>{pesos(0)}</span>
        </li>
        {p.descuento > 0 && (
          <li className={fila}>
            <span>Descuento{p.cupon ? ` (${p.cupon})` : ""}</span>
            <span>−{pesos(p.descuento)}</span>
          </li>
        )}
        {p.costo_despacho > 0 && (
          <li className={fila}>
            <span>Despacho</span>
            <span>{pesos(p.costo_despacho)}</span>
          </li>
        )}
      </ul>
      <p className={`${fila} mt-3 text-[20px] font-bold`}>
        <span>Total</span>
        <span>{pesos(p.total)}</span>
      </p>
      <p className="mt-6 text-[13px]">Este comprobante detalla tu compra y confirma que recibimos tu pago. No reemplaza una boleta tributaria.</p>
      <p className="mt-4 flex items-center gap-1 text-[13px]">
        Desarrollado por
        <a href="https://www.teolabs.app" target="_blank" rel="noopener noreferrer">
          <InteractiveLogo variant="footer-small" className="text-[14px]" />
        </a>
        ®
      </p>
    </>
  );
}
