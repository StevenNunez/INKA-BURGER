"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import CambioTema from "@/components/CambioTema";
import { salir } from "./acciones";

const SECCIONES = [
  { href: "/panel", texto: "Pedidos", detalle: "El turno en vivo", soloAdmin: false },
  { href: "/panel/carta", texto: "Carta", detalle: "Productos, combos, recetas y márgenes", soloAdmin: true },
  { href: "/panel/insumos", texto: "Insumos y stock", detalle: "Bodega, compras y conteos", soloAdmin: true },
  { href: "/panel/ofertas", texto: "Ofertas", detalle: "Promos y códigos de descuento", soloAdmin: true },
  { href: "/panel/clientes", texto: "Clientes", detalle: "Quién compra y quién dejó de venir", soloAdmin: true },
  { href: "/panel/repartidores", texto: "Repartidores", detalle: "Quién reparte y cuánto se le debe", soloAdmin: true },
  { href: "/panel/resenas", texto: "Reseñas", detalle: "Qué dicen de cada pedido", soloAdmin: true },
  { href: "/panel/numeros", texto: "Números", detalle: "Ventas, márgenes y punto de equilibrio", soloAdmin: true },
  { href: "/panel/local", texto: "Local", detalle: "Horario, días cerrados, contacto y datos legales", soloAdmin: true },
  { href: "/panel/equipo", texto: "Equipo", detalle: "Quién puede entrar al panel", soloAdmin: true },
];

/**
 * Menú del panel. Quien prepara solo ve Pedidos; el resto es del administrador.
 * En pantallas grandes es una fila; en el teléfono y la tableta, un botón con la sección actual que despliega todas.
 */
export default function Menu({ rol, nombre }: { rol: "admin" | "cocina"; nombre: string }) {
  const ruta = usePathname();
  const router = useRouter();
  const [saliendo, iniciar] = useTransition();
  const [abierto, setAbierto] = useState(false);
  const visibles = SECCIONES.filter((s) => !s.soloAdmin || rol === "admin");
  const esActiva = (href: string) => (href === "/panel" ? ruta === "/panel" : ruta.startsWith(href));
  const actual = visibles.find((s) => esActiva(s.href)) ?? visibles[0];

  // Se cierra al cambiar de sección y con Escape.
  const [rutaAnterior, setRutaAnterior] = useState(ruta);
  if (ruta !== rutaAnterior) {
    setRutaAnterior(ruta);
    setAbierto(false);
  }
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto]);

  const salirDelPanel = () =>
    iniciar(async () => {
      await salir();
      router.replace("/panel/entrar");
    });

  return (
    <>
      {/* Pantallas grandes: todas las secciones en fila */}
      <nav aria-label="Secciones del panel" className="hidden min-w-0 flex-1 gap-1 overflow-x-auto xl:flex">
        {visibles.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            aria-current={esActiva(s.href) ? "page" : undefined}
            className={`relative shrink-0 rounded-md px-2.5 py-2 text-[14px] font-semibold whitespace-nowrap transition-colors ${
              esActiva(s.href) ? "bg-corona text-carbon" : "text-texto/80 hover:bg-superficie-2 hover:text-texto"
            }`}
          >
            {s.texto}
          </Link>
        ))}
      </nav>

      {/* Teléfono: la sección actual, y al tocarla, todas */}
      {visibles.length > 1 ? (
        <button
          type="button"
          onClick={() => setAbierto(!abierto)}
          aria-expanded={abierto}
          aria-controls="menu-panel"
          className="flex h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-md border border-linea px-3 text-left font-semibold xl:hidden"
        >
          <span className="truncate">{actual.texto}</span>
          <span className={`text-destaque transition-transform duration-300 ${abierto ? "rotate-180" : ""}`} aria-hidden="true">
            ▾
          </span>
        </button>
      ) : (
        <span className="flex-1 font-semibold xl:hidden">{actual.texto}</span>
      )}

      <div className="flex shrink-0 items-center gap-3">
        <CambioTema className="h-9 w-9" />
        <span className="hidden text-[13px] text-texto-2 2xl:inline">{nombre}</span>
        <Link href="/" className="hidden text-[13px] text-texto-2 underline-offset-4 hover:text-texto hover:underline xl:inline" target="_blank">
          Sitio ↗
        </Link>
        <button type="button" disabled={saliendo} onClick={salirDelPanel} className="hidden h-9 rounded-md border border-linea px-3 text-[13px] text-texto-2 hover:text-texto disabled:opacity-50 xl:block">
          Salir
        </button>
      </div>

      {abierto && (
        <>
          <button type="button" aria-label="Cerrar el menú" onClick={() => setAbierto(false)} className="fixed inset-0 top-16 z-30 bg-carbon/70 xl:hidden" />
          <nav id="menu-panel" aria-label="Secciones del panel" className="despliega fixed inset-x-0 top-16 z-40 border-b border-linea bg-fondo px-4 pt-2 pb-4 shadow-[0_18px_30px_rgba(0,0,0,0.5)] xl:hidden">
            <ul className="divide-y divide-linea">
              {visibles.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} aria-current={esActiva(s.href) ? "page" : undefined} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <span>
                      <span className={`block font-semibold ${esActiva(s.href) ? "text-destaque" : ""}`}>{s.texto}</span>
                      <span className="block text-[13px] text-texto-2">{s.detalle}</span>
                    </span>
                    {esActiva(s.href) && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-corona" aria-hidden="true" />}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-linea pt-3 text-[14px]">
              <span className="truncate text-texto-2">{nombre}</span>
              <span className="flex shrink-0 gap-2">
                <Link href="/" target="_blank" className="flex h-11 items-center rounded-md border border-linea px-3 text-texto-2">
                  Ver el sitio ↗
                </Link>
                <button type="button" disabled={saliendo} onClick={salirDelPanel} className="h-11 rounded-md border border-linea px-3 text-texto-2 disabled:opacity-50">
                  {saliendo ? "Saliendo…" : "Salir"}
                </button>
              </span>
            </div>
          </nav>
        </>
      )}
    </>
  );
}
