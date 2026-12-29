import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Renueva la sesión de Supabase en el panel y en las páginas del cliente. Al panel sin sesión no se entra. */
export async function proxy(request: NextRequest) {
  const enPanel = request.nextUrl.pathname.startsWith("/panel");
  // El cliente sin cuenta (casi todos) no espera ninguna consulta.
  if (!enPanel && !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next();
  let respuesta = NextResponse.next({ request });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const entrando = request.nextUrl.pathname.startsWith("/panel/entrar");
  if (enPanel && !data.user && !entrando) return NextResponse.redirect(new URL("/panel/entrar", request.url));
  return respuesta;
}

export const config = { matcher: ["/panel/:path*", "/pedir", "/mi-cuenta", "/reparto", "/pedido/:path*", "/pago-de-prueba/:path*", "/vista-previa"] };
