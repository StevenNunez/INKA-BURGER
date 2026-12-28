"use client";

export default function Imprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="mb-4 h-12 w-full border-2 border-black bg-corona font-display text-[24px] tracking-[0.04em] text-carbon print:hidden">
      Imprimir
    </button>
  );
}
