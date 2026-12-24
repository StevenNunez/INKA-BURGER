"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { correoConfigurado, enviarCorreo, sitio } from "@/lib/correo";
import { anotarError } from "@/lib/errores-servidor";
import { adminOError, esSoporte } from "@/lib/panel";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

type Resultado = { error?: string; aviso?: string };

const Rol = z.enum(["admin", "cocina"]);
const Nuevo = z.object({
  nombre: z.string().trim().min(2, "Escribe su nombre.").max(60),
  email: z.string().trim().toLowerCase().max(120).pipe(z.email("Escribe un correo válido.")),
  rol: Rol,
});

const ES_SOPORTE = "Esa es la cuenta de soporte técnico: no se puede cambiar ni quitar desde aquí.";

/** Falla cerrada: si no se pudo leer a quién se va a cambiar, tampoco se cambia. */
async function protegida(userId: string): Promise<string | null> {
  const { data, error } = await supabaseDeServicioObligatorio().from("personal").select("email").eq("user_id", userId).maybeSingle();
  if (error || !data) return "No encontramos a esa persona. Recarga la página.";
  return esSoporte(data.email) ? ES_SOPORTE : null;
}

async function fallo(donde: string, error: unknown, usuarioId: string): Promise<Resultado> {
  await anotarError({ origen: "servidor", donde, error, usuarioId });
  return { error: "No se pudo guardar. Prueba de nuevo." };
}

/** Da acceso al panel. No lleva clave: la persona entra con un código que le llega al correo. */
export async function agregarPersona(datos: z.input<typeof Nuevo>): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  const leido = Nuevo.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const p = { ...leido.data, rol: esSoporte(leido.data.email) ? ("admin" as const) : leido.data.rol };
  const sb = supabaseDeServicioObligatorio();

  const { data: ya } = await sb.from("personal").select("nombre").eq("email", p.email).maybeSingle();
  if (ya) return { error: `Ese correo ya tiene acceso (${ya.nombre}).` };

  const creado = await sb.auth.admin.createUser({ email: p.email, email_confirm: true });
  let userId = creado.data.user?.id;
  if (!userId && creado.error?.code === "email_exists") {
    // Ya tenía usuario (por ejemplo, se le quitó el acceso antes): se usa el mismo.
    const enlace = await sb.auth.admin.generateLink({ type: "magiclink", email: p.email });
    userId = enlace.data.user?.id;
  }
  if (!userId) return fallo("panel/equipo/usuario", creado.error, a.user_id);

  const { error } = await sb.from("personal").insert({ user_id: userId, ...p });
  if (error) return fallo("panel/equipo/agregar", error, a.user_id);
  revalidatePath("/panel/equipo");

  // ".test" es un dominio reservado que no existe: ahí no hay a quién escribirle.
  if (!correoConfigurado() || p.email.endsWith(".test")) return { aviso: "Listo. Avísale que ya puede entrar al panel con su correo." };
  try {
    await enviarCorreo({
      para: p.email,
      asunto: "Ya tienes acceso al panel de Inka Burger",
      vistaPrevia: "Entra con tu correo: te mandamos un código, sin claves.",
      subtitulo: "Panel del local",
      titulo: `Hola, ${p.nombre.split(" ")[0]}`,
      resumen: [["Tu correo de acceso", p.email]],
      mensaje: `${a.nombre} te dio acceso al panel del local. Entra con este correo y te mandamos un código: no hay clave que recordar.`,
      boton: { texto: "Entrar al panel", url: `${sitio()}/panel/entrar` },
    });
    return { aviso: `Listo. Le mandamos un correo a ${p.email} con el enlace para entrar.` };
  } catch (e) {
    await anotarError({ origen: "servidor", donde: "panel/equipo/correo", error: e, usuarioId: a.user_id });
    return { aviso: "Tiene acceso, pero no salió el correo de aviso. Dile que entre al panel con su correo." };
  }
}

export async function cambiarRol(userId: string, rol: "admin" | "cocina"): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  if (userId === a.user_id) return { error: "No puedes cambiar tu propio acceso. Pídeselo a otro administrador." };
  if (!Rol.safeParse(rol).success) return { error: "Elige un tipo de acceso." };
  const freno = await protegida(userId);
  if (freno) return { error: freno };
  const { error } = await supabaseDeServicioObligatorio().from("personal").update({ rol }).eq("user_id", userId);
  if (error) return fallo("panel/equipo/rol", error, a.user_id);
  revalidatePath("/panel/equipo");
  return {};
}

/** Quita el acceso al tiro: el panel revisa la lista en cada pantalla. Como nadie se quita a sí mismo, siempre queda un administrador. */
export async function quitarPersona(userId: string): Promise<Resultado> {
  const a = await adminOError();
  if (typeof a === "string") return { error: a };
  if (userId === a.user_id) return { error: "No puedes quitarte el acceso a ti mismo. Pídeselo a otro administrador." };
  const freno = await protegida(userId);
  if (freno) return { error: freno };
  const { error } = await supabaseDeServicioObligatorio().from("personal").delete().eq("user_id", userId);
  if (error) return fallo("panel/equipo/quitar", error, a.user_id);
  revalidatePath("/panel/equipo");
  return {};
}
