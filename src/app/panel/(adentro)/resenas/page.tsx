import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoQueSale, Revelar, SeccionPanel } from "@/components/Transicion";
import { fechaCorta, horaDeChile } from "@/lib/negocio";
import { exigirPersonal, veDemo } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { Caja, Cifra, EsqueletoSeccion, Encabezado, Hoja, Vacio } from "../../ui";

export const metadata: Metadata = { title: "Reseñas · Panel" };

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

type Fila = { pedido_id: string; estrellas: number; comentario: string; creado_en: string; pedidos: { numero: number; nombre: string; telefono: string } };

async function Contenido() {
  const persona = await exigirPersonal(true);
  const { data, error } = await supabaseDeServicioObligatorio()
    .from("resenas")
    .select("pedido_id, estrellas, comentario, creado_en, pedidos!inner(numero, nombre, telefono, es_demo)")
    .eq("pedidos.es_demo", veDemo(persona))
    .order("creado_en", { ascending: false })
    .limit(200);
  if (error) throw error;
  const lista = (data ?? []) as unknown as Fila[];
  const promedio = lista.length ? lista.reduce((s, r) => s + r.estrellas, 0) / lista.length : 0;
  const bajas = lista.filter((r) => r.estrellas <= 3).length;
  return (
    <div>
      <Encabezado antetitulo="Después de comer" titulo="Reseñas" bajada="Se la pedimos al cliente en su seguimiento, cuando el pedido queda entregado. Las de 3 estrellas o menos avisan al equipo. No se publican en el sitio." />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Cifra etiqueta="Promedio" valor={lista.length ? promedio.toLocaleString("es-CL", { maximumFractionDigits: 1 }) : "—"} detalle={`de 5, en ${lista.length} reseñas`} />
        <Cifra etiqueta="Notas bajas" valor={bajas} tono={bajas ? "alerta" : "normal"} detalle="3 estrellas o menos" />
      </div>
      <Caja className="mt-6">
        {lista.length === 0 ? (
          <Vacio>Todavía no hay reseñas.</Vacio>
        ) : (
          <ul className="divide-y divide-linea">
            {lista.map((r) => (
              <li key={r.pedido_id} className="py-3 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    <span className={r.estrellas <= 3 ? "text-aviso" : "text-destaque"} aria-label={`${r.estrellas} de 5 estrellas`}>
                      {"★".repeat(r.estrellas)}
                      {"☆".repeat(5 - r.estrellas)}
                    </span>{" "}
                    {r.pedidos.nombre}
                  </span>
                  <span className="text-[13px] text-texto-2">
                    #{r.pedidos.numero} · {fechaCorta(horaDeChile(new Date(r.creado_en)).fecha)}
                  </span>
                </p>
                {r.comentario && <p className="mt-1 text-[15px]">{r.comentario}</p>}
              </li>
            ))}
          </ul>
        )}
      </Caja>
    </div>
  );
}
