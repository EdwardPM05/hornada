export type Unidad = "g" | "ml" | "u";

export interface Insumo {
  id: string;
  nombre: string;
  unidad: Unidad;
  /** Las harinas son el 100 % del porcentaje panadero. */
  harina?: boolean;
  proveedor: string;
  /** Presentación de compra: cuánto trae y cuánto cuesta. */
  pack: { cant: number; precio: number };
  /** Días que tarda en llegar un pedido. */
  demora: number;
  /** Días que dura desde que llega. */
  vida: number;
}

export interface Linea {
  /** Id de un insumo o de otra receta (una masa madre, un relleno). */
  ref: string;
  cant: number;
}

export interface Receta {
  id: string;
  nombre: string;
  /** Una base no se vende: se usa dentro de otras recetas. */
  base?: boolean;
  /** Unidades que salen (o gramos, si es una base) con las cantidades de `lineas`. */
  rinde: number;
  lineas: Linea[];
  precio: number;
  /** Días que se puede vender después de horneado. */
  vida: number;
  /** Minutos de cada etapa y unidades que entran en una horneada. */
  mezcla: number;
  reposo: number;
  horno: number;
  porHorno: number;
}

export interface Lote {
  id: string;
  /** Insumo o receta. */
  ref: string;
  cant: number;
  /** Costo por unidad de medida. */
  costo: number;
  entra: string;
  vence: string;
}

export interface Venta {
  id: string;
  fecha: string;
  hora: number;
  pago: "efectivo" | "yape" | "tarjeta";
  lineas: { ref: string; cant: number; precio: number; costo: number }[];
}

export interface Pedido {
  id: string;
  proveedor: string;
  fecha: string;
  llega: string;
  estado: "camino" | "recibido";
  lineas: { ref: string; packs: number }[];
}

export type Motivo = "vencido" | "roto" | "consumo interno" | "conteo";

export interface Movimiento {
  id: string;
  fecha: string;
  tipo: "compra" | "produccion" | "consumo" | "merma" | "devolucion";
  ref: string;
  cant: number;
  valor: number;
  nota?: string;
}

export interface Estado {
  insumos: Insumo[];
  recetas: Receta[];
  lotes: Lote[];
  ventas: Venta[];
  pedidos: Pedido[];
  movimientos: Movimiento[];
  /** Lo que se decidió hornear, por fecha y receta. */
  planes: Record<string, Record<string, number>>;
  hornos: number;
  /** Hora en que todo debe estar listo, en minutos desde medianoche. */
  apertura: number;
  correlativo: number;
}
