import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AlDia from "@/components/AlDia";
import Avisos from "@/components/Avisos";
import Cabecera from "@/components/Cabecera";
import EntrarCuenta from "@/components/EntrarCuenta";
import Pie from "@/components/Pie";
import { EsqueletoQueSale, PaginaSitio, Revelar } from "@/components/Transicion";
import { obtenerAjustes } from "@/lib/ajustes";
import { clienteActual, datosDe, type Cliente } from "@/lib/cuenta";
import { kmTexto } from "@/lib/despacho";
import { pesos } from "@/lib/dinero";
import { hhmm, horaDeChile } from "@/lib/negocio";
import { disponible, enviosDe, habilitado, MAXIMO_A_LA_VEZ, ofertasPara, repartidorDe, type Repartidor } from "@/lib/reparto";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";
import { Aceptar, Activo, Inscribirme, Soltar } from "./Controles";

export const metadata: Metadata = { title: "Envíos para repartidores", alternates: { canonical: "/reparto" }, description: "Publicamos envíos en La Serena. Si repartes por tu cuenta, acepta los que te sirvan y gana por cada uno." };

/** La app de quien reparte: se inscribe, se conecta, acepta envíos y ve lo que ha ganado. */
export default function Reparto() {
  return (
    <>
      <Cabecera />
      <PaginaSitio>
        <main className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
          <Suspense
            fallback={
              <EsqueletoQueSale>
                <div aria-busy="true" className="h-96 animate-pulse rounded-lg bg-superficie" />
              </EsqueletoQueSale>
            }
          >
            <Revelar>
              <Contenido />
            </Revelar>
          </Suspense>
        </main>
      </PaginaSitio>
      <Pie />
    </>
  );
}

const Titulo = ({ children }: { children: React.ReactNode }) => <h1 className="font-display text-[clamp(48px,9vw,80px)] leading-[0.9]">{children}</h1>;

