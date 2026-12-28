import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { disponible } from "@/lib/reparto";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { todas } from "@/lib/todas";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Repartidores, { type Despacho, type RepartidorFila } from "./Repartidores";

export const metadata: Metadata = { title: "Repartidores · Panel" };

export default function Pagina() {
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

/** Fuera del componente: lee la hora actual. */
async function cargar(demo: boolean) {
  const sb = supabaseDeServicioObligatorio();
  const campos = "id, numero, repartidor_id, pago_repartidor, costo_despacho, distancia_km, direccion, estado, creado_en, entregado_en, repartidor_pagado_en";
  const [r, deuda, pagado] = await Promise.all([
    sb.from("repartidores").select("id, nombre, telefono, email, vehiculo, estado, activo, disponible_hasta").eq("es_demo", demo).order("nombre"),
    todas((a, b) => sb.from("pedidos").select(campos).eq("es_demo", demo).not("repartidor_id", "is", null).is("repartidor_pagado_en", null).neq("estado", "cancelado").order("creado_en", { ascending: false }).order("id").range(a, b)),
    todas((a, b) => sb.from("pedidos").select(campos).eq("es_demo", demo).not("repartidor_id", "is", null).gte("repartidor_pagado_en", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("repartidor_pagado_en", { ascending: false }).order("id").range(a, b)),
  ]);
  const error = r.error ?? deuda.error ?? pagado.error;
  if (error) throw error;
  return { repartidores: (r.data ?? []).map((x): RepartidorFila => ({ ...x, disponible: disponible(x) })), deuda: (deuda.data ?? []) as Despacho[], pagado: (pagado.data ?? []) as Despacho[] };
}

async function Contenido() {
  const persona = await exigirPersonal(true);
  return <Repartidores {...await cargar(veDemo(persona))} />;
}
