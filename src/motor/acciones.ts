import { sacar, stock } from "./almacen";
import { sumarDias } from "./fechas";
import { explotar, insumo, nombre, receta } from "./recetas";
import type { Estado, Lote, Motivo, Movimiento, Receta, Venta } from "./tipos";

export type Accion =
  | { t: "planear"; fecha: string; ref: string; cant: number }
  | { t: "hornear"; fecha: string; ref: string; cant: number }
  | { t: "vender"; fecha: string; hora: number; pago: Venta["pago"]; lineas: { ref: string; cant: number }[] }
  | { t: "anular"; fecha: string; venta: string }
  | { t: "merma"; fecha: string; lote: string; cant: number; motivo: Motivo }
  | { t: "pedir"; fecha: string; proveedor: string; lineas: { ref: string; packs: number }[] }
  | { t: "recibir"; fecha: string; pedido: string }
  | { t: "receta"; receta: Receta };

/** Error con un mensaje que se puede mostrar tal cual a quien usa el sistema. */
export class Rechazo extends Error {}

const entero = (n: number) => Number.isInteger(n) && n > 0 && n <= 1e6;

/** Todo cambio pasa por aquí: recibe el estado y devuelve otro, o rechaza sin tocar nada. */
export function aplicar(e: Estado, a: Accion): Estado {
  let n = e.correlativo;
  const id = (p: string) => `${p}${++n}`;
  switch (a.t) {
    case "planear": {
      if (a.cant !== 0 && !entero(a.cant)) throw new Rechazo("La cantidad a hornear debe ser un número entero.");
      return { ...e, planes: { ...e.planes, [a.fecha]: { ...e.planes[a.fecha], [a.ref]: a.cant } } };
    }

    case "hornear": {
      const r = receta(e, a.ref);
      if (!r || r.base) throw new Rechazo("Esa receta no se hornea para vender.");
      if (!entero(a.cant)) throw new Rechazo("Indica cuántas unidades salieron.");
      const usa = explotar(e, { [a.ref]: a.cant });
      const faltan = [...usa].filter(([ref, c]) => stock(e.lotes, ref, a.fecha) + 1e-6 < c).map(([ref]) => nombre(e, ref));
      if (faltan.length) throw new Rechazo(`No alcanza: ${faltan.join(", ")}.`);
      let lotes = e.lotes;
      let costo = 0;
      const movs: Movimiento[] = [];
      for (const [ref, c] of usa) {
        const s = sacar(lotes, ref, c, a.fecha);
        lotes = s.lotes;
        costo += s.costo;
        movs.push({ id: id("m"), fecha: a.fecha, tipo: "consumo", ref, cant: -c, valor: s.costo, nota: r.nombre });
      }
      const nuevo: Lote = { id: id("h"), ref: a.ref, cant: a.cant, costo: costo / a.cant, entra: a.fecha, vence: sumarDias(a.fecha, r.vida) };
      movs.push({ id: id("m"), fecha: a.fecha, tipo: "produccion", ref: a.ref, cant: a.cant, valor: costo });
      return { ...e, lotes: [...lotes, nuevo], movimientos: [...e.movimientos, ...movs], correlativo: n };
    }

    case "vender": {
      if (!a.lineas.length) throw new Rechazo("El ticket está vacío.");
      if (!Number.isInteger(a.hora) || a.hora < 0 || a.hora >= 1440) throw new Rechazo("La hora de la venta no es válida.");
      let lotes = e.lotes;
      const lineas = a.lineas.map(({ ref, cant }) => {
        const r = receta(e, ref);
        if (!r || r.base || !entero(cant)) throw new Rechazo("Hay una línea que no es válida.");
        const s = sacar(lotes, ref, cant, a.fecha);
        if (s.falta) throw new Rechazo(`Solo quedan ${cant - s.falta} de ${r.nombre}.`);
        lotes = s.lotes;
        return { ref, cant, precio: r.precio, costo: s.costo / cant };
      });
      const v: Venta = { id: id("v"), fecha: a.fecha, hora: a.hora, pago: a.pago, lineas };
      return { ...e, lotes, ventas: [...e.ventas, v], correlativo: n };
    }

    case "anular": {
      const v = e.ventas.find((x) => x.id === a.venta);
      if (!v) throw new Rechazo("Esa venta ya no existe.");
      if (v.fecha !== a.fecha) throw new Rechazo("Solo se anulan ventas de hoy: las de otros días ya cerraron caja.");
      // Lo devuelto vuelve a la vitrina, pero solo para venderse hoy: no se sabe de qué lote salió.
      const vuelven: Lote[] = v.lineas.map((l) => ({ id: id("h"), ref: l.ref, cant: l.cant, costo: l.costo, entra: a.fecha, vence: a.fecha }));
      const movs: Movimiento[] = v.lineas.map((l) => ({ id: id("m"), fecha: a.fecha, tipo: "devolucion", ref: l.ref, cant: l.cant, valor: l.cant * l.costo, nota: `Venta anulada ${v.id}` }));
      return { ...e, ventas: e.ventas.filter((x) => x !== v), lotes: [...e.lotes, ...vuelven], movimientos: [...e.movimientos, ...movs], correlativo: n };
    }

    case "merma": {
      const l = e.lotes.find((x) => x.id === a.lote);
      if (!l) throw new Rechazo("Ese lote ya no existe.");
      if (!(a.cant > 0) || a.cant > l.cant + 1e-6) throw new Rechazo("No puedes retirar más de lo que hay en el lote.");
      const m: Movimiento = { id: id("m"), fecha: a.fecha, tipo: "merma", ref: l.ref, cant: -a.cant, valor: a.cant * l.costo, nota: a.motivo };
      return {
        ...e,
        lotes: e.lotes.map((x) => (x.id === a.lote ? { ...x, cant: x.cant - a.cant } : x)).filter((x) => x.cant > 1e-6),
        movimientos: [...e.movimientos, m],
        correlativo: n,
      };
    }

    case "pedir": {
      if (!a.lineas.length || a.lineas.some((l) => !entero(l.packs))) throw new Rechazo("El pedido no tiene cantidades válidas.");
      const demora = Math.max(...a.lineas.map((l) => insumo(e, l.ref)?.demora ?? 0));
      return {
        ...e,
        pedidos: [...e.pedidos, { id: id("p"), proveedor: a.proveedor, fecha: a.fecha, llega: sumarDias(a.fecha, demora), estado: "camino", lineas: a.lineas }],
        correlativo: n,
      };
    }

    case "recibir": {
      const p = e.pedidos.find((x) => x.id === a.pedido);
      if (!p || p.estado !== "camino") throw new Rechazo("Ese pedido ya fue recibido.");
      const lotes: Lote[] = [];
      const movs: Movimiento[] = [];
      for (const l of p.lineas) {
        const i = insumo(e, l.ref)!;
        const cant = l.packs * i.pack.cant;
        lotes.push({ id: id("l"), ref: i.id, cant, costo: i.pack.precio / i.pack.cant, entra: a.fecha, vence: sumarDias(a.fecha, i.vida) });
        movs.push({ id: id("m"), fecha: a.fecha, tipo: "compra", ref: i.id, cant, valor: l.packs * i.pack.precio, nota: p.proveedor });
      }
      return {
        ...e,
        lotes: [...e.lotes, ...lotes],
        pedidos: e.pedidos.map((x) => (x.id === p.id ? { ...x, estado: "recibido" } : x)),
        movimientos: [...e.movimientos, ...movs],
        correlativo: n,
      };
    }

    case "receta": {
      const r = a.receta;
      if (!(r.rinde > 0) || !(r.precio >= 0 && r.precio <= 1e5) || r.lineas.some((l) => !(l.cant > 0 && l.cant <= 1e7))) throw new Rechazo("Revisa las cantidades: todas deben ser mayores que cero.");
      const recetas = e.recetas.map((x) => (x.id === r.id ? r : x));
      explotar({ ...e, recetas }, { [r.id]: 1 }); // falla si quedó un ciclo
      return { ...e, recetas };
    }
  }
}
