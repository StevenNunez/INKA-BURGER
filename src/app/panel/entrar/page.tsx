"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const campo =
  "w-full rounded-md border border-linea bg-fondo px-3.5 py-3 text-[16px] text-texto focus:border-destaque focus:outline-none focus:ring-2 focus:ring-destaque/40";

export default function Entrar() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const r = await fetch("/api/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) setError(d.error ?? "No se pudo enviar el código.");
      else setPaso("codigo");
    } catch (x) {
      setError(mensajeParaPersona(x, "panel/entrar/codigo"));
    }
    setCargando(false);
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    const { error: err } = await supabaseNavegador().auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: "email" });
    if (err) {
      setError(mensajeParaPersona(err, "panel/entrar/verificar"));
      setCargando(false);
      return;
    }
    router.replace("/panel");
    router.refresh();
  }

  return (
    <main className="grid min-h-svh place-items-center px-4">
      <div className="despliega w-full max-w-sm rounded-lg border border-linea bg-superficie p-6">
        <Image src="/marca/inka-isotipo.png" alt="" width={72} height={56} className="h-auto w-16" />
        <h1 className="mt-3 font-display text-[40px] leading-none">Panel del local</h1>
        <p className="mt-2 text-[15px] text-texto-2">
          {paso === "correo" ? "Te mandamos un código a tu correo del equipo." : `Si ${email} tiene acceso al panel, en un minuto le llega un código. Si no aparece, mira en spam o pide que te agreguen en Equipo.`}
        </p>

        {paso === "correo" ? (
          <form key="correo" onSubmit={pedirCodigo} className="despliega mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[15px] font-semibold">Correo</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={campo} />
            </label>
            <button disabled={cargando} className="boton-duro h-12 w-full border-2 border-tinta bg-corona font-display text-[24px] tracking-[0.05em] text-carbon">
              {cargando ? "Enviando…" : "Mandarme el código"}
            </button>
          </form>
        ) : (
          <form key="codigo" onSubmit={verificar} className="despliega mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[15px] font-semibold">Código</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={10}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                className={`${campo} text-center font-mono text-2xl tracking-[0.25em]`}
              />
            </label>
            <button disabled={cargando || codigo.length < 6} className="boton-duro h-12 w-full border-2 border-tinta bg-corona font-display text-[24px] tracking-[0.05em] text-carbon">
              {cargando ? "Entrando…" : "Entrar"}
            </button>
            <button type="button" onClick={() => setPaso("correo")} className="w-full text-[14px] text-texto-2 underline hover:text-texto">
              Usar otro correo
            </button>
          </form>
        )}
        {error && <p className="mt-4 text-[14px] font-semibold text-aviso">{error}</p>}
      </div>
    </main>
  );
}
