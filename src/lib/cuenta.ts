import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { tokenValido } from "./pedidos";
import { supabaseDeServicioObligatorio, supabaseDeSesion } from "./supabase/servidor";
import type { EstadoPedido } from "./tipos";

/**
 * La cuenta del cliente. Entra con un código que llega a su correo, así que el correo está
 * comprobado: por eso ve también los pedidos que hizo con ese correo antes de registrarse.
 * Nunca se unen pedidos por teléfono: nadie comprueba que sea suyo.
 */

export type Cliente = { id: string; email: string };

/** Quien tiene la sesión abierta, o null. Sin cookie de sesión no se consulta nada. */
export const clienteActual = cache(async (): Promise<Cliente | null> => {
  if (!(await cookies()).getAll().some((c) => c.name.startsWith("sb-"))) return null;
  const { data } = await (await supabaseDeSesion()).auth.getClaims();
  const { sub, email } = data?.claims ?? {};
  return sub && typeof email === "string" && email ? { id: sub, email: email.toLowerCase() } : null;
});

type Duenos = { cliente_id?: string | null; email: string | null };
export const esSuyo = (p: Duenos, c: Cliente | null) => !!c && (p.cliente_id === c.id || (!!p.email && p.email === c.email));

export type PedidoDeCuenta = {
  id: string;
  numero: number;
  estado: EstadoPedido;
  entrega: "delivery" | "retiro";
  direccion: string | null;
  direccion_detalle: string | null;
  lat: number | null;
  lon: number | null;
  apodo: string | null;
  cuando: "ahora" | "agendado";
  agendado_para: string | null;
  total: number;
  creado_en: string;
  pedido_items: { tipo: string; ref_id: string; nombre: string; cantidad: number }[];
};

const COLUMNAS = "id, numero, estado, entrega, direccion, direccion_detalle, lat, lon, apodo, cuando, agendado_para, total, creado_en, pedido_items (tipo, ref_id, nombre, cantidad)";
const CUANTOS = 30;

/** Los últimos pedidos pagados de la cuenta. Las cuentas demo (.test) ven solo pedidos de muestra. */
export async function pedidosDe(c: Cliente): Promise<PedidoDeCuenta[]> {
  const buscar = (columna: "cliente_id" | "email", valor: string) =>
    supabaseDeServicioObligatorio()
      .from("pedidos")
      .select(COLUMNAS)
      .eq(columna, valor)
      .eq("es_demo", c.email.endsWith(".test"))
      .neq("estado", "pendiente_pago")
      .order("creado_en", { ascending: false })
      .limit(CUANTOS);
  const [a, b] = await Promise.all([buscar("cliente_id", c.id), buscar("email", c.email)]);
  if (a.error ?? b.error) throw a.error ?? b.error;
  const unicos = new Map([...(a.data ?? []), ...(b.data ?? [])].map((p) => [p.id as string, p as unknown as PedidoDeCuenta]));
  return [...unicos.values()].sort((x, y) => y.creado_en.localeCompare(x.creado_en)).slice(0, CUANTOS);
}

export async function datosDe(c: Cliente): Promise<{ nombre: string; telefono: string }> {
  const { data, error } = await supabaseDeServicioObligatorio().from("cuentas_clientes").select("nombre, telefono").eq("user_id", c.id).maybeSingle();
  if (error) throw error;
  return data ?? { nombre: "", telefono: "" };
}

/** Deja creada la cuenta la primera vez que alguien entra; las siguientes no cambia nada. */
export async function asegurarCuenta(c: Cliente) {
  const sb = supabaseDeServicioObligatorio();
  const { data } = await sb.from("cuentas_clientes").select("user_id").eq("user_id", c.id).maybeSingle();
  if (data) return;
  const { error } = await sb.from("cuentas_clientes").insert({ user_id: c.id, email: c.email });
  if (error && error.code !== "23505") throw error;
}

/** Guarda en la cuenta un pedido hecho sin ella. Hace falta su enlace privado, y que no sea ya de otra. */
export async function guardarEnCuenta(c: Cliente, pedidoId: string, token: string): Promise<boolean> {
  const sb = supabaseDeServicioObligatorio();
  const { data: p } = await sb.from("pedidos").select("token_hash, cliente_id").eq("id", pedidoId).maybeSingle();
  if (!p || !tokenValido(token, p.token_hash)) return false;
  if (p.cliente_id) return p.cliente_id === c.id;
  const { error } = await sb.from("pedidos").update({ cliente_id: c.id }).eq("id", pedidoId);
  if (error) throw error;
  return true;
}
