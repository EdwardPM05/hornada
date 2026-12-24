import { sumarDias } from "./fechas";
import { stock } from "./almacen";
import { explotar } from "./recetas";
import type { Estado, Receta, Venta } from "./tipos";

const PESOS = [0.4, 0.3, 0.2, 0.1];

export function vendidoPorDia(ventas: Venta[]): Map<string, Map<string, number>> {
  const m = new Map<string, Map<string, number>>();
  for (const v of ventas) {
    const d = m.get(v.fecha) ?? m.set(v.fecha, new Map()).get(v.fecha)!;
    for (const l of v.lineas) d.set(l.ref, (d.get(l.ref) ?? 0) + l.cant);
  }
  return m;
}

/**
 * Cuánto se vendería: promedio del mismo día en las últimas cuatro semanas, con más peso a la más reciente.
 * Un martes se compara con martes. Los días sin ninguna venta (cerrado) no cuentan.
 */
export function pronostico(porDia: Map<string, Map<string, number>>, ref: string, fecha: string): number {
  let suma = 0;
  let peso = 0;
  PESOS.forEach((p, i) => {
    const d = porDia.get(sumarDias(fecha, -7 * (i + 1)));
    if (!d) return;
    suma += (d.get(ref) ?? 0) * p;
    peso += p;
  });
  return peso ? suma / peso : 0;
}

/** Cuánto hornear: pronóstico más 5 % de holgura, menos lo que sobró y todavía se puede vender ese día. */
export function sugerencia(e: Estado, fecha: string): Record<string, number> {
  const porDia = vendidoPorDia(e.ventas);
  const plan: Record<string, number> = {};
  for (const r of e.recetas) {
    if (r.base) continue;
    const falta = pronostico(porDia, r.id, fecha) * 1.05 - stock(e.lotes, r.id, fecha);
    // Se hornea por latas enteras: un cuarto de horneada.
    const lata = Math.max(1, Math.round(r.porHorno / 4));
    plan[r.id] = Math.max(0, Math.ceil(falta / lata) * lata);
  }
  return plan;
}

export interface Requerido {
  ref: string;
  cant: number;
  hay: number;
  falta: number;
}

export function requerimientos(e: Estado, plan: Record<string, number>, fecha: string): Requerido[] {
  return [...explotar(e, plan)]
    .map(([ref, cant]) => {
      const hay = stock(e.lotes, ref, fecha);
      return { ref, cant, hay, falta: Math.max(0, cant - hay) };
    })
    .sort((a, b) => b.falta / b.cant - a.falta / a.cant || b.cant - a.cant);
}

export interface Horneada {
  ref: string;
  cant: number;
  horno: number;
  /** Minutos desde medianoche del día de venta; negativo es la noche anterior. */
  mezcla: number;
  entra: number;
  sale: number;
}

/**
 * Programa los hornos hacia atrás desde la hora de apertura: lo último en salir termina justo a tiempo
 * y cada horneada toma el horno que la deja empezar más tarde (nadie llega antes de lo necesario).
 * Lo que aguanta más días sale primero; lo que se vende caliente, al final.
 */
export function programarHornos(e: Pick<Estado, "recetas" | "hornos" | "apertura">, plan: Record<string, number>): Horneada[] {
  const cola: { r: Receta; cant: number }[] = [];
  const orden = e.recetas.filter((r) => (plan[r.id] ?? 0) > 0).sort((a, b) => a.vida - b.vida || a.horno - b.horno);
  for (const r of orden) for (let q = plan[r.id]!; q > 0; q -= r.porHorno) cola.push({ r, cant: Math.min(q, r.porHorno) });

  const libre = Array.from({ length: e.hornos }, () => e.apertura);
  const CAMBIO = 5; // minutos para vaciar y volver a cargar
  return cola
    .map(({ r, cant }) => {
      const horno = libre.indexOf(Math.max(...libre));
      const sale = libre[horno]!;
      const entra = sale - r.horno;
      libre[horno] = entra - CAMBIO;
      return { ref: r.id, cant, horno, sale, entra, mezcla: entra - r.reposo - r.mezcla };
    })
    .sort((a, b) => a.entra - b.entra || a.horno - b.horno);
}
