"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { completarEntrada } from "@/app/mi-cuenta/acciones";
import { leerDatos } from "@/lib/datos-guardados";
import { mensajeParaPersona } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const CAMPO = "w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] text-texto focus:border-destaque focus:outline-none focus:ring-2 focus:ring-destaque/40";
const BOTON = "boton-duro h-12 w-full border-2 border-tinta bg-corona font-display text-[24px] tracking-[0.05em] text-carbon";

/** Registrarse y entrar son lo mismo: correo y código, sin clave. `pedido` queda guardado en la cuenta al entrar. */
export default function EntrarCuenta({ pedido }: { pedido?: { id: string; t: string } }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  // El correo con que pidió, si está guardado en este navegador.
  useEffect(() => {
    const t = setTimeout(() => setEmail((x) => x || (leerDatos()?.email ?? "")), 0);
    return () => clearTimeout(t);
  }, []);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const r = await fetch("/api/cuenta/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setError(d.error ?? "No se pudo enviar el código.");
      else setPaso("codigo");
    } catch (x) {
      setError(mensajeParaPersona(x, "cuenta/codigo"));
    }
    setCargando(false);
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const { error: err } = await supabaseNavegador().auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo, type: "email" });
      if (err) throw err;
      const r = await completarEntrada(pedido);
      if (r.error) throw new Error(r.error);
      router.refresh();
    } catch (x) {
      setError(mensajeParaPersona(x, "cuenta/verificar"));
      setCargando(false);
    }
  }

  return (
    <div>
      {paso === "correo" ? (
        <form key="correo" onSubmit={pedirCodigo} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">Tu correo</span>
            <input type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={CAMPO} />
          </label>
          <button disabled={cargando} className={BOTON}>
            {cargando ? "Enviando…" : "Mandarme el código"}
          </button>
        </form>
      ) : (
        <form key="codigo" onSubmit={verificar} className="despliega space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[15px] font-semibold">Código que llegó a {email}</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              maxLength={10}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
              className={`${CAMPO} text-center font-mono text-2xl tracking-[0.25em]`}
            />
          </label>
          <button disabled={cargando || codigo.length < 6} className={BOTON}>
            {cargando ? "Entrando…" : "Entrar"}
          </button>
          <p className="text-[14px] text-texto-2">
            ¿No llega? Mira en spam o{" "}
            <button type="button" onClick={() => (setPaso("correo"), setCodigo(""), setError(""))} className="min-h-11 underline underline-offset-4 hover:text-texto">
              prueba de nuevo
            </button>
            .
          </p>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-aviso">
          {error}
        </p>
      )}
    </div>
  );
}
