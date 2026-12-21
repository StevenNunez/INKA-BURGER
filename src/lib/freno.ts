/**
 * Freno simple por clave (IP, correo). En serverless vale por instancia: es un
 * respaldo contra el abuso, no la única defensa.
 */
const vistos = new Map<string, { desde: number; n: number }>();

export function frenar(clave: string, maximo: number, ventanaMs: number): boolean {
  const ahora = Date.now();
  if (vistos.size > 5000) vistos.clear();
  const v = vistos.get(clave);
  if (!v || ahora - v.desde > ventanaMs) {
    vistos.set(clave, { desde: ahora, n: 1 });
    return false;
  }
  v.n += 1;
  return v.n > maximo;
}

export const ipDe = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "sin-ip";
