import { diasEntre } from "./fechas";
import type { Estado, Lote } from "./tipos";

/** Lo que queda de un insumo o producto sin contar lo vencido. */
export const stock = (lotes: Lote[], ref: string, hoy: string) =>
  lotes.reduce((s, l) => s + (l.ref === ref && l.vence >= hoy ? l.cant : 0), 0);

export interface Salida {
  lotes: Lote[];
  /** Lo que costó lo que salió. */
  costo: number;
  /** Lo que faltó para completar el pedido. */
  falta: number;
}

/** Saca del almacén empezando por lo que vence primero. No toca lo vencido. */
export function sacar(lotes: Lote[], ref: string, cant: number, hoy: string): Salida {
  const orden = lotes.filter((l) => l.ref === ref && l.vence >= hoy && l.cant > 0).sort((a, b) => a.vence.localeCompare(b.vence) || a.entra.localeCompare(b.entra));
  const queda = new Map<string, number>();
  let falta = cant;
  let costo = 0;
  for (const l of orden) {
    if (falta <= 1e-9) break;
    const x = Math.min(l.cant, falta);
    falta -= x;
    costo += x * l.costo;
    queda.set(l.id, l.cant - x);
  }
  return {
    lotes: lotes.map((l) => (queda.has(l.id) ? { ...l, cant: queda.get(l.id)! } : l)).filter((l) => l.cant > 1e-6),
    costo,
    falta: falta > 1e-9 ? falta : 0,
  };
}

/** Lotes vencidos o por vencer, lo más urgente primero. */
export const porVencer = (e: Pick<Estado, "lotes">, hoy: string, dias = 3) =>
  e.lotes
    .map((l) => ({ ...l, quedan: diasEntre(hoy, l.vence) }))
    .filter((l) => l.quedan <= dias)
    .sort((a, b) => a.quedan - b.quedan);
