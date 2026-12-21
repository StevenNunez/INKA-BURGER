"use client";

/**
 * Los errores, del lado de la pantalla.
 *
 *   mensajeParaPersona(e, donde)  lo que se le muestra a la persona: en
 *                                 castellano y diciendo qué hacer. Lo que no
 *                                 sabe explicar lo reporta.
 *   reportarError(donde, e)       manda el error a /api/errores sin esperar
 *                                 respuesta y sin lanzar nunca.
 */

export function textoDeError(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

const REGLAS: { si: RegExp; mensaje: string; reportar?: boolean }[] = [
  {
    si: /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet_disconnected/i,
    mensaje: "No se pudo conectar. Revisa tu internet y vuelve a intentar.",
  },
  { si: /jwt expired|invalid jwt|refresh token|not authenticated/i, mensaje: "Tu sesión expiró. Vuelve a entrar." },
  { si: /token has expired|otp.*(expired|invalid)|invalid.*otp/i, mensaje: "El código no es válido o ya venció. Pide uno nuevo." },
  {
    si: /statement timeout|timed out|\b(502|503|504)\b/i,
    mensaje: "El servidor tardó más de lo normal. Prueba de nuevo en unos segundos.",
    reportar: true,
  },
];

const EN_INGLES = /\b(error|failed|violates|column|relation|function|syntax|invalid|unexpected|cannot|undefined|null|exception|unknown|denied|constraint)\b/i;
const CASTELLANO = /[áéíóúñ¿¡]|\b(no se|el|la|los|las|de|para|una?|que|ya|falta)\b/i;
const GENERICO = "Algo no salió bien. Prueba de nuevo; si sigue pasando, escríbenos: ya quedó registrado.";

export function explicarError(e: unknown): { mensaje: string; reportar: boolean } {
  const texto = textoDeError(e);
  for (const r of REGLAS) if (r.si.test(texto)) return { mensaje: r.mensaje, reportar: !!r.reportar };
  if (!texto.trim() || (EN_INGLES.test(texto) && !CASTELLANO.test(texto))) return { mensaje: GENERICO, reportar: true };
  return { mensaje: texto, reportar: false };
}

export function mensajeParaPersona(e: unknown, donde = "pantalla"): string {
  const { mensaje, reportar } = explicarError(e);
  if (reportar) reportarError(donde, e);
  return mensaje;
}

const yaReportados = new Set<string>();

export function reportarError(donde: string, e: unknown) {
  if (typeof window === "undefined") return;
  const mensaje = textoDeError(e).slice(0, 2000);
  const clave = `${donde}|${mensaje}`;
  if (yaReportados.has(clave) || yaReportados.size > 200) return;
  yaReportados.add(clave);
  void fetch("/api/errores", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      donde,
      mensaje,
      pila: e instanceof Error ? e.stack?.slice(0, 4000) : undefined,
      pagina: window.location.pathname,
    }),
  }).catch(() => {});
}
