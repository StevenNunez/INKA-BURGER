"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clienteActual } from "@/lib/cuenta";
import { anotarError } from "@/lib/errores-servidor";
import { ponerDisponible, postular, repartidorDe, soltar, tomar, type Repartidor } from "@/lib/reparto";

type Resultado = { error?: string };

const Postulacion = z.object({
  nombre: z.string().trim().min(5, "Escribe tu nombre y apellido.").max(60),
  telefono: z.string().transform((t) => t.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+?\d{8,15}$/, "Escribe un teléfono válido, por ejemplo +56 9 1234 5678.")),
  vehiculo: z.enum(["moto", "auto", "bicicleta"], "Elige en qué repartes."),
  mayor: z.literal(true, "Para repartir tienes que ser mayor de 18 y tener tus papeles al día."),
});

export async function quieroRepartir(datos: unknown): Promise<Resultado> {
  const c = await clienteActual();
  if (!c) return { error: "Tu sesión expiró. Vuelve a entrar." };
  const leido = Postulacion.safeParse(datos);
  if (!leido.success) return { error: leido.error.issues[0]?.message ?? "Revisa los datos." };
  const { nombre, telefono, vehiculo } = leido.data;
  return hacer("postular", c.id, async () => (await postular(c, { nombre, telefono, vehiculo }), {}));
}

export const activarme = async (si: boolean) => conFicha("activarme", async (r) => (await ponerDisponible(r, si === true), {}));
export const aceptarEnvio = async (id: string) => conFicha("aceptar", (r) => tomar(r, String(id)));
export const soltarEnvio = async (id: string) => conFicha("soltar", (r) => soltar(r, String(id)));

async function conFicha(donde: string, que: (r: Repartidor) => Promise<Resultado>): Promise<Resultado> {
  const c = await clienteActual();
  if (!c) return { error: "Tu sesión expiró. Vuelve a entrar." };
  return hacer(donde, c.id, async () => {
    const r = await repartidorDe(c);
    return r ? que(r) : { error: "Primero inscríbete para repartir." };
  });
}

async function hacer(donde: string, usuarioId: string, que: () => Promise<Resultado>): Promise<Resultado> {
  let r: Resultado;
  try {
    r = await que();
  } catch (e) {
    await anotarError({ origen: "servidor", donde: `reparto/${donde}`, error: e, usuarioId });
    return { error: "No se pudo guardar. Prueba de nuevo." };
  }
  // Con error no se recarga: si no, el envío que tomó otro desaparecería junto con la explicación.
  if (!r.error) revalidatePath("/reparto");
  return r;
}
