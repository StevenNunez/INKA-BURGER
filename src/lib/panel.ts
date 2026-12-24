import "server-only";

import { redirect } from "next/navigation";
import { personalActual } from "./supabase/servidor";

export type Persona = NonNullable<Awaited<ReturnType<typeof personalActual>>>;

/** Para páginas del panel: sin sesión va a entrar; si la sección es solo de admin, la cocina vuelve a pedidos. */
export async function exigirPersonal(soloAdmin = false): Promise<Persona> {
  const persona = await personalActual();
  if (!persona) redirect("/panel/entrar");
  if (soloAdmin && persona.rol !== "admin") redirect("/panel");
  return persona;
}

/** Para acciones del panel: la persona si es admin, o el texto del error para mostrar. */
export async function adminOError(): Promise<Persona | string> {
  const persona = await personalActual();
  if (!persona) return "Tu sesión expiró. Vuelve a entrar.";
  if (persona.rol !== "admin") return "Esto solo lo puede cambiar un administrador.";
  return persona;
}

/** La cuenta de soporte técnico (`SOPORTE_EMAIL`): siempre es administradora y nadie más puede quitarla ni cambiarla. */
export function esSoporte(email: string) {
  const soporte = process.env.SOPORTE_EMAIL?.trim().toLowerCase();
  return !!soporte && email.trim().toLowerCase() === soporte;
}

/**
 * Las cuentas demo (dominio .test, que no existe) ven solo pedidos y clientes de muestra; el resto,
 * solo los de verdad. Así la demo se puede mostrar siempre sin ensuciar las ventas del local.
 */
export const veDemo = (persona: Pick<Persona, "email">) => persona.email.endsWith(".test");

/** Un id legible a partir de un nombre: "Inka Clásica" → "inka-clasica". */
export function slug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}
