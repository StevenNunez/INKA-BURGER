import { mandarCodigo } from "@/lib/codigo";
import { supabaseDeServicioObligatorio } from "@/lib/supabase/servidor";

/** Código de acceso al panel. Solo se manda a correos que están en `personal`. */
export const POST = (req: Request) =>
  mandarCodigo(req, "api/codigo", async (correo) => {
    const { data: persona } = await supabaseDeServicioObligatorio().from("personal").select("nombre").eq("email", correo).maybeSingle();
    if (!persona) return null;
    return {
      subtitulo: "Panel del local",
      asunto: (codigo) => `Tu código para el panel: ${codigo}`,
      titulo: `Hola, ${persona.nombre.split(" ")[0]}`,
      mensaje: "Escribe este código en el panel para entrar. Vale por una hora. Si no lo pediste, ignora este correo.",
    };
  });
