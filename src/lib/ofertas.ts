/**
 * Ofertas: cuándo rige cada una y cuánto se cobra por una línea del pedido.
 * Sin base de datos ni pantalla: lo usan la carta (para mostrar), el carrito
 * (para el total que ve el cliente) y el servidor (para cobrar, que es lo que vale).
 */
import { horaDeChile } from "./negocio";
import type { Oferta, Producto } from "./tipos";

export type Momento = { fecha: string; minutos: number; dia: number };

/** El momento en hora de Chile, con el día de la semana (1 = lunes … 7 = domingo). */
export function momentoDeChile(d = new Date()): Momento {
  const { fecha, minutos } = horaDeChile(d);
  const domingo0 = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return { fecha, minutos, dia: domingo0 === 0 ? 7 : domingo0 };
}

export function ofertaVigente(o: Oferta, m: Momento): boolean {
  if (o.desde && m.fecha < o.desde) return false;
  if (o.hasta && m.fecha > o.hasta) return false;
  if (o.dias?.length && !o.dias.includes(m.dia)) return false;
  if (o.hora_desde !== null && o.hora_hasta !== null && (m.minutos < o.hora_desde || m.minutos >= o.hora_hasta)) return false;
  return true;
}

const aplica = (o: Oferta, productoId: string) => o.producto_id === null || o.producto_id === productoId;

export type Cobro = {
  /** Lo que se cobra por unidad (0 en las unidades de regalo del 2x1). */
  precioUnit: number;
  cantidadPagada: number;
  gratis: number;
  monto: number;
  /** Nombre de la oferta aplicada, para mostrarla y guardarla en el pedido. */
  oferta: string | null;
};

/**
 * Cuánto se cobra por `cantidad` unidades de un producto. Si rigen varias
 * ofertas, gana la que deja el total más bajo para el cliente (no se suman).
 */
export function cobrar(p: Pick<Producto, "id" | "precio">, cantidad: number, ofertas: Oferta[], m: Momento): Cobro {
  let mejor: Cobro = { precioUnit: p.precio, cantidadPagada: cantidad, gratis: 0, monto: p.precio * cantidad, oferta: null };
  for (const o of ofertas) {
    if (!aplica(o, p.id) || !ofertaVigente(o, m)) continue;
    let c: Cobro | null = null;
    if (o.tipo === "precio" && o.precio_oferta && o.precio_oferta < p.precio) {
      c = { precioUnit: o.precio_oferta, cantidadPagada: cantidad, gratis: 0, monto: o.precio_oferta * cantidad, oferta: o.nombre };
    } else if (o.tipo === "porcentaje" && o.porcentaje) {
      const unit = Math.round((p.precio * (100 - o.porcentaje)) / 100);
      c = { precioUnit: unit, cantidadPagada: cantidad, gratis: 0, monto: unit * cantidad, oferta: o.nombre };
    } else if (o.tipo === "2x1" && cantidad >= 2) {
      const pagadas = Math.ceil(cantidad / 2);
      c = { precioUnit: p.precio, cantidadPagada: pagadas, gratis: cantidad - pagadas, monto: p.precio * pagadas, oferta: o.nombre };
    }
    if (c && c.monto < mejor.monto) mejor = c;
  }
  return mejor;
}

/** El precio de una unidad suelta con la mejor oferta vigente (para mostrar en la carta). */
export function precioDeVitrina(p: Pick<Producto, "id" | "precio">, ofertas: Oferta[], m: Momento) {
  const una = cobrar(p, 1, ofertas, m);
  const dosPorUno = ofertas.find((o) => o.tipo === "2x1" && o.producto_id === p.id && ofertaVigente(o, m));
  return { precio: una.precioUnit, antes: una.precioUnit < p.precio ? p.precio : null, oferta: una.oferta ?? dosPorUno?.nombre ?? null, dosPorUno: !!dosPorUno };
}

const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const hm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** "Mar y jue · 18:00 a 20:00 · hasta el 31-12" */
export function cuandoRige(o: Oferta): string {
  const partes: string[] = [];
  if (o.dias?.length && o.dias.length < 7) partes.push(o.dias.map((d) => DIAS[d]).join(", "));
  if (o.hora_desde !== null && o.hora_hasta !== null) partes.push(`${hm(o.hora_desde)} a ${hm(o.hora_hasta)}`);
  const f = (s: string) => s.split("-").reverse().join("-");
  if (o.desde && o.hasta) partes.push(`del ${f(o.desde)} al ${f(o.hasta)}`);
  else if (o.hasta) partes.push(`hasta el ${f(o.hasta)}`);
  else if (o.desde) partes.push(`desde el ${f(o.desde)}`);
  return partes.length ? partes.join(" · ") : "Siempre";
}
