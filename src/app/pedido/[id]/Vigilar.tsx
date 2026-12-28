"use client";

import { useEffect } from "react";
import { useCarrito } from "@/components/Carrito";
import { anotarCompra } from "@/components/FranjaApp";
import { guardarUltimoPedido, olvidarPedido, recordarCompra, tomarCarritoPagado } from "@/lib/ultimo-pedido";

/**
 * Cuando el pago entra, vacía el carrito y deja el pedido a mano en el menú del sitio
 * hasta que se entrega o se cancela.
 */
export default function Vigilar({ estado }: { estado: string }) {
  const { vaciar, listo, items, extras } = useCarrito();

  useEffect(() => {
    if (listo && estado !== "pendiente_pago" && tomarCarritoPagado(location.pathname)) {
      recordarCompra({ items, extras });
      vaciar();
    }
  }, [estado, listo, vaciar, items, extras]);

  useEffect(() => {
    const ruta = location.pathname + location.search;
    if (estado === "entregado" || estado === "cancelado") olvidarPedido(ruta);
    else if (estado !== "pendiente_pago") {
      guardarUltimoPedido(ruta);
      anotarCompra();
    }
  }, [estado]);

  return null;
}
