"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Entra con un leve deslizamiento la primera vez que se ve. */
export default function Aparece({ children, className = "", retraso = 0 }: { children: ReactNode; className?: string; retraso?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("visto");
          obs.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={`aparece ${className}`} style={retraso ? { transitionDelay: `${retraso}ms` } : undefined}>
      {children}
    </div>
  );
}
