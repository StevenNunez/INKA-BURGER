import { volviendo, type Ajustes } from "./local";
import { fechaCompleta, fechaDeRegreso, hhmm } from "./negocio";
import type { ModoSitio } from "./regreso";
import type { Carta, Categoria } from "./tipos";

const DIAS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SECCIONES: [Categoria, string][] = [["burger", "Burgers"], ["sandwich", "Sándwiches"], ["combo", "Combos"]];

/** Título y descripción de la portada, con lo que la gente busca. */
export function textosDePortada(a: Ajustes) {
  const r = volviendo(a);
  return r
    ? {
        title: "Inka Burger vuelve · Hamburguesas a domicilio en La Serena",
        description: `Volvemos el ${fechaDeRegreso(r.fecha)}: hamburguesas y sándwiches con sabor peruano, solo por delivery en La Serena.${r.preventa ? ` Pide antes con ${r.porcentaje}% de descuento.` : ""}`,
      }
    : {
        title: "Hamburguesas a domicilio en La Serena · Inka Burger",
        description: "Hamburguesas artesanales y sándwiches con sabor peruano, a domicilio en La Serena. Pide en línea, paga con Mercado Pago y te lo llevamos.",
      };
}

export function preguntasDe(carta: Carta, a: Ajustes, modo: ModoSitio): [pregunta: string, respuesta: string][] {
  const r = volviendo(a);
  const lejos = Math.max(0, ...carta.zonas.map((z) => Number(z.hasta_km ?? 0)));
  return [
    ...(r ? ([["¿Cuándo vuelven?", `El ${fechaCompleta(r.fecha)}.`]] as [string, string][]) : []),
    ...(r?.preventa
      ? ([["¿Cómo funciona el pedido anticipado?", `Eliges tu comida ${modo === "preventa" ? "ahora" : "cuando abramos la preventa"}, la pagas con ${r.porcentaje}% de descuento y te la llevamos el ${fechaDeRegreso(r.fecha)} a la hora que elijas, con un obsequio. El descuento es sobre la comida; el despacho se cobra aparte.`]] as [string, string][])
      : []),
    ["¿Dónde reparten?", `En La Serena${lejos ? `, hasta ${lejos.toLocaleString("es-CL")} km a la redonda de nuestro local` : ""}. Al pedir escribes tu dirección y ves el costo del despacho antes de pagar.`],
    ["¿Puedo ir a comer o a retirar?", "No: trabajamos solo con delivery. No tenemos mesas ni retiro en el local."],
    ["¿Cómo se pide?", "Aquí mismo, en inkaburger.cl. Armas tu pedido, lo pagas en línea y sigues en qué va hasta que llega."],
  ];
}

/**
 * Los datos que leen Google y los asistentes. Sin la calle (el dueño no la publica) y, antes de abrir, sin precios
 * ni horario: solo dice lo mismo que se ve en la página.
 */
export function datosEstructurados(carta: Carta, a: Ajustes, modo: ModoSitio, sitio: string) {
  const vende = modo !== "volvemos";
  const abs = (ruta: string) => (ruta.startsWith("http") ? ruta : `${sitio}${ruta}`);
  const restaurante = {
    "@type": "FastFoodRestaurant",
    "@id": `${sitio}/#negocio`,
    name: "Inka Burger",
    url: `${sitio}/`,
    description: textosDePortada(a).description,
    image: `${sitio}/opengraph-image.jpg`,
    logo: `${sitio}/iconos/app-512.png`,
    foundingDate: "2017",
    servesCuisine: ["Hamburguesas", "Sándwiches", "Peruana"],
    address: { "@type": "PostalAddress", addressLocality: "La Serena", addressRegion: "Coquimbo", addressCountry: "CL" },
    areaServed: { "@type": "City", name: "La Serena" },
    ...(a.telefono ? { telephone: a.telefono } : {}),
    ...(a.instagram ? { sameAs: [a.instagram] } : {}),
    ...(modo === "normal"
      ? {
          currenciesAccepted: "CLP",
          openingHoursSpecification: a.horario.flatMap((t, d) => (t ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: DIAS[d], opens: hhmm(t.abre), closes: t.cierra >= 1440 ? "23:59" : hhmm(t.cierra) }] : [])),
          potentialAction: { "@type": "OrderAction", target: `${sitio}/`, deliveryMethod: "http://purl.org/goodrelations/v1#DeliveryModeOwnFleet" },
        }
      : {}),
    hasMenu: {
      "@type": "Menu",
      url: `${sitio}/`,
      hasMenuSection: SECCIONES.flatMap(([categoria, name]) => {
        const items = carta.productos.filter((p) => p.categoria === categoria && (vende || (p.foto && categoria !== "combo")));
        if (!items.length) return [];
        return [{
          "@type": "MenuSection",
          name,
          hasMenuItem: items.map((p) => ({
            "@type": "MenuItem",
            name: p.nombre,
            description: p.descripcion,
            ...(p.foto ? { image: abs(p.foto) } : {}),
            ...(vende ? { offers: { "@type": "Offer", price: p.vitrina?.precio ?? p.precio, priceCurrency: "CLP" } } : {}),
          })),
        }];
      }),
    },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${sitio}/#sitio`, name: "Inka Burger", url: `${sitio}/`, inLanguage: "es-CL", publisher: { "@id": `${sitio}/#negocio` } },
      restaurante,
    ],
  };
}
