import { mandarCodigo } from "@/lib/codigo";

/** Código para entrar a "Mis pedidos". El mismo paso sirve para registrarse y para volver a entrar. */
export const POST = (req: Request) =>
  mandarCodigo(req, "api/cuenta/codigo", async () => ({
    subtitulo: "Mis pedidos",
    asunto: (codigo) => `Tu código de Inka Burger: ${codigo}`,
    titulo: "Tu código para entrar",
    mensaje: "Escríbelo en Inka Burger para ver tus pedidos y en qué va cada uno. Vale por una hora. Si no lo pediste, ignora este correo.",
  }));
