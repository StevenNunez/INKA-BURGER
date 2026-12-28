/** Una base en memoria con lo justo de supabase-js para probar el flujo de pago sin tocar la real. */
type Fila = Record<string, unknown>;
type Respuesta = { data: unknown; error: { code: string; message: string } | null };

export function baseFalsa(tablas: Record<string, Fila[]>, claves: Record<string, string> = {}, porDefecto: Record<string, Fila> = {}) {
  const rpcs: string[] = [];
  /** Se corre justo antes de guardar un cambio: sirve para simular que otro proceso se adelantó. */
  const ganchos: { antesDeActualizar?: (tabla: string) => void } = {};

  function consulta(tabla: string) {
    const filtros: ((f: Fila) => boolean)[] = [];
    let cambio: Fila | null = null;
    let nuevas: Fila[] | null = null;
    let borrar = false;
    let tramo: [number, number] | null = null;
    let mezcla: { filas: Fila[]; claves: string[] } | null = null;

    const correr = (): Respuesta => {
      const filas = (tablas[tabla] ??= []);
      if (mezcla) {
        for (const f of mezcla.filas) {
          const igual = filas.find((x) => mezcla!.claves.every((k) => x[k] === f[k]));
          if (igual) Object.assign(igual, f);
          else filas.push({ ...f });
        }
        return { data: null, error: null };
      }
      if (nuevas) {
        const clave = claves[tabla];
        if (clave && nuevas.some((n) => filas.some((f) => f[clave] === n[clave]))) return { data: null, error: { code: "23505", message: "repetido" } };
        filas.push(...nuevas);
        return { data: nuevas, error: null };
      }
      if (cambio) ganchos.antesDeActualizar?.(tabla);
      const elegidas = filas.filter((f) => filtros.every((x) => x(f)));
      if (borrar) tablas[tabla] = filas.filter((f) => !elegidas.includes(f));
      if (cambio) for (const f of elegidas) Object.assign(f, cambio);
      return { data: (tramo ? elegidas.slice(tramo[0], tramo[1] + 1) : elegidas).map((f) => ({ ...f })), error: null };
    };
    const una = async () => {
      const r = correr();
      return { ...r, data: (r.data as Fila[] | null)?.[0] ?? null };
    };
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      update: (c: Fila) => ((cambio = c), q),
      upsert: (f: Fila[], o: { onConflict: string }) => ((mezcla = { filas: f, claves: o.onConflict.split(",") }), q),
      /** "no está en (…)" y "no es nulo". */
      not: (k: string, op: string, v: string | null) => {
        if (op === "is" || v === null) {
          filtros.push((f) => (f[k] ?? null) !== null);
          return q;
        }
        const fuera = v.slice(1, -1).split(",").map((x) => x.replace(/"/g, ""));
        filtros.push((f) => !fuera.includes(String(f[k])));
        return q;
      },
      delete: () => ((borrar = true), q),
      insert: (f: Fila | Fila[]) => ((nuevas = [f].flat().map((x) => ({ ...porDefecto[tabla], ...x }))), q),
      eq: (k: string, v: unknown) => (filtros.push((f) => f[k] === v), q),
      in: (k: string, v: unknown[]) => (filtros.push((f) => v.includes(f[k])), q),
      is: (k: string, v: null) => (filtros.push((f) => (f[k] ?? null) === v), q),
      gte: (k: string, v: string) => (filtros.push((f) => String(f[k] ?? "") >= v), q),
      range: (a: number, b: number) => ((tramo = [a, b]), q),
      lt: (k: string, v: string) => (filtros.push((f) => String(f[k]) < v), q),
      maybeSingle: una,
      single: una,
      then: (bien: (r: Respuesta) => unknown, mal?: (e: unknown) => unknown) => Promise.resolve().then(correr).then(bien, mal),
    };
    return q;
  }

  return {
    tablas,
    rpcs,
    ganchos,
    cliente: { from: consulta, rpc: async (nombre: string) => (rpcs.push(nombre), { data: true, error: null }) },
  };
}
