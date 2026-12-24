import { stock } from "./almacen";
import { sumarDias } from "./fechas";
import { explotar } from "./recetas";
import { pronostico, vendidoPorDia } from "./produccion";
import type { Estado } from "./tipos";

export interface Sugerida {
  ref: string;
  proveedor: string;
  packs: number;
  total: number;
  /** Primer día en que no alcanzaría si no se compra nada. */
  seAcaba: string | null;
}

/** Consumo previsto de cada insumo en los próximos `dias`, contando desde mañana. */
export function consumoPrevisto(e: Estado, hoy: string, dias: number): Map<string, number>[] {
  const porDia = vendidoPorDia(e.ventas);
  return Array.from({ length: dias }, (_, i) => {
    const f = sumarDias(hoy, i + 1);
    const plan = e.planes[f] ?? {};
    return explotar(e, Object.fromEntries(e.recetas.filter((r) => !r.base).map((r) => [r.id, plan[r.id] ?? pronostico(porDia, r.id, f)])));
  });
}

/**
 * Qué comprar hoy para llegar tranquilo a `cubrir` días después de que llegue el pedido.
 * Descuenta lo que hay, lo que vence antes de usarse y lo que ya viene en camino.
 */
export function sugerirCompras(e: Estado, hoy: string, cubrir = 5): Sugerida[] {
  const maxDemora = Math.max(0, ...e.insumos.map((i) => i.demora));
  const consumo = consumoPrevisto(e, hoy, maxDemora + cubrir);
  const res: Sugerida[] = [];
  for (const i of e.insumos) {
    const dias = Math.min(i.demora + cubrir, i.demora + i.vida);
    const camino = e.pedidos.filter((p) => p.estado === "camino").flatMap((p) => p.lineas).reduce((s, l) => s + (l.ref === i.id ? l.packs * i.pack.cant : 0), 0);

    // Se simula día por día con lotes: así lo que vence en el camino no se cuenta como disponible.
    const lotes = e.lotes.filter((l) => l.ref === i.id).map((l) => ({ ...l })).sort((a, b) => a.vence.localeCompare(b.vence));
    let seAcaba: string | null = null;
    let falta = 0;
    for (let d = 0; d < dias; d++) {
      const f = sumarDias(hoy, d + 1);
      let usa = consumo[d]?.get(i.id) ?? 0;
      for (const l of lotes) {
        if (l.vence < f) continue;
        const x = Math.min(l.cant, usa);
        l.cant -= x;
        usa -= x;
      }
      if (usa > 1e-6) {
        seAcaba ??= f;
        falta += usa;
      }
    }
    const packs = Math.ceil(Math.max(0, falta - camino) / i.pack.cant - 1e-9);
    if (packs > 0) res.push({ ref: i.id, proveedor: i.proveedor, packs, total: packs * i.pack.precio, seAcaba });
  }
  return res.sort((a, b) => (a.seAcaba ?? "9").localeCompare(b.seAcaba ?? "9"));
}

/** Días de almacén que quedan de un insumo al ritmo previsto. */
export function diasDeStock(e: Estado, hoy: string, ref: string, consumo: Map<string, number>[]): number {
  let hay = stock(e.lotes, ref, hoy);
  for (let d = 0; d < consumo.length; d++) {
    hay -= consumo[d]!.get(ref) ?? 0;
    if (hay < 0) return d;
  }
  return consumo.length;
}
