import Link from "next/link";
import PaginaLegal, { metadatosLegales, QuienResponde } from "@/components/PaginaLegal";
import { obtenerAjustes } from "@/lib/ajustes";
import { horarioTexto, preventaDe } from "@/lib/local";
import { fechaDeRegreso, NEGOCIO } from "@/lib/negocio";

export const generateMetadata = () => metadatosLegales("/terminos", "Términos", "Cómo funciona pedir en Inka Burger: precios, pago, delivery y qué pasa si algo sale mal.");

export default async function Terminos() {
  const ajustes = await obtenerAjustes();
  const preventa = preventaDe(ajustes);
  return (
    <PaginaLegal titulo="Términos" bajada="Cómo funciona pedir aquí, en simple.">
      <h2>Quién te vende</h2>
      <QuienResponde />
      <h2>Precios y ofertas</h2>
      <p>Los precios están en pesos chilenos e incluyen IVA. El despacho se cobra aparte según la distancia entre el local y tu dirección, y lo ves antes de pagar. Las ofertas valen en los días y horas que se indican y no se suman entre ellas. Si un precio cambia mientras armas tu pedido, te mostramos el nuevo total antes de cobrarte.</p>
      <h2>Tu pedido</h2>
      <p>Con tarjeta, el pedido queda confirmado cuando Mercado Pago aprueba el pago. Tienes {NEGOCIO.pagoMinutos} minutos para pagarlo; si se hace la hora de cierre, menos.{ajustes.transferencia?.activa && " Por transferencia, queda confirmado cuando vemos la plata en nuestra cuenta: desde ahí corre el tiempo de entrega."} Nuestro horario: {horarioTexto(ajustes).toLowerCase()}. También puedes agendar para más tarde.</p>
      {preventa && (
        <>
          <h2>Pedidos anticipados</h2>
          <p>
            Los pedidos hechos antes de la apertura se pagan al pedir, tienen {preventa.porcentaje}% de descuento en la comida (no en el despacho) y se entregan el {fechaDeRegreso(preventa.fecha)}, a la hora que elijas, con un obsequio por pedido. El descuento no se suma con otras ofertas ni cupones. Si cambiamos la fecha y la nueva no te sirve, te devolvemos todo lo pagado. Puedes cancelar sin costo hasta el día anterior a la entrega.
          </p>
        </>
      )}
      <h2>Entrega</h2>
      <p>Trabajamos solo con delivery: no hay retiro en el local. El tiempo que mostramos es estimado: {ajustes.demora.delivery} minutos. Revisa bien tu dirección y el punto del mapa: ahí llevamos tu pedido. Puedes ver en qué va tu pedido con tu enlace de seguimiento.</p>
      <p>El pedido lo puede llevar un repartidor independiente. Si algo pasa en el camino, nos avisas a nosotros y lo resolvemos.</p>
      <h2>Si quieres cancelar</h2>
      <p>Llámanos lo antes posible. Es comida que se prepara al momento: una vez que está en la plancha, no podemos cancelarla.</p>
      <h2>Si algo sale mal</h2>
      <p>Si no podemos preparar tu pedido, te devolvemos lo pagado por el mismo medio que usaste. Si llegó incompleto, equivocado o en mal estado, avísanos y lo resolvemos. Nada de esto limita los derechos que te da la ley de protección al consumidor.</p>
      <h2>Alergias</h2>
      <p>En el local se trabaja con gluten, lácteos, huevo y otros alérgenos. Si tienes una alergia, llámanos antes de pedir.</p>
      <h2 id="envios">Si llevas envíos</h2>
      <p>Publicamos cada envío con su distancia y lo que paga. Quien lo acepta reparte por su cuenta, con su propio vehículo y sus papeles al día: decide cuándo se conecta y qué envíos toma, sin horario ni mínimo. Lo que paga el envío queda fijo al aceptarlo. Los datos del cliente se usan solo para esa entrega. Podemos cerrar la cuenta de quien no cumpla con esto.</p>
      <h2>Tus datos</h2>
      <p>
        Están explicados en <Link href="/privacidad" className="font-semibold text-destaque underline underline-offset-4">Privacidad</Link>.
      </p>
    </PaginaLegal>
  );
}
