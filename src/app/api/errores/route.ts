import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";

/**
 * Los errores que ve una persona en pantalla llegan acá (lib/errores.ts).
 * Pública a propósito: solo acepta texto corto y pocos avisos por minuto.
 */
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

export async function POST(req: Request) {
  if (frenar(`errores:${ipDe(req)}`, 30, 60_000)) return new Response(null, { status: 429 });
  const cuerpo = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const donde = texto(cuerpo?.donde, 200);
  const mensaje = texto(cuerpo?.mensaje, 2000);
  if (!donde || !mensaje) return new Response(null, { status: 400 });

  const error = new Error(mensaje);
  error.stack = texto(cuerpo?.pila, 4000) ?? undefined;
  await anotarError({
    origen: "navegador",
    donde,
    error,
    detalle: { pagina: texto(cuerpo?.pagina, 300), navegador: req.headers.get("user-agent")?.slice(0, 300) },
  });
  return new Response(null, { status: 204 });
}
