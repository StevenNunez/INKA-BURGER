"use client";

import { useState } from "react";
import type { Ajustes } from "@/lib/local";
import { hhmm } from "@/lib/negocio";
import { Aviso, Etiqueta, Interruptor, useAccion } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo, Encabezado } from "../../ui";
import { guardarLocal } from "./acciones";

const DIAS = [
  [1, "Lunes"],
  [2, "Martes"],
  [3, "Miércoles"],
  [4, "Jueves"],
  [5, "Viernes"],
  [6, "Sábado"],
  [0, "Domingo"],
] as const;

type Dia = { abierto: boolean; abre: string; cierra: string };

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

export default function Local({ ajustes, hoy }: { ajustes: Ajustes; hoy: string }) {
  const [dias, setDias] = useState<Dia[]>(() => ajustes.horario.map((t) => ({ abierto: !!t, abre: hhmm(t?.abre ?? 750), cierra: hhmm(t?.cierra ?? 1380) })));
  const [cierres, setCierres] = useState(ajustes.cierres);
  const [f, setF] = useState({
    telefono: ajustes.telefono,
    instagram: ajustes.instagram.replace("https://www.instagram.com/", "@").replace(/\/$/, ""),
    razonSocial: ajustes.razonSocial,
    rut: ajustes.rut,
    delivery: ajustes.demora.delivery,
    titular: ajustes.transferencia?.titular ?? "",
    rutCuenta: ajustes.transferencia?.rut ?? "",
    banco: ajustes.transferencia?.banco ?? "",
    tipo: ajustes.transferencia?.tipo ?? "",
    numero: ajustes.transferencia?.numero ?? "",
    correoCuenta: ajustes.transferencia?.correo ?? "",
  });
  const [recibe, setRecibe] = useState(ajustes.transferencia?.activa ?? false);
  const { pendiente, error, hecho, correr, setError } = useAccion("panel/local");
  const ponDia = (d: number, cambio: Partial<Dia>) => setDias((x) => x.map((y, i) => (i === d ? { ...y, ...cambio } : y)));
  const ponCierre = (n: number, cambio: Partial<Ajustes["cierres"][number]>) => setCierres((x) => x.map((y, i) => (i === n ? { ...y, ...cambio } : y)));
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), className: claseCampo, autoComplete: "off" });

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (dias.some((d) => d.abierto && (!d.abre || !d.cierra))) return setError("Falta una hora en el horario.");
    correr(() =>
      guardarLocal({
        // Cerrar a las 00:00 es la medianoche de ese día.
        horario: dias.map((d) => (d.abierto ? { abre: aMinutos(d.abre), cierra: aMinutos(d.cierra) || 1440 } : null)),
        cierres: cierres.map((c) => ({ ...c, hasta: c.hasta || c.desde })),
        telefono: f.telefono,
        instagram: f.instagram,
        razonSocial: f.razonSocial,
        rut: f.rut,
        demora: { delivery: f.delivery },
        transferencia: { activa: recibe, titular: f.titular, rut: f.rutCuenta, banco: f.banco, tipo: f.tipo, numero: f.numero, correo: f.correoCuenta },
      }),
    );
  }

  return (
    <form onSubmit={guardar}>
      <Encabezado antetitulo="Cuándo y cómo atienden" titulo="Local" bajada="Lo que guardes aquí cambia en el sitio al tiro. Para frenar los pedidos por un rato usa «Pausar pedidos», en la sección Pedidos." />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Caja titulo="Horario">
          <ul className="divide-y divide-linea">
            {DIAS.map(([d, nombre]) => (
              <li key={d} className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 py-2">
                <Interruptor activo={dias[d].abierto} onCambiar={(v) => ponDia(d, { abierto: v })} etiqueta={`${nombre}: abierto`} />
                <span className="w-24 font-semibold">{nombre}</span>
                {dias[d].abierto ? (
                  <span className="flex items-center gap-2 text-[14px] text-texto-2">
                    <input type="time" required value={dias[d].abre} onChange={(e) => ponDia(d, { abre: e.target.value })} aria-label={`${nombre}: abre`} className={`${claseCampo} !w-auto !py-1.5`} />
                    a
                    <input type="time" required value={dias[d].cierra} onChange={(e) => ponDia(d, { cierra: e.target.value })} aria-label={`${nombre}: cierra`} className={`${claseCampo} !w-auto !py-1.5`} />
                  </span>
                ) : (
                  <span className="text-[15px] text-texto-2">Cerrado</span>
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setDias((x) => x.map(() => ({ ...x[1] })))} className={`${claseBotonSuave} mt-3`}>
            Copiar el lunes a todos los días
          </button>
          <p className="mt-2 text-[13px] text-texto-2">Lo más tarde que se puede cerrar es a medianoche (00:00).</p>
        </Caja>

        <div className="space-y-6">
          <Caja titulo="Días que no abren">
            {cierres.length === 0 && <p className="text-[15px] text-texto-2">Ninguno. Agrega feriados o vacaciones: ese día nadie podrá pedir ni agendar.</p>}
            <ul className="space-y-4">
              {cierres.map((c, n) => (
                <li key={n} className="grid grid-cols-2 gap-3 border-b border-linea pb-4 sm:grid-cols-[1fr_1fr_1.2fr_auto] sm:items-end">
                  <Etiqueta texto="Desde">
                    <input type="date" required min={hoy} value={c.desde} onChange={(e) => ponCierre(n, { desde: e.target.value, hasta: c.hasta < e.target.value ? e.target.value : c.hasta })} className={claseCampo} />
                  </Etiqueta>
                  <Etiqueta texto="Hasta">
                    <input type="date" required min={c.desde || hoy} value={c.hasta} onChange={(e) => ponCierre(n, { hasta: e.target.value })} className={claseCampo} />
                  </Etiqueta>
                  <Etiqueta texto="Motivo (opcional)">
                    <input value={c.motivo} maxLength={40} placeholder="Navidad" onChange={(e) => ponCierre(n, { motivo: e.target.value })} className={claseCampo} />
                  </Etiqueta>
                  <button type="button" onClick={() => setCierres(cierres.filter((_, i) => i !== n))} className={claseBotonSuave}>
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setCierres([...cierres, { desde: "", hasta: "", motivo: "" }])} className={`${claseBotonSuave} mt-3`}>
              + Agregar día
            </button>
          </Caja>

          <Caja titulo="Contacto y tiempos">
            <div className="grid gap-4 sm:grid-cols-2">
              <Etiqueta texto="Teléfono" ayuda="También se usa para WhatsApp. Vacío: no se muestra.">
                <input {...campo("telefono")} inputMode="tel" placeholder="+56 9 1234 5678" />
              </Etiqueta>
              <Etiqueta texto="Instagram" ayuda="El usuario. Vacío: no se muestra.">
                <input {...campo("instagram")} placeholder="@inkaburger" />
              </Etiqueta>
              <Etiqueta texto="Minutos para delivery">
                <input {...campo("delivery")} placeholder="40 a 55" />
              </Etiqueta>
            </div>
          </Caja>

          <Caja titulo="Pago por transferencia" accion={<Interruptor activo={recibe} onCambiar={setRecibe} etiqueta="Recibir transferencias" />}>
            <p className="mb-4 text-[14px] text-texto-2">
              Encendido, el cliente puede elegir transferir a esta cuenta. El pedido espera en el panel hasta que alguien confirme que la plata llegó.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Etiqueta texto="Titular">
                <input {...campo("titular")} maxLength={80} />
              </Etiqueta>
              <Etiqueta texto="RUT del titular">
                <input {...campo("rutCuenta")} placeholder="76.543.210-K" />
              </Etiqueta>
              <Etiqueta texto="Banco">
                <input {...campo("banco")} maxLength={40} placeholder="Banco Estado" />
              </Etiqueta>
              <Etiqueta texto="Tipo de cuenta">
                <input {...campo("tipo")} maxLength={40} placeholder="Cuenta corriente" />
              </Etiqueta>
              <Etiqueta texto="Número de cuenta">
                <input {...campo("numero")} inputMode="numeric" maxLength={30} />
              </Etiqueta>
              <Etiqueta texto="Correo para el aviso (opcional)">
                <input {...campo("correoCuenta")} inputMode="email" maxLength={120} />
              </Etiqueta>
            </div>
          </Caja>

          <Caja titulo="Datos legales">
            <p className="mb-4 text-[14px] text-texto-2">Salen en Términos y Privacidad. Hasta que estén los dos, esas páginas dicen «Borrador».</p>
            <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr]">
              <Etiqueta texto="Razón social">
                <input {...campo("razonSocial")} maxLength={120} />
              </Etiqueta>
              <Etiqueta texto="RUT">
                <input {...campo("rut")} placeholder="76.543.210-K" />
              </Etiqueta>
            </div>
          </Caja>
        </div>
      </div>
      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-4 border-t border-linea bg-fondo/95 py-4 backdrop-blur">
        <button type="submit" disabled={pendiente} className={claseBoton}>
          {pendiente ? "Guardando…" : "Guardar cambios"}
        </button>
        <div role="status">
          <Aviso error={error} hecho={hecho} textoHecho="Guardado: ya se ve en el sitio" />
        </div>
      </div>
    </form>
  );
}
