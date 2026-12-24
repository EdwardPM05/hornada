import { describe, expect, it } from "vitest";
import { aplicar, Rechazo } from "../src/motor/acciones";
import { stock } from "../src/motor/almacen";
import { leerEstado } from "../src/motor/guardado";
import { crearMuestra } from "../src/motor/muestra";
import { caja, resumen } from "../src/motor/numeros";
import type { Estado } from "../src/motor/tipos";

const HOY = "2026-03-10";
const e = crearMuestra(HOY);
const copia = () => JSON.parse(JSON.stringify(e)) as Estado;

describe("lo guardado", () => {
  it("una copia sana vuelve idéntica", () => expect(leerEstado(copia())).toEqual(e));
  const roto: [string, (x: any) => void][] = [
    ["una cantidad que no es número", (x) => (x.lotes[0].cant = "12")],
    ["un infinito disfrazado", (x) => (x.lotes[0].costo = 1e300)],
    ["un lote de algo que no existe", (x) => (x.lotes[0].ref = "nada")],
    ["una fecha imposible", (x) => (x.ventas[0].fecha = "2026-02-41")],
    ["un medio de pago inventado", (x) => (x.ventas[0].pago = "fiado")],
    ["una receta que se contiene a sí misma", (x) => x.recetas[0].lineas.push({ ref: x.recetas[0].id, cant: 1 })],
    ["dos ventas con el mismo número", (x) => (x.ventas[1].id = x.ventas[0].id)],
    ["cero hornos", (x) => (x.hornos = 0)],
    ["sin recetas", (x) => delete x.recetas],
  ];
  for (const [que, romper] of roto)
    it(`rechaza ${que}`, () => {
      const x = copia();
      romper(x);
      expect(leerEstado(x)).toBeNull();
    });
  it("rechaza lo que ni siquiera es un estado", () => {
    for (const x of [null, 3, "hola", [], {}]) expect(leerEstado(x)).toBeNull();
  });
});

describe("anular una venta", () => {
  const v = e.ventas.filter((x) => x.fecha === HOY)[0]!;
  it("devuelve los panes a la vitrina y saca el dinero de la caja", () => {
    const d = aplicar(e, { t: "anular", fecha: HOY, venta: v.id });
    const monto = v.lineas.reduce((s, l) => s + l.cant * l.precio, 0);
    for (const l of v.lineas) expect(stock(d.lotes, l.ref, HOY)).toBeCloseTo(stock(e.lotes, l.ref, HOY) + l.cant);
    expect(caja(d, HOY)[v.pago]).toBeCloseTo(caja(e, HOY)[v.pago] - monto);
    expect(resumen(d, HOY, HOY).tickets).toBe(resumen(e, HOY, HOY).tickets - 1);
    expect(leerEstado(JSON.parse(JSON.stringify(d)))).not.toBeNull();
    expect(() => aplicar(d, { t: "anular", fecha: HOY, venta: v.id })).toThrow(Rechazo);
  });
  it("no toca ventas de días cerrados", () => expect(() => aplicar(e, { t: "anular", fecha: HOY, venta: e.ventas[0]!.id })).toThrow(/hoy/));
});

it("la caja suma lo mismo que las ventas, sin céntimos perdidos", () => {
  const c = caja(e, HOY);
  expect(c.total).toBeCloseTo(resumen(e, HOY, HOY).venta, 6);
  expect(Math.round((c.efectivo + c.yape + c.tarjeta) * 100)).toBe(Math.round(c.total * 100));
});
