"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { ADORNOS, CENTRO, HAMBURGUESA, LOGO, type Pieza } from "@/lib/splash";

const { ancho: W, alto: H } = LOGO;
const pc = (n: number) => `${+(n * 100).toFixed(3)}%`;

function Trozo({ p, orden }: { p: Pieza; orden: number }) {
  const [x, y, w, h] = p.caja;
  const estilo: CSSProperties & Record<`--${string}`, string> = {
    left: pc(x / W),
    top: pc(y / H),
    width: pc(w / W),
    height: pc(h / H),
    backgroundSize: `${pc(W / w)} ${pc(H / h)}`,
    backgroundPosition: `${pc(x / (W - w))} ${pc(y / (H - h))}`,
    animationDelay: `${p.retraso.toFixed(3)}s`,
    "--giro": `${orden % 2 ? 7 : -6}deg`,
    ...(p.corte ? { clipPath: `polygon(${p.corte.map(([a, b]) => `${pc((a - x) / w)} ${pc((b - y) / h)}`).join(",")})` } : {}),
    ...(p.clase === "rayo" ? { transformOrigin: `${pc((CENTRO[0] - x) / w)} ${pc((CENTRO[1] - y) / h)}` } : {}),
  };
  return <i className={`splash-pieza splash-${p.clase}`} style={estilo} />;
}

/**
 * El logo se arma pieza por pieza y después vuela a su lugar en la portada (`data-logo-portada`).
 * Es solo una capa encima: la página ya está dibujada debajo. Un toque, una tecla o el scroll lo saltan.
 * Quién lo ve lo decide SCRIPT_SPLASH; sin él, esto no se muestra.
 */
export default function Splash() {
  const capa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const raiz = document.documentElement;
    const el = capa.current;
    if (!el || !raiz.dataset.splash) return;
    const [fondo, logo] = [el.children[0], el.children[1]] as HTMLElement[];
    let saliendo = false;
    const fin = () => {
      delete raiz.dataset.splash;
      soltar();
    };
    const salir = async (rapido: boolean) => {
      if (saliendo) return;
      saliendo = true;
      const destino = document.querySelector("[data-logo-portada]")?.getBoundingClientRect();
      const de = logo.getBoundingClientRect();
      const seVe = !!destino && destino.width > 0 && destino.top < innerHeight * 0.9 && destino.bottom > 0;
      const opciones: KeyframeAnimationOptions = { duration: rapido ? 180 : 620, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" };
      const vuelo =
        rapido || !seVe
          ? [{ opacity: 1 }, { opacity: 0, transform: rapido ? "none" : "scale(1.12)" }]
          : [{ transform: "none" }, { transform: `translate(${destino.left - de.left}px, ${destino.top - de.top}px) scale(${destino.width / de.width})` }];
      await Promise.all([fondo.animate([{ opacity: 1 }, { opacity: 0 }], opciones).finished, logo.animate(vuelo, opciones).finished]).catch(() => {});
      fin();
    };
    const saltar = () => void salir(true);
    const eventos = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    const soltar = () => eventos.forEach((e) => removeEventListener(e, saltar));
    eventos.forEach((e) => addEventListener(e, saltar, { passive: true }));
    // Terminan cuando el logo quedó armado (en pausa mientras llega la imagen).
    let espera: ReturnType<typeof setTimeout>;
    void Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished))
      .then(() => {
        espera = setTimeout(() => void salir(false), 380);
      })
      .catch(() => {});
    return () => {
      clearTimeout(espera);
      soltar();
    };
  }, []);

  return (
    <div ref={capa} aria-hidden="true" className="splash">
      <div className="splash-fondo" />
      <div className="splash-logo">
        <div className="splash-hamburguesa">
          {HAMBURGUESA.map((p, i) => (
            <Trozo key={i} p={p} orden={i} />
          ))}
        </div>
        {ADORNOS.map((p, i) => (
          <Trozo key={i} p={p} orden={i} />
        ))}
      </div>
    </div>
  );
}
