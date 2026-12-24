import "server-only";

import { createHash } from "node:crypto";
import { correoConfigurado, enviarCorreo } from "./correo";
import { supabaseDeServicio } from "./supabase/servidor";

/**
 * El registro de errores (migración 0001, tabla `errores`).
 *
 * Todo error que la app no supo resolver pasa por acá: queda en los registros
 * de Vercel, en la tabla `errores` agrupado por huella, y la primera vez que
 * aparece uno nuevo (solo en producción) sale un aviso a Teo Labs.
 *
 * Nunca lanza: anotar un error no puede convertirse en un segundo error.
 */

export type ErrorAnotado = {
  origen: "navegador" | "servidor";
  donde: string;
  error: unknown;
  detalle?: Record<string, unknown>;
  usuarioId?: string | null;
};

/**
 * Topes por hora, contados en la base (valen para todos los servidores a la vez). /api/errores es
 * pública: sin esto, cualquiera podría llenar la tabla y bloquear la casilla que confirma los pedidos.
 */
const CORREOS_POR_HORA = { navegador: 5, servidor: 15 };
const NUEVOS_DEL_NAVEGADOR_POR_HORA = 100;

const AVISO_A = () => process.env.AVISO_ERRORES_A?.trim() || process.env.ADMIN_EMAIL?.trim() || "hola@teolabs.app";

function normalizar(mensaje: string) {
  return mensaje
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\b\d+([.,]\d+)*\b/g, "<n>")
    .replace(/"[^"]{0,200}"/g, '"…"')
    .trim()
    .slice(0, 500);
}

export function mensajeDe(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export async function anotarError(e: ErrorAnotado): Promise<void> {
  const mensaje = mensajeDe(e.error).slice(0, 2000);
  const pila = e.error instanceof Error ? e.error.stack?.split("\n").slice(0, 8).join("\n") : undefined;
  const entorno = process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "desconocido";

  console.error(`[error ${e.origen}] ${e.donde}: ${mensaje}`, pila ?? "");

  try {
    const sb = supabaseDeServicio();
    if (!sb) return;

    const { count } = await sb
      .from("errores")
      .select("huella", { head: true, count: "exact" })
      .eq("origen", e.origen)
      .gte("primera_vez", new Date(Date.now() - 3600_000).toISOString());
    const nuevosEnLaHora = count ?? 0;
    if (e.origen === "navegador" && nuevosEnLaHora >= NUEVOS_DEL_NAVEGADOR_POR_HORA) return;

    const huella = createHash("sha256").update(`${e.origen}|${e.donde}|${normalizar(mensaje)}`).digest("hex").slice(0, 32);
    const { data: esNuevo, error } = await sb.rpc("registrar_error", {
      p_huella: huella,
      p_origen: e.origen,
      p_donde: e.donde,
      p_mensaje: mensaje,
      p_detalle: { ...e.detalle, ...(pila ? { pila } : {}), entorno },
      p_usuario_id: e.usuarioId ?? null,
    });
    if (error) {
      console.error("[error] No se pudo anotar en la tabla errores:", error.message);
      return;
    }

    // Solo desde producción: probando en localhost no se llena la casilla.
    if (esNuevo === true && entorno === "production" && nuevosEnLaHora < CORREOS_POR_HORA[e.origen] && correoConfigurado()) {
      await enviarCorreo({
        para: AVISO_A(),
        asunto: `Error nuevo en Inka Burger · ${e.donde}`,
        vistaPrevia: mensaje.slice(0, 120),
        subtitulo: "Registro de errores",
        titulo: "Apareció un error nuevo",
        resumen: [
          ["Dónde", e.donde],
          ["Origen", e.origen === "navegador" ? "Pantalla (navegador)" : "Servidor"],
          ["Usuario", e.usuarioId ?? "—"],
          ["Huella", huella],
        ],
        mensaje: `${mensaje}\n\nEl detalle está en Supabase → tabla errores. No vuelve a avisar hasta marcarlo resuelto.`,
      }).catch((x) => console.error("[error] No se pudo avisar por correo:", mensajeDe(x)));
    }
  } catch (x) {
    console.error("[error] Falló el registro de errores:", mensajeDe(x));
  }
}
