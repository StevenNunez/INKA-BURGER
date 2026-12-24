"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCarrito } from "@/components/Carrito";
import { guardarUltimoPedido, olvidarPedido } from "@/lib/ultimo-pedido";

/**
 * Mientras el pedido avanza, vuelve a pedir la página (cada 8 s esperando el
 * pago, cada 30 s después). Cuando el pago entra, vacía el carrito y deja el pedido
 * a mano en el menú del sitio hasta que se entrega o se cancela.
 */
export default function Vigilar({ estado }: { estado: string }) {
  const router = useRouter();
  const { vaciar, listo } = useCarrito();

  useEffect(() => {
    if (listo && estado !== "pendiente_pago") vaciar();
  }, [estado, listo, vaciar]);

  useEffect(() => {
    const ruta = location.pathname + location.search;
    if (estado === "entregado" || estado === "cancelado") olvidarPedido(ruta);
    else if (estado !== "pendiente_pago") guardarUltimoPedido(ruta);
  }, [estado]);

  useEffect(() => {
    if (estado === "entregado" || estado === "cancelado") return;
    const t = setInterval(() => router.refresh(), estado === "pendiente_pago" ? 8_000 : 30_000);
    return () => clearInterval(t);
  }, [estado, router]);

  return null;
}
