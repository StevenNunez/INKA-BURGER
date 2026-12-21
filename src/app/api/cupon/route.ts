import { NextResponse } from "next/server";
import { z } from "zod";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { aplicarCupon, ErrorDePedido } from "@/lib/pedidos";

const Entrada = z.object({ codigo: z.string().trim().min(3).max(20), subtotal: z.number().int().min(0).max(5_000_000) });

/** Muestra el descuento de un cupón antes de pagar. Al pagar se vuelve a revisar con el subtotal real. */
export async function POST(req: Request) {
  if (frenar(`cupon:${ipDe(req)}`, 12, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiados intentos. Espera unos minutos." }, { status: 429 });
  }
  const leido = Entrada.safeParse(await req.json().catch(() => null));
  if (!leido.success) return NextResponse.json({ error: "Escribe el código tal como te llegó." }, { status: 400 });
  try {
    const c = await aplicarCupon(leido.data.codigo, leido.data.subtotal);
    return NextResponse.json(c);
  } catch (e) {
    if (e instanceof ErrorDePedido) return NextResponse.json({ error: e.message }, { status: 400 });
    await anotarError({ origen: "servidor", donde: "api/cupon", error: e });
    return NextResponse.json({ error: "No pudimos revisar el código. Prueba de nuevo." }, { status: 500 });
  }
}