async function Contenido() {
  const cliente = await clienteActual();
  const r = cliente && (await repartidorDe(cliente));
  if (!cliente || !r) return <Invitacion cliente={cliente} />;
  if (habilitado(r)) return <MisEnvios r={r} />;
  const { telefono } = await obtenerAjustes();
  const [titulo, texto] =
    r.estado === "postulado"
      ? ["Estamos revisando tus datos", "El local te puede llamar para confirmarlos. Cuando tu cuenta esté habilitada, te llega un correo y aquí mismo aparecen los envíos."]
      : r.estado === "rechazado"
        ? ["Por ahora no", "En este momento no podemos habilitar tu cuenta para tomar envíos."]
        : ["Tu cuenta está en pausa", "Habla con el local para volver a repartir."];
  return (
    <>
      {r.estado === "postulado" && <AlDia cada={30_000} />}
      <Titulo>{titulo}</Titulo>
      <p className="mt-4 text-[18px] text-texto/85">{texto}</p>
      {telefono && r.estado !== "rechazado" && (
        <a href={`tel:${telefono.replace(/\s/g, "")}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-destaque underline underline-offset-4">
          Llamar al local
        </a>
      )}
      {r.estado === "postulado" && <Avisos conCuenta reparto />}
    </>
  );
}

async function Invitacion({ cliente }: { cliente: Cliente | null }) {
  const [{ data: zonas }, datos] = await Promise.all([
    supabaseDeServicioObligatorio().from("zonas_despacho").select("id, hasta_km, pago_repartidor").eq("activo", true).gte("pago_repartidor", 1).order("hasta_km"),
    cliente ? datosDe(cliente) : null,
  ]);
  return (
    <>
      <Titulo>Gánate unas lucas repartiendo</Titulo>
      <p className="mt-4 text-[18px] text-texto/85">Publicamos cada envío con su distancia y lo que paga. Si repartes por tu cuenta en La Serena, aceptas los que te sirvan, cuando quieras.</p>
      {!!zonas?.length && (
        <ul className="mt-6 divide-y divide-linea rounded-lg border-2 border-linea bg-superficie px-5">
          {zonas.map((z) => (
            <li key={z.id} className="flex items-baseline justify-between gap-3 py-3">
              <span>Hasta {kmTexto(Number(z.hasta_km))} del local</span>
              <span className="font-display text-[30px] leading-none text-destaque">{pesos(z.pago_repartidor)}</span>
            </li>
          ))}
        </ul>
      )}
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-[16px] marker:font-bold">
        <li>Te inscribes aquí con tu correo.</li>
        <li>Revisamos tus datos y habilitamos tu cuenta.</li>
        <li>Te pones activo: cada envío suena en tu teléfono y es de quien lo acepta primero.</li>
      </ol>
      {cliente ? (
        <Inscribirme nombre={datos?.nombre ?? ""} telefono={datos?.telefono ?? ""} />
      ) : (
        <div className="mt-8 rounded-lg border border-linea bg-superficie p-6">
          <p className="mb-4 font-semibold">Entra o inscríbete con tu correo. No necesitas clave.</p>
          <EntrarCuenta />
        </div>
      )}
      <p className="mt-4 text-[14px] text-texto-2">
        Repartes por tu cuenta: no trabajas para Inka Burger. Lee{" "}
        <Link href="/terminos#envios" className="underline underline-offset-4">
          cómo funcionan los envíos
        </Link>{" "}
        y{" "}
        <Link href="/privacidad" className="underline underline-offset-4">
          qué hacemos con tus datos
        </Link>
        .
      </p>
    </>
  );
}

const hace = (iso: string) => {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  return min < 1 ? "recién" : `hace ${min} min`;
};
const EN_QUE_VA = { pagado: "Todavía no entra a la plancha", en_preparacion: "Se está preparando", listo: "Listo para retirar en el local", en_camino: "Va contigo" } as Record<string, string>;

async function MisEnvios({ r }: { r: Repartidor }) {
  const [ofertas, { llevando, hoy, porPagar }] = await Promise.all([ofertasPara(r), enviosDe(r)]);
  const activo = disponible(r);
  const lleno = llevando.length >= MAXIMO_A_LA_VEZ;
  return (
    <>
      <AlDia cada={activo || llevando.length ? 10_000 : 0} />
      <Titulo>Hola, {r.nombre.split(" ")[0]}</Titulo>
      <Activo activo={activo} hasta={r.disponible_hasta ? hhmm(horaDeChile(new Date(r.disponible_hasta)).minutos) : ""} />

      {llevando.length > 0 && (
        <section className="mt-8" aria-labelledby="llevando">
          <h2 id="llevando" className="font-display text-[36px] leading-none">Los llevas tú</h2>
          <ul className="mt-3 space-y-3">
            {llevando.map((p) => (
              <li key={p.id} className="rounded-lg border-2 border-destaque bg-superficie p-5">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-[30px] leading-none break-words">
                    #{p.numero} · {p.quien}
                  </span>
                  <b>{pesos(p.gana)}</b>
                </p>
                <p className="mt-2 text-[17px] font-semibold">{p.direccion}</p>
                <p className="text-[15px] text-texto-2">
                  {EN_QUE_VA[p.estado]}
                  {p.km !== null && ` · ${kmTexto(p.km)}`}
                </p>
                <Link href={p.enlace} className="mt-3 flex min-h-12 items-center justify-center rounded-md border-2 border-linea font-semibold hover:border-destaque">
                  Ver mapa, llamar y marcar entrega
                </Link>
                {p.estado !== "en_camino" && p.estado !== "pagado" && <Soltar id={p.id} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {activo && (
        <section className="mt-8" aria-labelledby="disponibles">
          <h2 id="disponibles" className="font-display text-[36px] leading-none">Envíos disponibles</h2>
          {ofertas.length === 0 ? (
            <p className="mt-3 rounded-lg border-2 border-dashed border-linea p-6 text-[16px] text-texto-2">No hay envíos en este momento. Apenas entre uno, aparece aquí.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {ofertas.map((o) => (
                <li key={o.id} className="rounded-lg border-2 border-tinta bg-corona/20 p-5">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-[44px] leading-none">{pesos(o.gana)}</span>
                    <span className="text-[15px] text-texto-2">{hace(o.desde)}</span>
                  </p>
                  <p className="mt-1 text-[17px]">{o.km === null ? "Desde el local" : `A ${kmTexto(o.km)} del local`}</p>
                  {lleno ? <p className="mt-3 font-semibold">Entrega uno de los que llevas para tomar este.</p> : <Aceptar id={o.id} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <dl className="mt-8 grid grid-cols-2 gap-3">
        {[
          ["Ganado hoy", pesos(hoy.gana), `${hoy.cuantos} ${hoy.cuantos === 1 ? "envío" : "envíos"}`],
          ["Por pagarte", pesos(porPagar), "Entregados que faltan por pagar"],
        ].map(([k, v, d]) => (
          <div key={k} className="rounded-lg border border-linea bg-superficie p-4">
            <dt className="text-[14px] text-texto-2">{k}</dt>
            <dd className="mt-1 font-display text-[36px] leading-none">{v}</dd>
            <dd className="mt-1 text-[13px] text-texto-2">{d}</dd>
          </div>
        ))}
      </dl>

      <Avisos conCuenta reparto />
    </>
  );
}
