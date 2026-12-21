import { NextResponse } from "next/server";
import { correoConfigurado, enviarCorreo } from "@/lib/correo";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";


/**
 * Código de acceso al panel, enviado desde nuestro correo (no el de Supabase).
 * Solo se manda a correos que están en `personal`; a los demás se les responde
 * lo mismo, para no revelar quién es del equipo.
 */
export async function POST(req: Request) {
  const { email } = ((await req.json().catch(() => ({}))) ?? {}) as { email?: string };
  const correo = (email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo) || correo.length > 120) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }
  if (frenar(`codigo:${correo}`, 1, 45_000) || frenar(`codigo-ip:${ipDe(req)}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "Espera un momento antes de pedir otro código." }, { status: 429 });
  }
  if (!correoConfigurado()) return NextResponse.json({ error: "El envío de correos no está disponible." }, { status: 503 });

  const sb = supabaseDeServicioObligatorio();
  const { data: persona } = await sb.from("personal").select("nombre").eq("email", correo).maybeSingle();
  if (!persona) return NextResponse.json({ ok: true });

  const { data, error } = await sb.auth.admin.generateLink({ type: "magiclink", email: correo });
  const codigo = data?.properties?.email_otp;
  if (error || !codigo) {
    await anotarError({ origen: "servidor", donde: "api/codigo", error: error ?? new Error("Sin código") });
    return NextResponse.json({ error: "No se pudo generar el código." }, { status: 500 });
  }

  try {
    await enviarCorreo({
      para: correo,
      subtitulo: "Panel del local",
      asunto: `Tu código para el panel: ${codigo}`,
      vistaPrevia: `Tu código es ${codigo}. Vale por una hora.`,
      titulo: `Hola, ${persona.nombre.split(" ")[0]}`,
      resumen: [],
      mensaje: "Escribe este código en el panel para entrar. Vale por una hora. Si no lo pediste, ignora este correo.",
      codigo,
    });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/codigo/envio", error: e });
    return NextResponse.json({ error: "No se pudo enviar el correo. Intenta de nuevo." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
