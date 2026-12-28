/** Lo que la persona escribió la última vez que pidió, guardado en su navegador para no pedírselo de nuevo. */
const CLAVE = "inka:datos:v1";

export type DatosGuardados = { nombre?: string; telefono?: string; email?: string; apodo?: string; direccion?: string; detalle?: string; lat?: number | null; lon?: number | null; confirmada?: boolean };

export function leerDatos(): DatosGuardados | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "null") as DatosGuardados | null;
  } catch {
    return null;
  }
}

export function guardarDatos(d: DatosGuardados) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(d));
  } catch {
    // Sin localStorage se escriben de nuevo la próxima vez.
  }
}
