import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { segmentar, type Cliente } from "@/lib/crm";
import { exigirPersonal } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Clientes, { type ClienteFila } from "./Clientes";

export const metadata: Metadata = { title: "Clientes · Panel" };

export default function PaginaClientes() {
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
async function cargar() {
  const sb = supabaseDeServicioObligatorio();
  const [c, f] = await Promise.all([sb.from("clientes").select("*").order("ultimo", { ascending: false }).limit(5000), sb.from("clientes_fichas").select("telefono, etiquetas, nota")]);
  const error = c.error ?? f.error;
  if (error) throw error;

  const ahora = Date.now();
  const clientes = (c.data ?? []) as Cliente[];
  const segmentos = segmentar(clientes, ahora);
  const fichas = new Map((f.data ?? []).map((x) => [x.telefono, x]));
  const filas: ClienteFila[] = clientes.map((x) => ({
    ...x,
    segmento: segmentos.get(x.telefono)!,
    etiquetas: fichas.get(x.telefono)?.etiquetas ?? [],
    nota: fichas.get(x.telefono)?.nota ?? "",
    diasSinPedir: Math.max(0, Math.floor((ahora - new Date(x.ultimo).getTime()) / 86_400_000)),
  }));

  return { filas };
}

async function Contenido() {
  await exigirPersonal(true);
  const { filas } = await cargar();
  return <Clientes clientes={filas} />;
}
