import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import type { Oferta } from "@/lib/tipos";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Ofertas, { type CuponFila } from "./Ofertas";

export const metadata: Metadata = { title: "Ofertas · Panel" };

export default function PaginaOfertas() {
  return (
    <SeccionPanel>
      <Hoja>
        <Suspense
          fallback={
            <EsqueletoQueSale>
              <EsqueletoSeccion />
            </EsqueletoQueSale>
          }
        >
          <Revelar>
            <Contenido />
          </Revelar>
        </Suspense>
      </Hoja>
    </SeccionPanel>
  );
}

async function Contenido() {
  const demo = veDemo(await exigirPersonal(true));
  const sb = supabaseDeServicioObligatorio();
  const [o, c, p, u] = await Promise.all([
    sb.from("ofertas").select("*").order("creado", { ascending: false }),
    sb.from("cupones").select("codigo, tipo, valor, minimo, desde, hasta, usos_max, usos, activo, por_cliente").order("creado", { ascending: false }),
    sb.from("productos").select("id, nombre, precio, categoria, foto, destacado").eq("activo", true).order("categoria").order("orden"),
    // Lo que se descontó con cada cupón en pedidos pagados, para ver si rinde.
    sb.from("pedidos").select("cupon, descuento, total").eq("es_demo", demo).not("cupon", "is", null).not("estado", "in", "(pendiente_pago,cancelado)"),
  ]);
  const error = o.error ?? c.error ?? p.error ?? u.error;
  if (error) throw error;

  const rinde = new Map<string, { pedidos: number; descontado: number; vendido: number }>();
  for (const x of u.data ?? []) {
    const r = rinde.get(x.cupon!) ?? { pedidos: 0, descontado: 0, vendido: 0 };
    rinde.set(x.cupon!, { pedidos: r.pedidos + 1, descontado: r.descontado + x.descuento, vendido: r.vendido + x.total });
  }
  const cupones: CuponFila[] = (c.data ?? []).map((x) => ({ ...x, ...(rinde.get(x.codigo) ?? { pedidos: 0, descontado: 0, vendido: 0 }) }));

  return <Ofertas ofertas={(o.data ?? []) as (Oferta & { activo: boolean })[]} cupones={cupones} productos={p.data ?? []} sitio={(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")} />;
}
