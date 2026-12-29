"use client";

import Link from "next/link";
import { useState } from "react";
import { mensajeParaPersona } from "@/lib/errores";

/** Deja el correo para saber cuándo abren (y cuándo parte la preventa). */
export default function Avisame({ texto }: { texto: string }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "listo">("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError("Ese correo no se ve bien. Revísalo.");
    setError("");
    setEstado("enviando");
    try {
      const r = await fetch("/api/regreso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) return setEstado("listo");
      setError(d.error ?? "No pudimos guardar tu correo. Prueba de nuevo.");
    } catch (x) {
      setError(mensajeParaPersona(x, "regreso/avisame"));
    }
    setEstado("");
  }

  if (estado === "listo")
    return (
      <p role="status" className="animate-golpe border-2 border-tinta bg-papel p-4 text-[17px] font-semibold text-tinta">
        ¡Anotado! Te escribimos a <span className="break-all">{email.trim()}</span>.
      </p>
    );
  return (
    <form onSubmit={enviar} noValidate>
      <label htmlFor="avisame-correo" className="block font-semibold">
        {texto}
      </label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          id="avisame-correo"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          maxLength={120}
          placeholder="tu@correo.cl"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!error}
          aria-describedby="avisame-nota"
          className="h-14 w-full min-w-0 shrink-0 border-2 sm:w-auto sm:flex-1 sm:shrink border-tinta bg-white px-4 text-[17px] text-tinta placeholder:text-tinta/55"
        />
        <button type="submit" disabled={estado === "enviando"} className="boton-duro h-14 border-2 border-tinta bg-corona px-7 font-display text-[26px] tracking-[0.05em] text-carbon">
          {estado === "enviando" ? "Anotando…" : "Avísame"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[15px] font-semibold text-aviso">
          {error}
        </p>
      )}
      <p id="avisame-nota" className="mt-3 text-[14px] text-texto-2">
        Solo te escribimos por el regreso. Te sales cuando quieras, desde el mismo correo.{" "}
        <Link href="/privacidad" className="underline underline-offset-2">
          Privacidad
        </Link>
      </p>
    </form>
  );
}
