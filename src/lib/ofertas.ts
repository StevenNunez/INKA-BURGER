/**
 * Ofertas: cuándo rige cada una y cuánto se cobra por una línea del pedido.
 * Sin base de datos ni pantalla: lo usan la carta (para mostrar), el carrito
 * (para el total que ve el cliente) y el servidor (para cobrar, que es lo que vale).
 */
import { horaDeChile } from "./negocio";
import type { Regreso } from "./local";
import type { Carta, Oferta, Producto } from "./tipos";

/** `ahora` es el instante (ms), para las promos flash con hora exacta de término. */
export type Momento = { fecha: string; minutos: number; dia: number; ahora: number };

/** El momento en hora de Chile, con el día de la semana (1 = lunes … 7 = domingo). */
export function momentoDeChile(d = new Date()): Momento {
  const { fecha, minutos } = horaDeChile(d);
  const domingo0 = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return { fecha, minutos, dia: domingo0 === 0 ? 7 : domingo0, ahora: d.getTime() };
}

export function ofertaVigente(o: Oferta, m: Momento): boolean {
  if (o.desde && m.fecha < o.desde) return false;
  if (o.hasta && m.fecha > o.hasta) return false;
  if (o.dias?.length && !o.dias.includes(m.dia)) return false;
  if (o.hora_desde !== null && o.hora_hasta !== null && (m.minutos < o.hora_desde || m.minutos >= o.hora_hasta)) return false;
  if (o.inicio && m.ahora < Date.parse(o.inicio)) return false;
  if (o.fin && m.ahora >= Date.parse(o.fin)) return false;
  return true;
}

/** Ya no va a volver a regir: venció la fecha o terminó la flash. */
export const ofertaTerminada = (o: Oferta, m: Momento) => (!!o.fin && m.ahora >= Date.parse(o.fin)) || (!!o.hasta && m.fecha > o.hasta);

export const esFlash = (o: Pick<Oferta, "fin">) => !!o.fin;

/** No rige ahora, pero sí más tarde hoy (para "Más tarde hoy" en /promos). */
export function ofertaMasTardeHoy(o: Oferta, m: Momento): boolean {
  if (ofertaVigente(o, m)) return false;
  if (o.desde && m.fecha < o.desde) return false;
  if (o.hasta && m.fecha > o.hasta) return false;
  if (o.dias?.length && !o.dias.includes(m.dia)) return false;
  if (o.fin && m.ahora >= Date.parse(o.fin)) return false;
  if (o.inicio) {
    const ini = new Date(o.inicio);
    return ini.getTime() > m.ahora && momentoDeChile(ini).fecha === m.fecha;
  }
  return o.hora_desde !== null && o.hora_desde > m.minutos;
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

/**
 * La carta con los precios de la preventa: el descuento va en toda la comida (agregados y salsas incluidos)
 * y reemplaza a las demás ofertas. La usan la pantalla y el cobro, así nunca muestran precios distintos.
 */
export function cartaDePreventa(carta: Carta, r: Regreso): Carta {
  const rebaja = (n: number) => Math.round((n * (100 - r.porcentaje)) / 100);
  const oferta: Oferta = {
    id: "preventa", nombre: `Preventa ${r.porcentaje}% menos`, tipo: "porcentaje", producto_id: null, precio_oferta: null, porcentaje: r.porcentaje,
    desde: null, hasta: null, dias: null, hora_desde: null, hora_hasta: null, inicio: null, fin: null, slug: "preventa",
  };
  return {
    ...carta,
    ofertas: [oferta],
    ofertasVigentes: [],
    ofertasMasTarde: [],
    ofertasTerminadas: [],
    productos: carta.productos.map((p) => ({ ...p, vitrina: { precio: rebaja(p.precio), antes: p.precio, oferta: oferta.nombre, dosPorUno: false } })),
    agregados: carta.agregados.map((x) => ({ ...x, precio: rebaja(x.precio) })),
    salsas: carta.salsas.map((x) => ({ ...x, precio_extra: rebaja(x.precio_extra) })),
  };
}

const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const hm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** "Mar y jue · 18:00 a 20:00 · hasta el 31-12"; una flash: "Flash · 24-12 de 20:00 a 22:00". */
export function cuandoRige(o: Oferta): string {
  const partes: string[] = [];
  if (o.fin) {
    // Sin mirar el reloj (se usa al renderizar en el servidor): solo fechas y horas de la ventana.
    const fin = momentoDeChile(new Date(o.fin));
    const ini = o.inicio ? momentoDeChile(new Date(o.inicio)) : null;
    const dia = (x: Momento) => x.fecha.split("-").reverse().slice(0, 2).join("-");
    if (!ini) partes.push(`Flash · hasta el ${dia(fin)} a las ${hm(fin.minutos)}`);
    else if (ini.fecha === fin.fecha) partes.push(`Flash · ${dia(ini)} de ${hm(ini.minutos)} a ${hm(fin.minutos)}`);
    else partes.push(`Flash · del ${dia(ini)} ${hm(ini.minutos)} al ${dia(fin)} ${hm(fin.minutos)}`);
    return partes.join("");
  }
  if (o.dias?.length && o.dias.length < 7) partes.push(o.dias.map((d) => DIAS[d]).join(", "));
  if (o.hora_desde !== null && o.hora_hasta !== null) partes.push(`${hm(o.hora_desde)} a ${hm(o.hora_hasta)}`);
  const f = (s: string) => s.split("-").reverse().join("-");
  if (o.desde && o.hasta) partes.push(`del ${f(o.desde)} al ${f(o.hasta)}`);
  else if (o.hasta) partes.push(`hasta el ${f(o.hasta)}`);
  else if (o.desde) partes.push(`desde el ${f(o.desde)}`);
  return partes.length ? partes.join(" · ") : "Siempre";
}
