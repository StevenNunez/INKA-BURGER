import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { leerAjustes } from "@/lib/ajustes";
import { sitio } from "@/lib/correo";
import { bolsasDe, direccionCompleta, paraQuien } from "@/lib/despacho";
import { agrupar, type Linea } from "@/lib/lineas";
import { demoraTexto } from "@/lib/local";
import { NEGOCIO } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { tokenDeEntrega } from "@/lib/pedidos";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { PAGO_SIMULADO } from "@/lib/tipos";
import Imprimir from "./Imprimir";

export const metadata: Metadata = { title: "Imprimir", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ que?: string }> };

/**
 * Lo que sale por la impresora térmica de 80 mm: la comanda para la plancha y una etiqueta por bolsa, cada
 * una en su corte. Negro sobre blanco en ambos modos. El panel la abre sola, en un marco escondido.
 */
export default function PaginaImprimir(props: Props) {
  return (
    <main className="min-h-dvh bg-white p-4 text-black print:min-h-0 print:p-0">
      <style>{"@page { margin: 3mm } @media print { html, body { background: #fff !important } }"}</style>
      <div className="mx-auto w-full max-w-[74mm]">
        <Suspense fallback={<div aria-busy="true" className="h-80 animate-pulse bg-black/5" />}>
          <Hojas {...props} />
        </Suspense>
      </div>
    </main>
  );
}

const hora = (d: string | number) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(d));
const dia = (d: string) => new Intl.DateTimeFormat("es-CL", { timeZone: NEGOCIO.zonaHoraria, weekday: "long", day: "numeric", month: "short" }).format(new Date(d));

type Fila = {
  numero: number;
  nombre: string;
  apodo: string | null;
  telefono: string;
  direccion: string | null;
  direccion_detalle: string | null;
  agendado_para: string | null;
  bloque: string | null;
  pagado_en: string | null;
  creado_en: string;
  notas: string | null;
  bolsas: number | null;
  mp_preference_id: string | null;
  obsequio: string | null;
  pedido_items: Linea[];
  salsas: { nombre: string } | null;
  zonas_despacho: { nombre: string } | null;
};

