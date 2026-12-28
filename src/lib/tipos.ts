export type Categoria = "burger" | "sandwich" | "combo";

export type Producto = {
  id: string;
  categoria: Categoria;
  nombre: string;
  descripcion: string;
  precio: number;
  foto: string | null;
  etiqueta: string | null;
  destacado: boolean;
  orden: number;
  /** Calculado al leer la carta: a mano o porque un insumo de su receta no alcanza. */
  agotado: boolean;
  /** Solo combos: qué trae. */
  incluye?: { productoId: string; nombre: string; cantidad: number }[];
  /** Precio para mostrar con la oferta vigente al armar la carta guardada (no se usa para cobrar). */
  vitrina?: { precio: number; antes: number | null; oferta: string | null; dosPorUno: boolean };
};

export type Salsa = {
  id: string;
  nombre: string;
  descripcion: string;
  color: string;
  precio_extra: number;
  orden: number;
  agotado: boolean;
};

export type Zona = {
  id: string;
  nombre: string;
  detalle: string;
  /** Hasta qué distancia del local llega, en kilómetros. */
  hasta_km: number | null;
  costo: number;
  orden: number;
};

export type TipoOferta = "precio" | "porcentaje" | "2x1";

export type Oferta = {
  id: string;
  nombre: string;
  tipo: TipoOferta;
  producto_id: string | null;
  precio_oferta: number | null;
  porcentaje: number | null;
  desde: string | null; // AAAA-MM-DD
  hasta: string | null;
  dias: number[] | null; // 1 = lunes … 7 = domingo
  hora_desde: number | null; // minutos del día
  hora_hasta: number | null;
  /** Promo flash: ventana exacta (ISO). Se suma a días, horas y fechas. */
  inicio: string | null;
  fin: string | null;
  /** Dirección del link para compartir: /promos/<slug>. */
  slug: string;
  /** Foto propia; sin ella se usa la del producto. */
  foto?: string | null;
};

/** Lo que se le suma a una burger o sándwich, pagado: doble carne, tocino… */
export type Agregado = { id: string; nombre: string; precio: number; orden: number; agotado: boolean };

export type Carta = { productos: Producto[]; salsas: Salsa[]; agregados: Agregado[]; zonas: Zona[]; ofertas: Oferta[]; ofertasVigentes?: string[]; ofertasMasTarde?: string[]; ofertasTerminadas?: string[] };

export const ESTADOS = ["pendiente_pago", "pagado", "en_preparacion", "listo", "en_camino", "entregado", "cancelado"] as const;
export type EstadoPedido = (typeof ESTADOS)[number];

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  pendiente_pago: "Esperando el pago",
  pagado: "Pagado, en cola",
  en_preparacion: "En la plancha",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export type MedioPago = "mercadopago" | "transferencia";
/** Cada unidad admite hasta tantos agregados del mismo tipo. */
export const AGREGADOS_POR_UNIDAD = 2;

/** Marca, en `mp_preference_id`, de las compras de prueba hechas sin Mercado Pago. */
export const PAGO_SIMULADO = "simulado";
