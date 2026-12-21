import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Renueva la sesión de Supabase en el panel y manda a /panel/entrar a quien no la tiene. */
export async function proxy(request: NextRequest) {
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
  if (!data.user && !entrando) return NextResponse.redirect(new URL("/panel/entrar", request.url));
  return respuesta;
}

export const config = { matcher: ["/panel/:path*"] };
