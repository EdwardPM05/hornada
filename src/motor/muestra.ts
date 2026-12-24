import { aplicar } from "./acciones";
import { porVencer, stock } from "./almacen";
import { diaSemana, sumarDias } from "./fechas";
import { sugerirCompras } from "./compras";
import { explotar } from "./recetas";
import type { Estado, Insumo, Receta } from "./tipos";

// Panadería inventada: nombres, precios y ventas son de muestra.
const i = (id: string, nombre: string, unidad: Insumo["unidad"], proveedor: string, cant: number, precio: number, demora: number, vida: number, harina = false): Insumo => ({
  id, nombre, unidad, proveedor, pack: { cant, precio }, demora, vida, ...(harina && { harina }),
});

const insumos: Insumo[] = [
  i("harina", "Harina panadera", "g", "Molino", 50000, 128, 2, 90, true),
  i("integral", "Harina integral", "g", "Molino", 25000, 82, 2, 60, true),
  i("centeno", "Harina de centeno", "g", "Molino", 10000, 58, 2, 60, true),
  i("azucar", "Azúcar rubia", "g", "Abarrotes", 50000, 165, 1, 240),
  i("sal", "Sal", "g", "Abarrotes", 25000, 28, 1, 365),
  i("manteca", "Manteca vegetal", "g", "Abarrotes", 10000, 78, 1, 90),
  i("mantequilla", "Mantequilla", "g", "Lácteos", 5000, 142, 1, 30),
  i("leche", "Leche fresca", "ml", "Lácteos", 10000, 46, 1, 6),
  i("queso", "Queso fresco", "g", "Lácteos", 2500, 48, 1, 8),
  i("huevo", "Huevos", "u", "Granja", 180, 96, 1, 20),
  i("levadura", "Levadura fresca", "g", "Molino", 500, 6.5, 2, 21),
  i("aceituna", "Aceituna botija", "g", "Abarrotes", 2000, 34, 1, 60),
  i("chocolate", "Chocolate 55 %", "g", "Abarrotes", 2000, 74, 1, 180),
  i("platano", "Plátano de seda", "g", "Mercado", 3000, 9, 0, 4),
  i("nuez", "Pecanas", "g", "Abarrotes", 1000, 46, 1, 90),
  i("anis", "Anís", "g", "Abarrotes", 500, 14, 1, 240),
];

const R = (id: string, nombre: string, rinde: number, precio: number, vida: number, t: [number, number, number, number], lineas: Record<string, number>, base = false): Receta => ({
  id, nombre, rinde, precio, vida, mezcla: t[0], reposo: t[1], horno: t[2], porHorno: t[3],
  lineas: Object.entries(lineas).map(([ref, cant]) => ({ ref, cant })), ...(base && { base }),
});

const recetas: Receta[] = [
  R("madre", "Masa madre", 1000, 0, 1, [10, 0, 0, 1], { harina: 450, centeno: 50 }, true),
  R("francés", "Pan francés", 100, 0.3, 0, [20, 90, 18, 160], { harina: 3000, sal: 60, levadura: 45, azucar: 60, manteca: 60 }),
  R("yema", "Pan de yema", 60, 0.5, 1, [20, 75, 16, 120], { harina: 2000, azucar: 260, huevo: 8, manteca: 220, levadura: 50, sal: 28, anis: 10 }),
  R("ciabatta", "Ciabatta", 40, 0.6, 0, [25, 120, 20, 100], { harina: 2000, madre: 400, sal: 42, levadura: 20 }),
  R("panintegral", "Pan integral", 50, 0.5, 1, [20, 80, 18, 120], { integral: 1400, harina: 600, azucar: 80, sal: 38, levadura: 42, manteca: 90 }),
  R("campo", "Hogaza de campo", 6, 14, 3, [30, 240, 42, 16], { harina: 2100, centeno: 300, madre: 600, sal: 52 }),
  R("empanada", "Pan con queso y aceituna", 30, 2.5, 1, [25, 60, 20, 60], { harina: 1200, queso: 900, aceituna: 300, mantequilla: 120, huevo: 3, levadura: 24, sal: 16 }),
  R("croissant", "Croissant", 24, 4, 1, [40, 180, 18, 48], { harina: 1000, mantequilla: 550, leche: 480, azucar: 120, huevo: 2, levadura: 32, sal: 20 }),
  R("panchocolate", "Pan con chocolate", 24, 4.5, 1, [40, 180, 18, 48], { harina: 1000, mantequilla: 500, leche: 460, chocolate: 480, azucar: 130, huevo: 2, levadura: 32, sal: 18 }),
  R("kekplatano", "Kek de plátano", 4, 22, 3, [15, 0, 50, 16], { harina: 1000, platano: 1300, azucar: 620, huevo: 12, mantequilla: 380, leche: 300, nuez: 160 }),
];

/** Venta típica de un día de semana. */
const BASE: Record<string, number> = { francés: 420, yema: 170, ciabatta: 110, panintegral: 95, campo: 9, empanada: 38, croissant: 34, panchocolate: 26, kekplatano: 5 };
const RITMO = [1.35, 0.92, 0.95, 1, 1.02, 1.15, 1.45]; // domingo a sábado

