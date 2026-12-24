import "server-only";

import { NextResponse } from "next/server";
import { correoConfigurado, enviarCorreo } from "./correo";
import { anotarError } from "./errores-servidor";
import { frenar, ipDe } from "./freno";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";

type Textos = { subtitulo: string; asunto: (codigo: string) => string; titulo: string; mensaje: string };

/**
 * Manda un código de acceso desde nuestro correo (no el de Supabase). `textos` recibe el correo ya
 * revisado y decide qué decir; si devuelve null no se manda nada, pero se responde lo mismo para no
 * revelar quién tiene acceso.
 */
export async function mandarCodigo(req: Request, donde: string, textos: (correo: string) => Promise<Textos | null>) {
  const { email } = ((await req.json().catch(() => ({}))) ?? {}) as { email?: unknown };
  const correo = (typeof email === "string" ? email : "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo) || correo.length > 120) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }
  if (frenar(`codigo:${correo}`, 1, 45_000) || frenar(`codigo-ip:${ipDe(req)}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "Espera un momento antes de pedir otro código." }, { status: 429 });
  }
  if (!correoConfigurado()) return NextResponse.json({ error: "El envío de correos no está disponible." }, { status: 503 });

  const t = await textos(correo);
  if (!t) return NextResponse.json({ ok: true });

  // Si el correo es nuevo, Supabase crea el usuario al generar el código.
  const { data, error } = await supabaseDeServicioObligatorio().auth.admin.generateLink({ type: "magiclink", email: correo });
  const codigo = data?.properties?.email_otp;
  if (error || !codigo) {
    await anotarError({ origen: "servidor", donde, error: error ?? new Error("Sin código") });
    return NextResponse.json({ error: "No se pudo generar el código." }, { status: 500 });
  }

  try {
    await enviarCorreo({
      para: correo,
      subtitulo: t.subtitulo,
      asunto: t.asunto(codigo),
      vistaPrevia: `Tu código es ${codigo}. Vale por una hora.`,
      titulo: t.titulo,
      resumen: [],
      mensaje: t.mensaje,
      codigo,
    });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: `${donde}/envio`, error: e });
    return NextResponse.json({ error: "No se pudo enviar el correo. Intenta de nuevo." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
