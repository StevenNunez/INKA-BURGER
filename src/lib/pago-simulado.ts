import "server-only";

import { mercadoPagoConfigurado } from "./mercadopago";
import { personalActual } from "./supabase/servidor";

/**
 * Compra de prueba mientras no hay Mercado Pago: recorre el mismo camino que una de verdad, con el
 * pago simulado. Solo la puede hacer el equipo del local con su sesión abierta, y deja de existir
 * sola en cuanto se configura `MP_ACCESS_TOKEN`.
 */
export const quienSimula = async () => (mercadoPagoConfigurado() ? null : personalActual());

export const rutaSimulada = (pedidoId: string, token: string) => `/pago-de-prueba/${pedidoId}?t=${encodeURIComponent(token)}`;
