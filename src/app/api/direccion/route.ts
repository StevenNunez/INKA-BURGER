import { NextResponse } from "next/server";
import { z } from "zod";
import { buscarDireccion } from "@/lib/direcciones";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";

/** Sugerencias mientras se escribe la dirección de entrega. */
export async function POST(req: Request) {
  if (frenar(`direccion:${ipDe(req)}`, 80, 10 * 60_000)) return NextResponse.json({ error: "Demasiadas búsquedas. Marca tu casa en el mapa." }, { status: 429 });
  const leido = z.object({ q: z.string().trim().min(3).max(120) }).safeParse(await req.json().catch(() => null));
  if (!leido.success) return NextResponse.json({ lugares: [] });
  try {
    return NextResponse.json({ lugares: await buscarDireccion(leido.data.q) });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/direccion", error: e });
    return NextResponse.json({ error: "No pudimos buscar la dirección. Márcala en el mapa." }, { status: 502 });
  }
}
