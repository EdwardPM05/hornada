import { describe, expect, it } from "vitest";
import { aplicar } from "../src/motor/acciones";
import { porVencer, sacar, stock } from "../src/motor/almacen";
import { sugerirCompras } from "../src/motor/compras";
import { hora, sumarDias } from "../src/motor/fechas";
import { crearMuestra } from "../src/motor/muestra";
import { csv, porProducto, resumen } from "../src/motor/numeros";
import { programarHornos, pronostico, sugerencia, vendidoPorDia } from "../src/motor/produccion";
import { costoReceta, explotar, porcentajes, precioPara } from "../src/motor/recetas";
import type { Estado, Insumo, Lote, Receta, Venta } from "../src/motor/tipos";

const ins = (id: string, extra: Partial<Insumo> = {}): Insumo => ({ id, nombre: id, unidad: "g", proveedor: "A", pack: { cant: 1000, precio: 10 }, demora: 1, vida: 30, ...extra });
const rec = (id: string, lineas: Record<string, number>, extra: Partial<Receta> = {}): Receta => ({
  id, nombre: id, rinde: 10, precio: 2, vida: 1, mezcla: 10, reposo: 30, horno: 20, porHorno: 20, lineas: Object.entries(lineas).map(([ref, cant]) => ({ ref, cant })), ...extra,
});
const lote = (id: string, ref: string, cant: number, vence: string, costo = 0.01): Lote => ({ id, ref, cant, costo, entra: "2026-01-01", vence });
const estado = (x: Partial<Estado> = {}): Estado => ({
  insumos: [ins("harina", { harina: true }), ins("sal"), ins("agua")],
  recetas: [rec("pan", { harina: 500, sal: 10 }), rec("madre", { harina: 50, agua: 50 }, { base: true, rinde: 100 })],
  lotes: [], ventas: [], pedidos: [], movimientos: [], planes: {}, hornos: 2, apertura: 360, correlativo: 0, ...x,
});
const HOY = "2026-03-10";

describe("recetas", () => {
  it("abre las recetas que van dentro de otras", () => {
    const e = estado({ recetas: [rec("madre", { harina: 50, agua: 50 }, { base: true, rinde: 100 }), rec("pan", { harina: 400, madre: 200 })] });
    expect(Object.fromEntries(explotar(e, { pan: 20 }))).toEqual({ harina: 1000, agua: 200 });
  });
  it("rechaza una receta que se contiene a sí misma", () => {
    const e = estado({ recetas: [rec("a", { b: 1 }), rec("b", { a: 1 })] });
    expect(() => explotar(e, { a: 1 })).toThrow(/a > b > a/);
  });
  it("calcula el costo con lo que se pagó por lo que hay en almacén", () => {
    const e = estado({ lotes: [lote("1", "harina", 1000, "2026-04-01", 0.004), lote("2", "harina", 3000, "2026-04-01", 0.008)] });
    // 50 g de harina a 0.007 y 1 g de sal a precio de lista (0.01)
    expect(costoReceta(e, "pan")).toBeCloseTo(0.36);
  });
  it("saca el porcentaje panadero sobre la harina", () => {
    const e = estado();
    expect(porcentajes(e, e.recetas[0]!).map((p) => p.pct)).toEqual([100, 2]);
  });
  it("propone un precio que cumple el margen", () => expect(precioPara(0.8, 0.6)).toBe(2));
});

describe("almacén", () => {
  const lotes = [lote("nuevo", "sal", 100, "2026-04-01", 3), lote("viejo", "sal", 40, "2026-03-12", 1), lote("vencido", "sal", 500, "2026-03-09", 1)];
  it("saca primero lo que vence antes y no toca lo vencido", () => {
    const s = sacar(lotes, "sal", 60, HOY);
    expect(s).toMatchObject({ costo: 40 * 1 + 20 * 3, falta: 0 });
    expect(s.lotes.map((l) => [l.id, l.cant])).toEqual([["nuevo", 80], ["vencido", 500]]);
  });
  it("dice cuánto faltó", () => expect(sacar(lotes, "sal", 150, HOY).falta).toBe(10));
  it("no cuenta lo vencido como stock", () => expect(stock(lotes, "sal", HOY)).toBe(140));
  it("avisa lo más urgente primero", () => expect(porVencer({ lotes }, HOY).map((l) => l.id)).toEqual(["vencido", "viejo"]));
});

