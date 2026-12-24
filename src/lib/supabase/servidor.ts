import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";

const URL_SB = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

let servicio: SupabaseClient | null = null;

/** Cliente con la clave de servicio: salta RLS. Solo en el servidor. Null si falta configurar. */
export function supabaseDeServicio(): SupabaseClient | null {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL_SB() || !clave) return null;
  servicio ??= createClient(URL_SB(), clave, { auth: { persistSession: false, autoRefreshToken: false } });
  return servicio;
}

export function supabaseDeServicioObligatorio(): SupabaseClient {
  const sb = supabaseDeServicio();
  if (!sb) throw new Error("Supabase no está configurado (faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY).");
  return sb;
}

/** Cliente con la sesión de quien navega (cookies). */
export async function supabaseDeSesion() {
  const almacen = await cookies();
  // La sesión de Supabase lee la hora (vencimiento del token): solo en la petición, nunca al prerenderizar.
  await io();
  return createServerClient(URL_SB(), ANON(), {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies; el proxy las renueva.
        }
      },
    },
  });
}

/** El usuario con sesión, solo si es del personal del local. Una consulta por petición, aunque la pidan el menú y la página. */
export const personalActual = cache(async () => {
  const sb = await supabaseDeSesion();
  // El proxy ya validó la sesión con Supabase en esta misma petición; aquí basta comprobar la firma del token.
  // Quitar a alguien de `personal` corta su acceso de inmediato, porque la lista se lee siempre.
  const { data } = await sb.auth.getClaims();
  if (!data?.claims.sub) return null;
  const { data: fila } = await supabaseDeServicioObligatorio()
    .from("personal")
    .select("user_id, email, nombre, rol")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  return fila as { user_id: string; email: string; nombre: string; rol: "admin" | "cocina" } | null;
});
