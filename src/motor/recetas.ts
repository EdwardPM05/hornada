import type { Estado, Insumo, Receta } from "./tipos";

type Catalogo = Pick<Estado, "insumos" | "recetas">;

export const receta = (e: Catalogo, id: string): Receta | undefined => e.recetas.find((r) => r.id === id);
export const insumo = (e: Catalogo, id: string): Insumo | undefined => e.insumos.find((i) => i.id === id);
export const nombre = (e: Catalogo, id: string) => insumo(e, id)?.nombre ?? receta(e, id)?.nombre ?? id;

/**
 * Convierte "hornear 200 panes y 12 keks" en insumos.
 * Las recetas que llevan otras recetas dentro se abren hasta llegar a los insumos.
 */
export function explotar(e: Catalogo, plan: Record<string, number>): Map<string, number> {
  const total = new Map<string, number>();
  const abrir = (id: string, cant: number, camino: string[]) => {
    const r = receta(e, id);
    if (!r) {
      total.set(id, (total.get(id) ?? 0) + cant);
      return;
    }
    if (camino.includes(id)) throw new Error(`"${r.nombre}" se contiene a sí misma: ${[...camino, id].join(" > ")}`);
    for (const l of r.lineas) abrir(l.ref, (l.cant * cant) / r.rinde, [...camino, id]);
  };
  for (const [id, cant] of Object.entries(plan)) if (cant > 0) abrir(id, cant, []);
  return total;
}

/** Costo por gramo, mililitro o unidad: el promedio de lo que hay; si no hay nada, el precio de lista. */
export function costoInsumo(e: Pick<Estado, "insumos" | "lotes">, id: string): number {
  let cant = 0;
  let valor = 0;
  for (const l of e.lotes) {
    if (l.ref !== id) continue;
    cant += l.cant;
    valor += l.cant * l.costo;
  }
  if (cant > 0) return valor / cant;
  const i = e.insumos.find((x) => x.id === id);
  return i ? i.pack.precio / i.pack.cant : 0;
}

/** Costo en insumos de una unidad de la receta. */
export function costoReceta(e: Pick<Estado, "insumos" | "recetas" | "lotes">, id: string): number {
  let c = 0;
  for (const [ref, cant] of explotar(e, { [id]: 1 })) c += cant * costoInsumo(e, ref);
  return c;
}

/** Porcentaje panadero: cada ingrediente en relación con el total de harina de la receta. */
export function porcentajes(e: Catalogo, r: Receta): { ref: string; cant: number; pct: number | null }[] {
  const harina = r.lineas.reduce((s, l) => s + (insumo(e, l.ref)?.harina ? l.cant : 0), 0);
  return r.lineas.map((l) => ({ ...l, pct: harina && insumo(e, l.ref)?.unidad !== "u" ? (l.cant / harina) * 100 : null }));
}

/** Precio que deja el margen pedido (0.6 = 60 % de lo que se cobra), redondeado a 10 céntimos hacia arriba. */
export const precioPara = (costo: number, margen: number) => Math.ceil((costo / (1 - margen)) * 10 - 1e-9) / 10;
