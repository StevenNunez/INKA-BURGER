"use client";

import { useState } from "react";
import { useAccion } from "../../Controles";
import { Caja, claseBoton, claseBotonSuave, claseCampo, Encabezado, Insignia } from "../../ui";
import { agregarPersona, cambiarRol, quitarPersona } from "./acciones";

export type Miembro = { user_id: string; email: string; nombre: string; rol: "admin" | "cocina"; soporte: boolean };

const ROLES = { cocina: "Solo pedidos", admin: "Administrador" } as const;

export default function Equipo({ miembros, yo }: { miembros: Miembro[]; yo: string }) {
  const vacio = { nombre: "", email: "", rol: "cocina" as Miembro["rol"] };
  const [f, setF] = useState(vacio);
  const [aviso, setAviso] = useState("");
  const { pendiente, error, correr } = useAccion("panel/equipo/agregar");

  return (
    <div>
      <Encabezado antetitulo="Quién entra al panel" titulo="Equipo" bajada="Cada persona entra con su correo y un código que le llega: no hay claves. «Solo pedidos» ve el turno en vivo; un administrador ve y cambia todo." />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Caja titulo="Con acceso">
          <ul className="divide-y divide-linea">
            {miembros.map((m) => (
              <Fila key={m.user_id} m={m} soyYo={m.user_id === yo} />
            ))}
          </ul>
        </Caja>
        <Caja titulo="Dar acceso">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setAviso("");
              correr(async () => {
                const r = await agregarPersona(f);
                if (!r.error) {
                  setAviso(r.aviso ?? "");
                  setF(vacio);
                }
                return r;
              });
            }}
          >
            <label className="block text-[14px] font-semibold">
              Nombre
              <input required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={60} autoComplete="off" className={`${claseCampo} mt-1 font-normal`} />
            </label>
            <label className="block text-[14px] font-semibold">
              Correo
              <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={120} autoComplete="off" className={`${claseCampo} mt-1 font-normal`} />
            </label>
            <label className="block text-[14px] font-semibold">
              Acceso
              <select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value as Miembro["rol"] })} className={`${claseCampo} mt-1 font-normal`}>
                <option value="cocina">{ROLES.cocina}</option>
                <option value="admin">{ROLES.admin}</option>
              </select>
            </label>
            <button type="submit" disabled={pendiente} className={claseBoton}>
              {pendiente ? "Guardando…" : "Dar acceso"}
            </button>
            <p role="status" className="text-[14px] font-semibold">
              {error ? <span className="text-aviso">{error}</span> : aviso && <span className="text-exito">{aviso}</span>}
            </p>
          </form>
        </Caja>
      </div>
    </div>
  );
}

function Fila({ m, soyYo }: { m: Miembro; soyYo: boolean }) {
  const { pendiente, error, correr } = useAccion("panel/equipo/cambiar");
  const [confirmando, setConfirmando] = useState(false);
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {m.nombre} {soyYo && <Insignia>Tú</Insignia>} {m.soporte && <Insignia>Soporte técnico</Insignia>}
          </p>
          <p className="text-[14px] break-all text-texto-2">{m.email}</p>
        </div>
        {soyYo || m.soporte ? (
          <Insignia>{ROLES[m.rol]}</Insignia>
        ) : confirmando ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px]">¿Quitarle el acceso?</span>
            <button type="button" disabled={pendiente} onClick={() => correr(() => quitarPersona(m.user_id), () => setConfirmando(false))} className={`${claseBotonSuave} !text-aviso`}>
              {pendiente ? "Quitando…" : "Sí, quitar"}
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={claseBotonSuave}>
              No
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <select value={m.rol} disabled={pendiente} aria-label={`Acceso de ${m.nombre}`} onChange={(e) => correr(() => cambiarRol(m.user_id, e.target.value as Miembro["rol"]))} className={`${claseCampo} !w-auto !py-1.5 !text-[14px]`}>
              <option value="cocina">{ROLES.cocina}</option>
              <option value="admin">{ROLES.admin}</option>
            </select>
            <button type="button" onClick={() => setConfirmando(true)} className={claseBotonSuave}>
              Quitar
            </button>
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-[14px] font-semibold text-aviso">{error}</p>}
    </li>
  );
}
