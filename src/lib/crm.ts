/**
 * Segmentos automáticos del CRM (los mismos criterios que Fruto), sin base de datos.
 * Un cliente = todos sus pedidos pagados con el mismo teléfono (vista `clientes`).
 */

export type Cliente = {
  telefono: string;
  telefono_original: string;
  nombre: string;
  email: string | null;
  pedidos: number;
  gastado: number;
  primero: string;
  ultimo: string;
  acepta_publicidad: boolean;
  es_demo: boolean;
};

export type Segmento = "vip" | "frecuente" | "nuevo" | "ocasional" | "en_riesgo" | "dormido";

export const SEGMENTOS: Record<Segmento, { nombre: string; descripcion: string; sugerencia: string; clase: string }> = {
  vip: {
    nombre: "VIP",
    descripcion: "El 20 % que más gasta, con 2 pedidos o más y activo este mes.",
    sugerencia: "Cuídalos: un saludo personal o probar primero lo nuevo de la carta.",
    clase: "bg-corona text-carbon",
  },
  frecuente: {
    nombre: "Frecuentes",
    descripcion: "3 pedidos o más y pidieron en los últimos 30 días.",
    sugerencia: "Ofréceles un combo o su burger de siempre con una salsa nueva.",
    clase: "bg-lechuga text-carbon",
  },
  nuevo: {
    nombre: "Nuevos",
    descripcion: "Primer pedido en los últimos 30 días.",
    sugerencia: "Pregúntales cómo les fue y anímalos al segundo pedido con un código.",
    clase: "bg-papel text-contorno",
  },
  ocasional: {
    nombre: "Ocasionales",
    descripcion: "Pidieron en los últimos 30 días, pero pocas veces.",
    sugerencia: "Muéstrales las ofertas de la semana.",
    clase: "bg-superficie-2 text-texto-2",
  },
  en_riesgo: {
    nombre: "En riesgo",
    descripcion: "Su último pedido fue hace 31 a 60 días.",
    sugerencia: "Recontáctalos antes de que se vayan: un código de descuento ayuda.",
    clase: "bg-naranja text-white",
  },
  dormido: {
    nombre: "Dormidos",
    descripcion: "No piden hace más de 60 días.",
    sugerencia: "Una oferta para volver o una pregunta: ¿qué podemos mejorar?",
    clase: "bg-tomate text-white",
  },
};

export const ORDEN_SEGMENTOS: Segmento[] = ["vip", "frecuente", "nuevo", "ocasional", "en_riesgo", "dormido"];

const DIA = 86_400_000;

export const diasDesde = (fecha: string, ahora: number) => Math.floor((ahora - new Date(fecha).getTime()) / DIA);

export function segmentar(clientes: Cliente[], ahora: number): Map<string, Segmento> {
  const gastos = clientes.map((c) => c.gastado).sort((a, b) => b - a);
  const corteVip = gastos[Math.max(0, Math.ceil(gastos.length * 0.2) - 1)] ?? Infinity;
  const r = new Map<string, Segmento>();
  for (const c of clientes) {
    const sin = diasDesde(c.ultimo, ahora);
    let s: Segmento;
    if (sin > 60) s = "dormido";
    else if (sin > 30) s = "en_riesgo";
    else if (c.pedidos >= 2 && c.gastado >= corteVip) s = "vip";
    else if (c.pedidos >= 3) s = "frecuente";
    else if (c.pedidos === 1 && diasDesde(c.primero, ahora) <= 30) s = "nuevo";
    else s = "ocasional";
    r.set(c.telefono, s);
  }
  return r;
}

/** Enlace para escribirle por WhatsApp (asume Chile si el número viene sin código de país). */
export function enlaceWhatsApp(telefono: string, texto?: string) {
  let n = telefono.replace(/\D/g, "");
  if (n.length === 9) n = `56${n}`;
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
