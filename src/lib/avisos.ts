import "server-only";

import { sendNotification } from "web-push";
import { correoConfigurado, enviarCorreo, sitio } from "./correo";
import { anotarError } from "./errores-servidor";
import { fechaLarga, NEGOCIO } from "./negocio";
import { tokenDePedido, tokenValido } from "./pedidos";
import { supabaseDeServicioObligatorio } from "./supabase/servidor";
import type { EstadoPedido } from "./tipos";

/** Los avisos al cliente cuando su pedido avanza: notificación en el teléfono y, en lo importante, correo. */

/**
 * El servidor le escribe a la dirección que entrega el navegador: solo se aceptan las de los
 * servicios de avisos conocidos (Chrome, Safari, Firefox, Edge), nunca una cualquiera.
 */
const SERVICIOS = [".googleapis.com", ".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];
export function direccionDeAvisos(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && !u.username && SERVICIOS.some((s) => u.hostname.endsWith(s));
  } catch {
    return false;
  }
}

type FilaAviso = {
  id: string;
  numero: number;
  nombre: string;
  apodo?: string | null;
  email: string | null;
  entrega: "delivery" | "retiro";
  cuando: "ahora" | "agendado";
  agendado_para: string | null;
  token_hash: string;
  cliente_id: string | null;
  es_demo: boolean;
};

type Texto = { titulo: string; cuerpo: string; correo?: boolean };

export function textoDelAviso(p: Pick<FilaAviso, "numero" | "entrega" | "cuando" | "agendado_para">, estado: EstadoPedido): Texto | null {
  const n = `Pedido #${p.numero}`;
  switch (estado) {
    case "pagado":
      return { titulo: "¡Recibimos tu pedido!", cuerpo: p.cuando === "agendado" && p.agendado_para ? `${n}, agendado para el ${fechaLarga(p.agendado_para)}.` : `${n}. Te avisamos cuando entre a la plancha.` };
    case "en_preparacion":
      return { titulo: "Tu pedido está en la plancha 🔥", cuerpo: `${n}. Ya lo estamos preparando.` };
    case "listo":
      // Un delivery listo todavía no sale: el aviso que sirve es el de "en camino".
      return p.entrega === "retiro" ? { titulo: "¡Tu pedido está listo! 🍔", cuerpo: `${n}. Pasa a buscarlo a ${NEGOCIO.direccion}.`, correo: true } : null;
    case "en_camino":
      return { titulo: "Tu pedido va en camino 🛵", cuerpo: `${n}. Ten el teléfono a mano.`, correo: true };
    case "cancelado":
      return { titulo: "Tu pedido se canceló", cuerpo: `${n}. Toca para ver el detalle.` };
    default:
      return null;
  }
}

type Dispositivo = { id: string; endpoint: string; p256dh: string; auth: string };

/** Los teléfonos que siguen este pedido, más los de la cuenta a la que pertenece. */
async function dispositivosDe(p: FilaAviso): Promise<Dispositivo[]> {
  const sb = supabaseDeServicioObligatorio();
  const campos = "id, endpoint, p256dh, auth";
  const [siguen, cuenta] = await Promise.all([
    sb.from("avisos_pedidos").select("dispositivo_id").eq("pedido_id", p.id),
    p.cliente_id || !p.email ? null : sb.from("cuentas_clientes").select("user_id").eq("email", p.email).maybeSingle(),
  ]);
  if (siguen.error) throw siguen.error;
  const duenos = [p.cliente_id, cuenta?.data?.user_id].filter((x): x is string => !!x);
  const ids = (siguen.data ?? []).map((x) => x.dispositivo_id as string);
  const [a, b] = await Promise.all([
    ids.length ? sb.from("avisos_dispositivos").select(campos).in("id", ids) : null,
    duenos.length ? sb.from("avisos_dispositivos").select(campos).in("user_id", duenos) : null,
  ]);
  if (a?.error ?? b?.error) throw a?.error ?? b?.error;
  return [...new Map([...(a?.data ?? []), ...(b?.data ?? [])].map((d) => [d.id as string, d as Dispositivo])).values()];
}

async function mandarPush(p: FilaAviso, t: Texto, ruta: string) {
  if (!process.env.VAPID_PRIVATE_KEY) return;
  await enviarPush(await dispositivosDe(p), { titulo: t.titulo, cuerpo: t.cuerpo, url: ruta, tag: `pedido-${p.id}` });
}

