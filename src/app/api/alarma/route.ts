import { avisarEquipo } from "@/lib/avisos";
import { anotarError } from "@/lib/errores-servidor";
import { NEGOCIO } from "@/lib/negocio";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const MINUTOS = 5;
const MINUTOS_SIN_REPARTIDOR = 3;

/**
 * Pedidos pagados que nadie ha tomado en 5 minutos: suena en los teléfonos del equipo. La llama la base
 * cada minuto, solo si hay alguno. Es pública sin riesgo: no recibe datos, no los devuelve, y cada pedido
 * avisa una sola vez. También avisa de los envíos que ningún repartidor tomó en 3 minutos.
 */
export async function POST() {
  try {
    const sb = supabaseDeServicioObligatorio();
    const { data, error } = await sb
      .from("pedidos")
      .select("id, numero, nombre, apodo, es_demo, agendado_para, pagado_en")
      .eq("estado", "pagado")
      .eq("es_demo", false)
      .is("alarma_en", null)
      .limit(50);
    if (error) throw error;
    const ahora = Date.now();
    for (const p of data ?? []) {
      const desde = p.agendado_para ? Date.parse(p.agendado_para) - NEGOCIO.prepararAntes * 60_000 : Date.parse(p.pagado_en);
      const espera = ahora - desde;
      if (!(espera >= MINUTOS * 60_000 && espera < 3 * 3600_000)) continue;
      const { data: mio } = await sb.from("pedidos").update({ alarma_en: new Date().toISOString() }).eq("id", p.id).eq("estado", "pagado").is("alarma_en", null).select("id").maybeSingle();
      if (mio) await avisarEquipo({ titulo: `⚠️ Nadie ha tomado el pedido #${p.numero}`, cuerpo: `${p.apodo || p.nombre} espera hace ${Math.floor(espera / 60_000)} minutos. Ábrelo en el panel.`, tag: `equipo-${p.id}` }, false);
    }
    const { data: envios, error: e2 } = await sb
      .from("pedidos")
      .update({ sin_repartidor_en: new Date(ahora).toISOString() })
      .in("estado", ["en_preparacion", "listo"])
      .eq("es_demo", false)
      .is("repartidor_id", null)
      .is("sin_repartidor_en", null)
      .gte("ofrecido_en", new Date(ahora - 3 * 3600_000).toISOString())
      .lt("ofrecido_en", new Date(ahora - MINUTOS_SIN_REPARTIDOR * 60_000).toISOString())
      .select("id, numero");
    if (e2) throw e2;
    for (const p of envios ?? []) await avisarEquipo({ titulo: `🛵 Nadie ha tomado el envío #${p.numero}`, cuerpo: "Asigna a alguien desde el panel o vuelve a ofrecerlo.", tag: `equipo-${p.id}` }, false);
    return Response.json({ ok: true });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/alarma", error: e });
    return Response.json({ ok: false }, { status: 500 });
  }
}
