import { explotar } from "./recetas";
import type { Estado } from "./tipos";

/** Tope de lo que se acepta al leer: una copia más grande que esto no salió de aquí. */
const TOPE = 1e9;
const obj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const txt = (x: unknown): x is string => typeof x === "string" && x.length > 0 && x.length <= 120;
const num = (x: unknown, min = 0): x is number => typeof x === "number" && Number.isFinite(x) && x >= min && x <= TOPE;
const ent = (x: unknown, min = 0) => num(x, min) && Number.isInteger(x);
const dia = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`));
const lista = (x: unknown, max: number, vale: (o: Record<string, unknown>) => boolean): x is Record<string, unknown>[] => Array.isArray(x) && x.length <= max && x.every((o) => obj(o) && vale(o));
const sinRepetir = (l: { id?: unknown }[]) => new Set(l.map((x) => x.id)).size === l.length;

/**
 * Revisa un estado guardado o una copia abierta desde un archivo. Devuelve null si algo no cuadra:
 * es mejor no abrirla que trabajar con números rotos.
 */
export function leerEstado(x: unknown): Estado | null {
  if (!obj(x)) return null;
  const { insumos, recetas, lotes, ventas, pedidos, movimientos, planes } = x;
  if (!lista(insumos, 2000, (i) => txt(i.id) && txt(i.nombre) && ["g", "ml", "u"].includes(i.unidad as string) && txt(i.proveedor) && obj(i.pack) && num(i.pack.cant, 1e-6) && num(i.pack.precio) && ent(i.demora) && ent(i.vida))) return null;
  const refs = new Set<unknown>(insumos.map((i) => i.id));
  if (!lista(recetas, 2000, (r) => txt(r.id) && !refs.has(r.id) && txt(r.nombre) && num(r.rinde, 1e-6) && num(r.precio) && ent(r.vida) && num(r.mezcla) && num(r.reposo) && num(r.horno) && ent(r.porHorno, 1) && Array.isArray(r.lineas))) return null;
  const vende = new Set<unknown>();
  for (const r of recetas) {
    refs.add(r.id);
    if (!r.base) vende.add(r.id);
  }
  const ref = (v: unknown) => refs.has(v);
  if (!recetas.every((r) => lista(r.lineas, 200, (l) => ref(l.ref) && num(l.cant)))) return null;
  if (!lista(lotes, 50000, (l) => txt(l.id) && ref(l.ref) && num(l.cant) && num(l.costo) && dia(l.entra) && dia(l.vence))) return null;
  if (!lista(ventas, 500000, (v) => txt(v.id) && dia(v.fecha) && ent(v.hora) && (v.hora as number) < 1440 && ["efectivo", "yape", "tarjeta"].includes(v.pago as string) && lista(v.lineas, 200, (l) => vende.has(l.ref) && ent(l.cant, 1) && num(l.precio) && num(l.costo)))) return null;
  if (!lista(pedidos, 50000, (p) => txt(p.id) && txt(p.proveedor) && dia(p.fecha) && dia(p.llega) && ["camino", "recibido"].includes(p.estado as string) && lista(p.lineas, 500, (l) => insumos.some((i) => i.id === l.ref) && ent(l.packs, 1)))) return null;
  if (!lista(movimientos, 500000, (m) => txt(m.id) && dia(m.fecha) && ["compra", "produccion", "consumo", "merma", "devolucion"].includes(m.tipo as string) && ref(m.ref) && num(m.cant, -TOPE) && num(m.valor) && (m.nota === undefined || typeof m.nota === "string"))) return null;
  if (!obj(planes) || !Object.entries(planes).every(([f, p]) => dia(f) && obj(p) && Object.entries(p).every(([r, n]) => vende.has(r) && ent(n)))) return null;
  if (!ent(x.hornos, 1) || (x.hornos as number) > 50 || !ent(x.apertura) || (x.apertura as number) >= 1440 || !ent(x.correlativo)) return null;
  if (![insumos, recetas, lotes, ventas, pedidos].every(sinRepetir)) return null;
  const e = x as unknown as Estado;
  try {
    for (const r of e.recetas) explotar(e, { [r.id]: 1 }); // una receta que se contiene a sí misma no termina nunca
  } catch {
    return null;
  }
  return e;
}
