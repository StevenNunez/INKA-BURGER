import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { enviarCorreo, sitio } from "./correo";
import { anotarError } from "./errores-servidor";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";

/** A la misma persona no se le escribe más de una vez en este plazo. */
export const DIAS_ENTRE_CORREOS = 30;
export const MAXIMO_POR_VEZ = 40;

const llave = (email: string) => createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(`baja:${email}`).digest("base64url").slice(0, 24);
export const enlaceDeBaja = (email: string) => `${sitio()}/baja?e=${encodeURIComponent(email)}&t=${llave(email)}`;
export function bajaValida(email: string, token: string) {
  const a = Buffer.from(token);
  const b = Buffer.from(llave(email));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** De estos correos, a cuáles se les puede escribir hoy: sin baja pedida ni un correo reciente. */
export async function aQuienes(emails: string[]): Promise<string[]> {
  const unicos = [...new Set(emails.map((e) => e.toLowerCase()))];
  if (!unicos.length) return [];
  const sb = supabaseDeServicioObligatorio();
  const [bajas, recientes] = await Promise.all([
    sb.from("bajas_publicidad").select("email").in("email", unicos),
    sb.from("campanas_envios").select("email").in("email", unicos).gte("enviado_en", new Date(Date.now() - DIAS_ENTRE_CORREOS * 86_400_000).toISOString()),
  ]);
  const error = bajas.error ?? recientes.error;
  if (error) throw error;
  const fuera = new Set([...(bajas.data ?? []), ...(recientes.data ?? [])].map((x) => x.email));
  return unicos.filter((e) => !fuera.has(e));
}

export async function invitarAVolver(personas: { nombre: string; email: string }[], cupon: { codigo: string; texto: string }) {
  const sb = supabaseDeServicioObligatorio();
  let enviados = 0;
  for (const p of personas) {
    // Se anota antes de mandar: si algo se corta a la mitad, nadie recibe el correo dos veces.
    const { error } = await sb.from("campanas_envios").insert({ email: p.email, codigo: cupon.codigo });
    if (error) throw error;
    try {
      await enviarCorreo({
        para: p.email,
        asunto: `${p.nombre.split(" ")[0]}, te guardamos ${cupon.texto} 🍔`,
        vistaPrevia: `Con el código ${cupon.codigo} en tu próximo pedido`,
        subtitulo: "Te echamos de menos",
        titulo: `¿Una Inka hoy, ${p.nombre.split(" ")[0]}?`,
        resumen: [["Tu código", cupon.codigo], ["Vale por", cupon.texto]],
        mensaje: `Hace rato que no pides, así que te dejamos ${cupon.texto}. El botón ya lleva el código puesto.`,
        boton: { texto: "Pedir con mi descuento", url: `${sitio()}/promos?cupon=${cupon.codigo}` },
        baja: enlaceDeBaja(p.email),
      });
      enviados++;
    } catch (e) {
      await anotarError({ origen: "servidor", donde: "campana/enviar", error: e });
    }
  }
  return enviados;
}
