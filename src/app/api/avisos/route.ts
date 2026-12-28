import { z } from "zod";
import { direccionDeAvisos } from "@/lib/avisos";
import { clienteActual, esSuyo } from "@/lib/cuenta";
import { anotarError } from "@/lib/errores-servidor";
import { frenar, ipDe } from "@/lib/freno";
import { tokenValido } from "@/lib/pedidos";
import { personalActual, supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

const Endpoint = z.string().max(1000).refine(direccionDeAvisos);
const Alta = z.object({
  endpoint: Endpoint,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  pedido: z.object({ id: z.uuid(), t: z.string().max(200).optional() }).optional(),
  /** Desde el panel: los avisos de pedidos nuevos para el equipo. */
  equipo: z.boolean().optional(),
});

const no = (estado: number) => Response.json({ ok: false }, { status: estado });

/**
 * Anota este teléfono para recibir avisos: de un pedido (con su enlace privado, sin cuenta) y, si hay
 * sesión, de todos los de la cuenta. Se llama de nuevo en cada visita para mantenerlo al día.
 */
export async function POST(req: Request) {
  if (frenar(`avisos:${ipDe(req)}`, 60, 10 * 60_000)) return no(429);
  const leido = Alta.safeParse(await req.json().catch(() => null));
  if (!leido.success) return no(400);
  const { endpoint, keys, pedido, equipo } = leido.data;
  try {
    const sb = supabaseDeServicioObligatorio();
    if (equipo) {
      const persona = await personalActual();
      if (!persona) return no(401);
      const { error } = await sb
        .from("avisos_dispositivos")
        .upsert([{ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: persona.user_id, equipo: true, actualizado: new Date().toISOString() }], { onConflict: "endpoint" });
      if (error) throw error;
      return Response.json({ ok: true });
    }
    const cliente = await clienteActual();
    if (pedido) {
      const { data: p } = await sb.from("pedidos").select("token_hash, email, cliente_id").eq("id", pedido.id).maybeSingle();
      if (!p || !(tokenValido(pedido.t, p.token_hash) || esSuyo(p, cliente))) return no(404);
    } else if (!cliente) return no(401);

    const { error } = await sb
      .from("avisos_dispositivos")
      .upsert([{ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: cliente?.id ?? null, actualizado: new Date().toISOString() }], { onConflict: "endpoint" });
    if (error) throw error;
    if (pedido) {
      const { data: d, error: e2 } = await sb.from("avisos_dispositivos").select("id").eq("endpoint", endpoint).single();
      if (e2) throw e2;
      const { error: e3 } = await sb.from("avisos_pedidos").upsert([{ dispositivo_id: d.id, pedido_id: pedido.id }], { onConflict: "dispositivo_id,pedido_id" });
      if (e3) throw e3;
    }
    return Response.json({ ok: true });
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "api/avisos", error: e });
    return no(500);
  }
}

/** Apaga los avisos de este teléfono. La dirección es secreta: solo la conoce su navegador. */
export async function DELETE(req: Request) {
  if (frenar(`avisos:${ipDe(req)}`, 60, 10 * 60_000)) return no(429);
  const leido = z.object({ endpoint: Endpoint }).safeParse(await req.json().catch(() => null));
  if (!leido.success) return no(400);
  const { error } = await supabaseDeServicioObligatorio().from("avisos_dispositivos").delete().eq("endpoint", leido.data.endpoint);
  if (error) {
    await anotarError({ origen: "servidor", donde: "api/avisos/baja", error });
    return no(500);
  }
  return Response.json({ ok: true });
}
