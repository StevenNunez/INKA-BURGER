import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { AJUSTES_BASE, type Ajustes } from "./local";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";

/** Los ajustes recién leídos de la base: los que se usan para aceptar un pedido. */
export async function leerAjustes(): Promise<Ajustes> {
  const { data: f, error } = await supabaseDeServicioObligatorio().from("ajustes_local").select("*").eq("id", 1).maybeSingle();
  // Sin la tabla todavía, rige el horario de partida.
  if (error?.code === "PGRST205" || error?.code === "42P01" || (!error && !f)) return AJUSTES_BASE;
  if (error) throw new Error(`No se pudieron leer los ajustes del local: ${error.message}`);
  return {
    horario: f.horario,
    cierres: f.cierres,
    pausa: f.pausa,
    telefono: f.telefono,
    instagram: f.instagram,
    razonSocial: f.razon_social,
    rut: f.rut,
    demora: { retiro: f.demora_retiro, delivery: f.demora_delivery },
    tope: f.tope_pedidos ?? null,
    extra: f.demora_extra ?? null,
    transferencia: f.transferencia ?? null,
    regreso: f.regreso ?? null,
  };
}

async function guardados() {
  "use cache";
  cacheLife("minutes");
  cacheTag("local");
  return leerAjustes();
}

/** Los ajustes para mostrar en el sitio. Se renuevan al tiro cuando el local los cambia. Que fallen no bota la página. */
export async function obtenerAjustes(): Promise<Ajustes> {
  try {
    return await guardados();
  } catch {
    return AJUSTES_BASE;
  }
}
