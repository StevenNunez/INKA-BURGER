import { NextResponse } from "next/server";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { anotarInteresado } from "@/lib/regreso";

const Entrada = z.object({ email: z.string().trim().toLowerCase().max(120).email() });

/** «Avísame cuando abran»: guarda el correo. Responde lo mismo si ya estaba, para no contar quién está en la lista. */
export async function POST(req: Request) {
  if (frenar(`regreso:${ipDe(req)}`, 6, 10 * 60_000)) return NextResponse.json({ error: "Demasiados intentos seguidos. Espera unos minutos." }, { status: 429 });
  const leido = Entrada.safeParse(await req.json().catch(() => null));
  if (!leido.success) return NextResponse.json({ error: "Ese correo no se ve bien. Revísalo." }, { status: 400 });
  try {
    await anotarInteresado(leido.data.email);
    return NextResponse.json({ ok: true });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/regreso", error: e });
    return NextResponse.json({ error: "No pudimos guardar tu correo. Prueba de nuevo en un momento." }, { status: 500 });
  }
}
