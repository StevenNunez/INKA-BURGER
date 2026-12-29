import { obtenerAjustes } from "@/lib/ajustes";
import { modoDelSitio, type ModoSitio } from "@/lib/regreso";
import CabeceraSitio from "./CabeceraSitio";

/** La cabecera según lo que ve el público. `modo` la fija (la vista previa del equipo). */
export default async function Cabecera({ modo }: { modo?: ModoSitio }) {
  return <CabeceraSitio modo={modo ?? modoDelSitio(await obtenerAjustes())} />;
}
