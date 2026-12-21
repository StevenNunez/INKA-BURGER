const formato = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

/** $12.990 */
export const pesos = (n: number) => formato.format(n).replace(/\s/g, "");