/** Azar repetible: la misma fecha siempre arma la misma panadería. */
function semilla(texto: string) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Cinco semanas de historia creadas con las mismas acciones que usa la pantalla, para que todo cuadre. */
export function crearMuestra(hoy: string): Estado {
  const azar = semilla(hoy);
  let e: Estado = { insumos, recetas, lotes: [], ventas: [], pedidos: [], movimientos: [], planes: {}, hornos: 2, apertura: 360, correlativo: 0 };
  const inicio = sumarDias(hoy, -35);

  const comprar = (fecha: string, lineas: { ref: string; packs: number }[]) => {
    if (!lineas.length) return;
    e = aplicar(e, { t: "pedir", fecha, proveedor: "Varios", lineas });
    e = aplicar(e, { t: "recibir", fecha, pedido: e.pedidos.at(-1)!.id });
  };
  const alcanzar = (fecha: string, plan: Record<string, number>) => {
    const faltan = [...explotar(e, plan)].flatMap(([ref, c]) => {
      const falta = c - stock(e.lotes, ref, fecha);
      return falta > 0 ? [{ ref, packs: Math.ceil(falta / insumos.find((x) => x.id === ref)!.pack.cant) }] : [];
    });
    comprar(fecha, faltan);
  };

  for (let d = 0; d <= 35; d++) {
    const fecha = sumarDias(inicio, d);
    const esHoy = d === 35;
    for (const l of porVencer(e, fecha, -1)) e = aplicar(e, { t: "merma", fecha, lote: l.id, cant: l.cant, motivo: "vencido" });

    const clima = 0.94 + azar() * 0.12 + d * 0.0018;
    const pedida = Object.fromEntries(Object.entries(BASE).map(([ref, n]) => [ref, Math.max(1, Math.round(n * RITMO[diaSemana(fecha)]! * clima * (0.93 + azar() * 0.14)))]));
    const plan = Object.fromEntries(
      Object.entries(pedida).map(([ref, n]) => {
        const lata = Math.max(1, Math.round(recetas.find((r) => r.id === ref)!.porHorno / 4));
        return [ref, Math.max(0, Math.ceil((n * (0.99 + azar() * 0.1) - stock(e.lotes, ref, fecha)) / lata) * lata)];
      }),
    );
    // La víspera se hizo la compra grande; quedaron pendientes huevos, aceituna y queso.
    if (d === 34) comprar(fecha, sugerirCompras(e, fecha, 6).filter((s) => !["huevo", "aceituna", "queso"].includes(s.ref)));
    alcanzar(fecha, plan);
    for (const [ref, cant] of Object.entries(plan)) if (cant) e = aplicar(e, { t: "hornear", fecha, ref, cant });
    e = { ...e, planes: { ...e.planes, [fecha]: plan } };

    // Se vende en tickets: más movimiento de 6 a 9 y de 4 a 7. Hoy va a media mañana.
    const horas = esHoy ? [6, 7, 8, 9] : [6, 7, 7, 8, 8, 9, 10, 12, 16, 17, 17, 18, 18, 19];
    const cuota = esHoy ? 0.42 : 1;
    const tickets = Math.round((esHoy ? 26 : 62) * RITMO[diaSemana(fecha)]!);
    const resta = Object.fromEntries(Object.entries(pedida).map(([r, n]) => [r, Math.round(n * cuota)]));
    const refs = Object.keys(resta);
    const horarios = Array.from({ length: tickets }, () => Math.round((horas[Math.floor(azar() * horas.length)]! + azar()) * 60)).sort((a, b) => a - b);
    horarios.forEach((h, k) => {
      const quedan = tickets - k;
      const lineas = refs.flatMap((ref) => {
        if (azar() > 0.42 && quedan > 1) return [];
        const deseo = Math.min(resta[ref]!, Math.ceil((resta[ref]! / quedan) * (quedan === 1 ? 1 : 1.4 + azar() * 1.6)));
        const cant = Math.min(deseo, Math.floor(stock(e.lotes, ref, fecha)));
        resta[ref]! -= cant;
        return cant > 0 ? [{ ref, cant }] : [];
      });
      const p = azar();
      if (lineas.length) e = aplicar(e, { t: "vender", fecha, hora: h, pago: p < 0.5 ? "yape" : p < 0.86 ? "efectivo" : "tarjeta", lineas });
    });
  }

  // El detalle de consumos viejos no se usa en pantalla: se guardan compras, mermas y la última semana.
  const corte = sumarDias(hoy, -7);
  e = { ...e, pedidos: [], movimientos: e.movimientos.filter((m) => m.tipo === "merma" || m.tipo === "compra" || m.fecha >= corte) };

  // Un pedido en camino, para que Compras no arranque vacío.
  const falta = sugerirCompras(e, hoy);
  const prov = falta[0]?.proveedor;
  if (prov) e = aplicar(e, { t: "pedir", fecha: hoy, proveedor: prov, lineas: falta.filter((s) => s.proveedor === prov).map(({ ref, packs }) => ({ ref, packs })) });
  return e;
}
