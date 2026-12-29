import PaginaLegal, { metadatosLegales, QuienResponde } from "@/components/PaginaLegal";

export const generateMetadata = () => metadatosLegales("/privacidad", "Privacidad", "Qué datos pide Inka Burger al hacer un pedido, para qué los usa y cómo pedir que los corrijan o borren.");

export default function Privacidad() {
  return (
    <PaginaLegal titulo="Privacidad" bajada="Qué datos te pedimos, para qué los usamos y cómo pedir que los corrijamos o borremos.">
      <h2>Quién responde por tus datos</h2>
      <QuienResponde />
      <h2>Qué te pedimos y para qué</h2>
      <ul>
        <li><b>Nombre, apodo y teléfono:</b> para marcar el empaque, preparar tu pedido y ubicarte si hay un problema.</li>
        <li><b>Dirección y su punto en el mapa:</b> para calcular el despacho y llevarte el pedido. Tu ubicación solo se usa si tocas «Usar mi ubicación».</li>
        <li><b>Correo, si quieres dejarlo:</b> para mandarte la confirmación y el enlace de seguimiento.</li>
        <li><b>Tu correo, si pides que te avisemos de la apertura:</b> solo para contarte cuándo parte la preventa y cuándo abrimos. Cada correo trae un enlace para salirte.</li>
        <li><b>Tu cuenta, si creas una:</b> tu correo, nombre y teléfono, para mostrarte tus pedidos. No usa clave: entras con un código.</li>
        <li><b>Avisos en el teléfono, si los activas:</b> una dirección que entrega tu navegador, solo para notificarte de tus pedidos. Los apagas cuando quieras en Mis pedidos.</li>
        <li><b>Lo que pediste y tus notas:</b> para prepararlo y llevar las cuentas del local.</li>
        <li><b>Tu reseña, si la dejas:</b> para mejorar. La lee el equipo; no se publica.</li>
        <li><b>Si te inscribes para repartir:</b> tu nombre, teléfono, correo, en qué repartes y los envíos que hiciste, para coordinar el reparto y pagarte. Los ve solo el equipo del local.</li>
      </ul>
      <p>También llevamos un registro de cuántas veces nos has comprado, agrupado por teléfono.</p>
      <h2>Ofertas</h2>
      <p>Solo te escribimos con ofertas si marcas esa casilla al pedir. Es opcional y puedes pedirnos que te saquemos cuando quieras; cada correo de ofertas trae un enlace para dejar de recibirlos.</p>
      <h2>Tu tarjeta</h2>
      <p>Con tarjeta, pagas en Mercado Pago. Nosotros no vemos ni guardamos los datos de tu tarjeta: solo recibimos la confirmación del pago, su monto y su número.</p>
      <h2>Con quién se comparten</h2>
      <p>No vendemos tus datos. Quien reparte, que puede ser una persona independiente, ve tu nombre, dirección, teléfono y notas mientras lleva tu pedido; al entregarlo, deja de verlos en su enlace. También los usan los servicios que hacen funcionar el sitio, solo para eso: Mercado Pago (pagos), Supabase (base de datos), Vercel (alojamiento), Zoho (correo), OpenStreetMap y Photon (mapa y búsqueda de la dirección, sin tu nombre ni tu teléfono) y, si activas los avisos, el servicio de notificaciones de tu navegador (Google, Apple, Mozilla o Microsoft). Algunos guardan la información fuera de Chile.</p>
      <h2>Cuánto los guardamos</h2>
      <p>Los pedidos que nunca se pagaron se borran a los pocos días. Los pagados quedan como registro de ventas del local.</p>
      <h2>Lo que queda en tu teléfono o computador</h2>
      <p>Tu carrito, los datos con que pediste la última vez y tu preferencia de colores se guardan en tu propio navegador, para no pedírtelos de nuevo. Se borran al limpiar los datos del sitio. Si entras a tu cuenta, una cookie mantiene tu sesión. No usamos cookies de publicidad.</p>
      <h2>Tus derechos</h2>
      <p>Puedes pedirnos ver tus datos, corregirlos, borrarlos (tu cuenta incluida), llevártelos u oponerte a que los usemos. Escríbenos o llámanos por los medios de arriba.</p>
    </PaginaLegal>
  );
}
