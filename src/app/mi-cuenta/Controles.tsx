"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCarrito } from "@/components/Carrito";
import { apagarAvisos } from "@/lib/app";
import { guardarDatos, leerDatos, type DatosGuardados } from "@/lib/datos-guardados";
import { mensajeParaPersona } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { guardarMisDatos } from "./acciones";

/** Pone en el carrito lo mismo de un pedido anterior. Precios, ofertas y agotados son los de hoy. */
export function PedirDeNuevo({ items }: { items: { id: string; cantidad: number }[] }) {
  const router = useRouter();
  const { agregar } = useCarrito();
  return (
    <button
      type="button"
      onClick={() => {
        for (const i of items) agregar(i.id, i.cantidad);
        router.push("/pedir", { transitionTypes: ["nav-forward"] });
      }}
      className="min-h-11 rounded-md border-2 border-linea px-4 text-[15px] font-semibold hover:border-destaque"
    >
      Pedir de nuevo
    </button>
  );
}

/** En un teléfono o una app recién instalada, el formulario de pedir parte con lo que la cuenta ya sabe. */
export function RecordarDatos({ datos }: { datos: DatosGuardados }) {
  const texto = JSON.stringify(datos);
  useEffect(() => {
    if (!leerDatos()) guardarDatos(JSON.parse(texto) as DatosGuardados);
  }, [texto]);
  return null;
}

const CAMPO = "w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] text-texto focus:border-destaque focus:outline-none focus:ring-2 focus:ring-destaque/40";

export function MisDatos({ email, nombre: n0, telefono: t0 }: { email: string; nombre: string; telefono: string }) {
  const [nombre, setNombre] = useState(n0);
  const [telefono, setTelefono] = useState(t0);
  const [aviso, setAviso] = useState<{ bien: boolean; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setAviso(null);
    try {
      const r = await guardarMisDatos(nombre, telefono);
      if (!r.error) guardarDatos({ ...leerDatos(), nombre: nombre.trim(), telefono, email });
      setAviso(r.error ? { bien: false, texto: r.error } : { bien: true, texto: "✓ Guardado" });
    } catch (x) {
      setAviso({ bien: false, texto: mensajeParaPersona(x, "cuenta/datos") });
    }
    setOcupado(false);
  }

  async function salir() {
    setOcupado(true);
    try {
      await apagarAvisos(); // este teléfono deja de recibir los de la cuenta
    } catch {
      // Sin conexión con el servicio de avisos igual se cierra la sesión.
    }
    await supabaseNavegador().auth.signOut({ scope: "local" });
    // Carga completa: que no quede nada de la cuenta en memoria.
    window.location.reload();
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-[15px] text-texto-2">
        Entraste con <b className="break-all text-texto">{email}</b>
      </p>
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-semibold">Nombre</span>
        <input required minLength={2} maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" className={CAMPO} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[15px] font-semibold">Teléfono</span>
        <input type="tel" required maxLength={20} value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" placeholder="+56 9 1234 5678" className={CAMPO} />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button disabled={ocupado} className="min-h-12 rounded-md border-2 border-linea px-5 font-semibold hover:border-destaque disabled:opacity-60">
          Guardar mis datos
        </button>
        <button type="button" disabled={ocupado} onClick={() => void salir()} className="min-h-11 text-[15px] text-texto-2 underline underline-offset-4 hover:text-texto">
          Cerrar sesión
        </button>
      </div>
      {aviso && (
        <p role="status" className={`text-[14px] font-semibold ${aviso.bien ? "text-exito" : "text-aviso"}`}>
          {aviso.texto}
        </p>
      )}
    </form>
  );
}