async function enviarPush(telefonos: Dispositivo[], aviso: { titulo: string; cuerpo: string; url: string; tag: string }) {
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!publica || !privada || !telefonos.length) return;
  const mensaje = JSON.stringify(aviso);
  const muertos: string[] = [];
  await Promise.all(
    telefonos.map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, mensaje, {
          vapidDetails: { subject: "mailto:hola@teolabs.app", publicKey: publica, privateKey: privada },
          TTL: 2 * 3600, // pasado ese rato, "va en camino" ya no sirve
          urgency: "high",
          timeout: 8000,
        });
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        // 404/410: desinstaló la app o quitó el permiso.
        if (codigo === 404 || codigo === 410) muertos.push(d.id);
        else await anotarError({ origen: "servidor", donde: "avisos/push", error: e, detalle: { aviso: aviso.tag, codigo } });
      }
    }),
  );
  if (muertos.length) await supabaseDeServicioObligatorio().from("avisos_dispositivos").delete().in("id", muertos);
}

/** Suena en los teléfonos del equipo que lo activaron en el panel. Nunca lanza. Quien sale de `personal` deja de recibirlos. */
export async function avisarEquipo(a: { titulo: string; cuerpo: string; tag: string; url?: string }, demo: boolean): Promise<void> {
  try {
    if (!process.env.VAPID_PRIVATE_KEY) return;
    const sb = supabaseDeServicioObligatorio();
    const { data: personas, error } = await sb.from("personal").select("user_id, email");
    if (error) throw error;
    const ids = (personas ?? []).filter((x) => x.email.endsWith(".test") === demo).map((x) => x.user_id as string);
    if (!ids.length) return;
    const { data, error: e2 } = await sb.from("avisos_dispositivos").select("id, endpoint, p256dh, auth").eq("equipo", true).in("user_id", ids);
    if (e2) throw e2;
    await enviarPush((data ?? []) as Dispositivo[], { ...a, url: a.url ?? "/panel" });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "avisos/equipo", error: e });
  }
}

/** Suena en los teléfonos de estas cuentas. Lo usa el reparto. Nunca lanza. */
export async function avisarCuentas(cuentas: string[], a: { titulo: string; cuerpo: string; tag: string; url: string }): Promise<void> {
  if (!cuentas.length || !process.env.VAPID_PRIVATE_KEY) return;
  try {
    const { data, error } = await supabaseDeServicioObligatorio().from("avisos_dispositivos").select("id, endpoint, p256dh, auth").in("user_id", cuentas);
    if (error) throw error;
    await enviarPush((data ?? []) as Dispositivo[], a);
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "avisos/cuentas", error: e });
  }
}

async function mandarCorreo(p: FilaAviso, t: Texto, url: string | null) {
  if (!t.correo || !p.email || p.es_demo || !correoConfigurado()) return;
  await enviarCorreo({
    para: p.email,
    asunto: `${t.titulo} · Pedido #${p.numero}`,
    vistaPrevia: t.cuerpo,
    subtitulo: `Pedido #${p.numero}`,
    titulo: t.titulo,
    resumen: [],
    mensaje: `Hola, ${p.apodo || p.nombre.split(" ")[0]}. ${t.cuerpo} Si necesitas algo, responde este correo.`,
    boton: url ? { texto: "Ver mi pedido", url } : undefined,
    responderA: process.env.PEDIDOS_EMAIL?.trim() || process.env.ADMIN_EMAIL?.trim() || undefined,
  });
}

/** Avisa que el pedido pasó a `estado`. Nunca lanza: que falle un aviso no puede frenar la cocina ni un pago. */
export async function avisarCambio(pedidoId: string, estado: EstadoPedido): Promise<void> {
  try {
    const { data: p, error } = await supabaseDeServicioObligatorio().from("pedidos").select("*").eq("id", pedidoId).maybeSingle<FilaAviso>();
    if (error) throw error;
    const t = p && textoDelAviso(p, estado);
    if (!p || !t) return;
    const token = tokenDePedido(p.id);
    const abre = tokenValido(token, p.token_hash);
    const ruta = `/pedido/${p.id}${abre ? `?t=${encodeURIComponent(token)}` : ""}`;
    const r = await Promise.allSettled([mandarPush(p, t, ruta), mandarCorreo(p, t, abre ? sitio() + ruta : null)]);
    for (const x of r) if (x.status === "rejected") await anotarError({ origen: "servidor", donde: "avisos/pedido", error: x.reason, detalle: { pedido: p.numero, estado } });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "avisos/pedido", error: e, detalle: { pedidoId, estado } });
  }
}
