"use server";

import { revalidatePath } from "next/cache";
import { asegurarCuenta, clienteActual, guardarEnCuenta } from "@/lib/cuenta";
import { anotarError } from "@/lib/errores-servidor";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const SIN_SESION = "Tu sesión expiró. Vuelve a entrar.";
const FALLO = "No se pudo guardar. Prueba de nuevo.";

/** Se llama apenas el código fue correcto: deja la cuenta creada y, si venía de un pedido, lo guarda en ella. */
export async function completarEntrada(pedido?: { id: string; t: string }): Promise<{ error?: string }> {
  const c = await clienteActual();
  if (!c) return { error: SIN_SESION };
  try {
    await asegurarCuenta(c);
    if (pedido && /^[0-9a-f-]{36}$/i.test(String(pedido.id))) await guardarEnCuenta(c, String(pedido.id), String(pedido.t));
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "cuenta/entrar", error: e, usuarioId: c.id });
    return { error: FALLO };
  }
  return {};
}

export async function guardarMisDatos(nombre: string, telefono: string): Promise<{ error?: string }> {
  const c = await clienteActual();
  if (!c) return { error: SIN_SESION };
  const n = String(nombre).trim();
  const t = String(telefono).replace(/[\s()-]/g, "");
  if (n.length < 2 || n.length > 80) return { error: "Escribe tu nombre." };
  if (!/^\+?\d{8,15}$/.test(t)) return { error: "Escribe un teléfono válido, por ejemplo +56 9 1234 5678." };
  const { error } = await supabaseDeServicioObligatorio().from("cuentas_clientes").upsert([{ user_id: c.id, email: c.email, nombre: n, telefono: t }], { onConflict: "user_id" });
  if (error) {
    await anotarError({ origen: "servidor", donde: "cuenta/datos", error, usuarioId: c.id });
    return { error: FALLO };
  }
  revalidatePath("/mi-cuenta");
  return {};
}