async function Hojas({ params, searchParams }: Props) {
  const [{ id }, { que }, persona] = await Promise.all([params, searchParams, exigirPersonal()]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data }, ajustes] = await Promise.all([
    supabaseDeServicioObligatorio()
      .from("pedidos")
      .select("numero, nombre, apodo, telefono, direccion, direccion_detalle, agendado_para, bloque, pagado_en, creado_en, notas, bolsas, mp_preference_id, obsequio, pedido_items(nombre, cantidad, nota, tipo, para), salsas(nombre), zonas_despacho(nombre)")
      .eq("id", id)
      .eq("es_demo", veDemo(persona))
      .maybeSingle(),
    leerAjustes(),
  ]);
  if (!data) notFound();
  const p = data as unknown as Fila;
  const { productos, salsas } = agrupar(p.pedido_items);
  // "40 a 55": se promete el máximo, desde que entra a la plancha.
  const maximo = Number(demoraTexto(ajustes).match(/\d+/g)?.at(-1) ?? 55);
  const entra = Math.max(Date.parse(p.pagado_en ?? p.creado_en), p.bloque ? Date.parse(p.bloque) : 0);
  const entrega = p.agendado_para ? hora(p.agendado_para) : hora(entra + maximo * 60_000);
  const bolsas = bolsasDe(p);
  const qr = await QRCode.toString(`${sitio()}/entrega/${id}?t=${tokenDeEntrega(id)}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  const prueba = p.mp_preference_id === PAGO_SIMULADO && <p className="mb-1 border-2 border-black text-center font-bold">PRUEBA · NO PREPARAR</p>;

  return (
    <div data-hoja="">
      <Imprimir />
      {que !== "etiqueta" && (
        <article className="break-after-page text-[16px] leading-snug last:break-after-auto">
          {prueba}
          <p className="flex items-end justify-between border-b-4 border-black pb-1">
            <span className="font-display text-[54px] leading-[0.85]">#{p.numero}</span>
            <span className="text-right">
              <span className="block text-[13px] font-semibold">Entregar a las</span>
              <span className="block font-display text-[40px] leading-[0.85]">{entrega}</span>
            </span>
          </p>
          <p className="mt-1 text-[18px] font-bold">{paraQuien(p)}</p>
          {p.agendado_para && <p className="font-bold">AGENDADO · {dia(p.agendado_para)}</p>}
          <ul className="mt-2 divide-y divide-dashed divide-black border-y border-black">
            {productos.map((i, n) => (
              <li key={n} className="py-2">
                <p className="flex gap-2 text-[22px] leading-tight font-bold">
                  <span>{i.cantidad}×</span>
                  <span>{i.nombre}</span>
                </p>
                {i.agregados.map((a, m) => (
                  <p key={m} className="pl-8 text-[18px] font-bold">
                    + {a.cantidad} {a.nombre}
                  </p>
                ))}
                {i.nota && <p className="mt-1 border-2 border-black px-2 py-1 text-[20px] leading-tight font-bold uppercase">{i.nota}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[17px]">
            Salsa: <b>{p.salsas?.nombre ?? "—"}</b>
            {salsas.map((s) => ` · ${s.cantidad}× ${s.nombre.replace("Salsa extra ", "")}`).join("")}
          </p>
          {p.obsequio && <p className="mt-2 border-2 border-black px-2 py-1 text-[17px] font-bold">OBSEQUIO: {p.obsequio}</p>}
          {p.notas && <p className="mt-2 border-2 border-black px-2 py-1 text-[17px] font-bold">{p.notas}</p>}
          <p className="mt-2 text-[13px]">
            Entró {hora(p.pagado_en ?? p.creado_en)} · {bolsas} {bolsas === 1 ? "bolsa" : "bolsas"}
          </p>
        </article>
      )}
      {que !== "comanda" &&
        Array.from({ length: bolsas }, (_, n) => (
          <article key={n} className="mt-8 break-after-page border-t border-dashed border-black/30 pt-8 text-[15px] leading-snug first:mt-0 last:break-after-auto print:mt-0 print:border-0 print:pt-0">
            {prueba}
            <p className="flex items-baseline justify-between font-bold">
              <span>Inka Burger · #{p.numero}</span>
              <span className="text-[18px]">
                {bolsas > 1 ? `Bolsa ${n + 1} de ${bolsas}` : "1 bolsa"}
              </span>
            </p>
            <h1 className="mt-1 border-y-2 border-black py-2 text-center font-display text-[46px] leading-[0.95] break-words">{paraQuien(p)}</h1>
            <p className="mt-1 flex justify-between font-bold">
              <span>{p.zonas_despacho?.nombre}</span>
              <span>Para las {entrega}</span>
            </p>
            <ul className="mt-1">
              {productos.map((i, m) => (
                <li key={m}>
                  <b>{i.cantidad} ×</b> {i.nombre}
                  {i.agregados.length > 0 && ` + ${i.agregados.map((a) => a.nombre).join(", ")}`}
                </li>
              ))}
              <li>
                Salsas: {p.salsas?.nombre ?? "—"}
                {salsas.map((s) => `, ${s.cantidad}× ${s.nombre.replace("Salsa extra ", "")}`).join("")}
              </li>
              {p.obsequio && <li className="font-bold">+ {p.obsequio}</li>}
            </ul>
            <div className="mt-2 flex gap-3 border-t border-dashed border-black pt-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words">{direccionCompleta(p)}</p>
                <p>{p.nombre}</p>
                {p.notas && <p className="mt-1 text-[13px]">Nota: {p.notas}</p>}
              </div>
              <div className="w-[25mm] shrink-0 text-center">
                {/* El SVG lo arma la librería desde nuestra propia dirección: no lleva texto de nadie. */}
                <div dangerouslySetInnerHTML={{ __html: qr }} />
                <p className="mt-0.5 text-[10px] leading-tight font-semibold">Repartidor: escanea aquí</p>
              </div>
            </div>
          </article>
        ))}
    </div>
  );
}
