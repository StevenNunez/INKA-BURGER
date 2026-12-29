import "server-only";

import { enlaceDeBaja } from "./campana";
import { enviarCorreo, sitio } from "./correo";
import { anotarError } from "./errores-servidor";
import { preventaDe, volviendo, type Ajustes, type Regreso } from "./local";
import { mercadoPagoConfigurado } from "./mercadopago";
import { fechaDeRegreso } from "./negocio";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";

/**
 * Qué ve el público: «volvemos» anuncia el regreso sin precios ni carrito; «preventa» deja pedir desde ya
 * para el día de la apertura, y solo existe si hay cómo pagar; «normal» es la venta de siempre.
 */
export type ModoSitio = "normal" | "volvemos" | "preventa";
export function modoDelSitio(a: Ajustes): ModoSitio {
  if (!volviendo(a)) return "normal";
  return preventaDe(a) && (mercadoPagoConfigurado() || a.transferencia?.activa) ? "preventa" : "volvemos";
}

/* --------------------------------------------------- lista de «avísame» */

export type Aviso = "preventa" | "apertura";
const COLUMNA = { preventa: "aviso_preventa_en", apertura: "aviso_apertura_en" } as const;
/** De a pocos: es la casilla de siempre, y mandar cientos de golpe la deja como spam. */
export const AVISOS_POR_VEZ = 40;

export async function anotarInteresado(email: string) {
  // Si ya estaba, se renueva la fecha: anotarse otra vez vale más que una baja anterior.
  const { error } = await supabaseDeServicioObligatorio().from("avisos_apertura").upsert([{ email, creado_en: new Date().toISOString() }], { onConflict: "email" });
  if (error) throw error;
}

export type ResumenLista = { total: number; preventa: number; apertura: number };
/** Cuántos hay y a cuántos se les avisó cada cosa. */
export async function resumenDeLista(demo: boolean): Promise<ResumenLista> {
  const contar = () => supabaseDeServicioObligatorio().from("avisos_apertura").select("email", { head: true, count: "exact" }).eq("es_demo", demo);
  const [t, p, a] = await Promise.all([contar(), contar().not(COLUMNA.preventa, "is", null), contar().not(COLUMNA.apertura, "is", null)]);
  const error = t.error ?? p.error ?? a.error;
  if (error) throw error;
  return { total: t.count ?? 0, preventa: p.count ?? 0, apertura: a.count ?? 0 };
}

function textoDe(que: Aviso, r: Regreso) {
  const dia = fechaDeRegreso(r.fecha);
  return que === "preventa"
    ? {
        asunto: `Ya puedes pedir tu Inka para el ${dia} 🍔`,
        vistaPrevia: `${r.porcentaje}% de descuento y un obsequio por pedir antes`,
        titulo: "Se abrió la preventa",
        resumen: [["Tu descuento", `${r.porcentaje}% en la comida`], ["De regalo", r.obsequio], ["Te llega", `El ${dia}, a la hora que elijas`]] as [string, string][],
        mensaje: "Nos pediste que te avisáramos. Elige lo que quieres comer ese día, págalo ahora con el descuento y nosotros te lo llevamos. El despacho se cobra aparte.",
        boton: { texto: "Hacer mi pedido", url: `${sitio()}/#burgers` },
      }
    : {
        asunto: "¡Volvimos! Inka Burger ya está recibiendo pedidos 🍔",
        vistaPrevia: "Pide en la página y te lo llevamos",
        titulo: "¡Volvimos!",
        resumen: [] as [string, string][],
        mensaje: "Nos pediste que te avisáramos y aquí estamos. Pide en la página y te lo llevamos a tu puerta, en La Serena.",
        boton: { texto: "Ver la carta", url: `${sitio()}/` },
      };
}

/** Le escribe a quienes todavía no recibieron este aviso, sin los que se dieron de baja después de anotarse. */
export async function avisarALaLista(que: Aviso, r: Regreso): Promise<{ enviados: number; quedan: number }> {
  const sb = supabaseDeServicioObligatorio();
  const columna = COLUMNA[que];
  const { data, error } = await sb.from("avisos_apertura").select("email, creado_en").eq("es_demo", false).is(columna, null).order("creado_en").limit(AVISOS_POR_VEZ);
  if (error) throw error;
  const anotado = new Map((data ?? []).map((x) => [x.email as string, Date.parse(x.creado_en as string)]));
  const emails = [...anotado.keys()];
  const { data: bajas, error: e2 } = await sb.from("bajas_publicidad").select("email, creado_en").in("email", emails);
  if (e2) throw e2;
  const fuera = new Set((bajas ?? []).filter((x) => Date.parse(x.creado_en as string) > anotado.get(x.email as string)!).map((x) => x.email));
  let enviados = 0;
  for (const email of emails) {
    // Se marca antes de mandar: si algo se corta a la mitad, nadie recibe el correo dos veces.
    const { data: mio, error: e3 } = await sb.from("avisos_apertura").update({ [columna]: new Date().toISOString() }).eq("email", email).is(columna, null).select("email").maybeSingle();
    if (e3) throw e3;
    if (!mio || fuera.has(email)) continue;
    try {
      await enviarCorreo({ para: email, subtitulo: "Volvemos a La Serena", ...textoDe(que, r), baja: enlaceDeBaja(email), motivoBaja: "Te escribimos porque dejaste tu correo en nuestra página para saber del regreso." });
      enviados++;
    } catch (e) {
      await anotarError({ origen: "servidor", donde: `regreso/avisar-${que}`, error: e });
    }
  }
  const { count } = await sb.from("avisos_apertura").select("email", { head: true, count: "exact" }).eq("es_demo", false).is(columna, null);
  return { enviados, quedan: count ?? 0 };
}
