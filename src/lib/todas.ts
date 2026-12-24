type Pagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Todas las filas de una consulta. Supabase entrega como máximo 1.000 por vez aunque se pidan más,
 * y no avisa que cortó: se piden por tramos. La consulta tiene que venir ordenada por algo único.
 */
export async function todas<T>(tramo: (desde: number, hasta: number) => Pagina<T>, tamano = 1000): Promise<{ data: T[]; error: unknown }> {
  const data: T[] = [];
  for (;;) {
    const r = await tramo(data.length, data.length + tamano - 1);
    if (r.error) return { data, error: r.error };
    data.push(...(r.data ?? []));
    if ((r.data?.length ?? 0) < tamano) return { data, error: null };
  }
}
