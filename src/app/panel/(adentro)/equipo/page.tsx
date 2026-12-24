import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { esSoporte, exigirPersonal } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { EsqueletoSeccion, Hoja } from "../../ui";
import Equipo, { type Miembro } from "./Equipo";

export const metadata: Metadata = { title: "Equipo · Panel" };

export default function PaginaEquipo() {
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
  const yo = await exigirPersonal(true);
  const { data, error } = await supabaseDeServicioObligatorio().from("personal").select("user_id, email, nombre, rol").order("creado");
  if (error) throw error;
  return <Equipo miembros={(data ?? []).map((m) => ({ ...m, soporte: esSoporte(m.email) })) as Miembro[]} yo={yo.user_id} />;
}