describe("acciones", () => {
  const e = estado({ lotes: [lote("h", "harina", 1000, "2026-04-01", 0.01), lote("s", "sal", 100, "2026-04-01", 0.02)] });
  it("hornear descuenta insumos y guarda el costo real de la hornada", () => {
    const r = aplicar(e, { t: "hornear", fecha: HOY, ref: "pan", cant: 20 });
    expect(stock(r.lotes, "harina", HOY)).toBe(0);
    expect(r.lotes.find((l) => l.ref === "pan")).toMatchObject({ cant: 20, vence: "2026-03-11", costo: (1000 * 0.01 + 20 * 0.02) / 20 });
  });
  it("si no alcanza un insumo no cambia nada y dice cuál es", () => {
    expect(() => aplicar(e, { t: "hornear", fecha: HOY, ref: "pan", cant: 21 })).toThrow("No alcanza: harina.");
    expect(stock(e.lotes, "harina", HOY)).toBe(1000);
  });
  it("no vende más de lo que queda", () => {
    const h = aplicar(e, { t: "hornear", fecha: HOY, ref: "pan", cant: 10 });
    const vender = (cant: number) => aplicar(h, { t: "vender", fecha: HOY, hora: 480, pago: "yape", lineas: [{ ref: "pan", cant }] });
    expect(() => vender(11)).toThrow("Solo quedan 10 de pan.");
    expect(resumen(vender(4), HOY, HOY)).toMatchObject({ venta: 8, tickets: 1 });
  });
  it("dos líneas del mismo producto comparten el stock", () => {
    const h = aplicar(e, { t: "hornear", fecha: HOY, ref: "pan", cant: 10 });
    expect(() => aplicar(h, { t: "vender", fecha: HOY, hora: 1, pago: "yape", lineas: [{ ref: "pan", cant: 6 }, { ref: "pan", cant: 6 }] })).toThrow("Solo quedan 4");
  });
  it("un pedido entra una sola vez al almacén", () => {
    const p = aplicar(e, { t: "pedir", fecha: HOY, proveedor: "A", lineas: [{ ref: "sal", packs: 2 }] });
    const r = aplicar(p, { t: "recibir", fecha: HOY, pedido: p.pedidos[0]!.id });
    expect(stock(r.lotes, "sal", HOY)).toBe(2100);
    expect(() => aplicar(r, { t: "recibir", fecha: HOY, pedido: p.pedidos[0]!.id })).toThrow("ya fue recibido");
  });
  it("la merma resta de la ganancia", () => {
    const r = aplicar(e, { t: "merma", fecha: HOY, lote: "s", cant: 50, motivo: "roto" });
    expect(resumen(r, HOY, HOY)).toMatchObject({ merma: 1, ganancia: -1 });
  });
  it("no deja guardar una receta con ciclo", () => {
    expect(() => aplicar(e, { t: "receta", receta: rec("pan", { pan: 5 }) })).toThrow(/se contiene/);
  });
});

describe("producción", () => {
  const venta = (fecha: string, cant: number): Venta => ({ id: fecha, fecha, hora: 480, pago: "yape", lineas: [{ ref: "pan", cant, precio: 2, costo: 1 }] });
  it("compara cada día con el mismo día de semanas anteriores", () => {
    const dias = vendidoPorDia([venta("2026-03-03", 100), venta("2026-02-24", 60), venta("2026-03-09", 999)]);
    expect(pronostico(dias, "pan", HOY)).toBeCloseTo((100 * 0.4 + 60 * 0.3) / 0.7);
  });
  it("sugiere latas enteras y descuenta lo que sobró", () => {
    const e = estado({ ventas: [venta("2026-03-03", 40)], lotes: [lote("x", "pan", 10, HOY)] });
    expect(sugerencia(e, HOY).pan).toBe(35); // 42 - 10 = 32, en latas de 5
  });
  it("programa los hornos hacia atrás sin que se crucen", () => {
    const h = programarHornos(estado({ hornos: 1 }), { pan: 50 });
    expect(h.map((x) => x.cant)).toEqual([10, 20, 20]);
    expect(h.at(-1)).toMatchObject({ entra: 340, sale: 360, mezcla: 300 });
    h.slice(1).forEach((x, i) => expect(x.entra).toBeGreaterThanOrEqual(h[i]!.sale + 5));
  });
  it("reparte entre los hornos que haya", () => {
    const h = programarHornos(estado({ hornos: 2 }), { pan: 40 });
    expect(new Set(h.map((x) => x.horno)).size).toBe(2);
    expect(h.every((x) => x.sale === 360)).toBe(true);
  });
});

describe("compras", () => {
  const ventas = Array.from({ length: 28 }, (_, i): Venta => ({ id: `${i}`, fecha: sumarDias(HOY, -i), hora: 480, pago: "yape", lineas: [{ ref: "pan", cant: 10, precio: 2, costo: 1 }] }));
  it("pide paquetes enteros para cubrir el plazo", () => {
    // 500 g de harina al día, 1 de demora + 5 de cobertura = 3000 g; hay 700
    const s = sugerirCompras(estado({ ventas, lotes: [lote("h", "harina", 700, "2026-05-01")] }), HOY);
    expect(s.find((x) => x.ref === "harina")).toMatchObject({ packs: 3, total: 30, seAcaba: "2026-03-12" });
  });
  it("no cuenta lo que vence antes de usarse", () => {
    const s = sugerirCompras(estado({ ventas, lotes: [lote("h", "harina", 9000, "2026-03-11")] }), HOY);
    expect(s.find((x) => x.ref === "harina")!.packs).toBe(3); // solo sirve para el primer día
  });
  it("descuenta lo que ya viene en camino", () => {
    const base = estado({ ventas });
    const p = aplicar(base, { t: "pedir", fecha: HOY, proveedor: "A", lineas: [{ ref: "harina", packs: 3 }] });
    expect(sugerirCompras(p, HOY).some((x) => x.ref === "harina")).toBe(false);
  });
});

describe("números y muestra", () => {
  it("el CSV escapa comillas y no deja pasar fórmulas", () => {
    expect(csv([["a;b", '=1+1', 'di "sí"', 2.5]])).toBe(`\uFEFF"a;b";'=1+1;"di ""sí""";2,5`);
  });
  it("muestra las horas de la víspera", () => expect([hora(-30), hora(0), hora(785)]).toEqual(["11:30 p. m.", "12:00 a. m.", "1:05 p. m."]));
  it("la panadería de muestra cuadra", () => {
    const e = crearMuestra(HOY);
    expect(crearMuestra(HOY)).toEqual(e);
    expect(e.lotes.every((l) => l.cant > 0 && l.costo > 0)).toBe(true);
    const r = resumen(e, sumarDias(HOY, -28), HOY);
    const p = porProducto(e, sumarDias(HOY, -28), HOY);
    expect(p.reduce((s, x) => s + x.venta, 0)).toBeCloseTo(r.venta);
    expect(r.ganancia / r.venta).toBeGreaterThan(0.3);
    expect(r.merma / r.venta).toBeLessThan(0.08);
  }, 20000);
});
