import type { Estado, Venta } from "./tipos";

export interface Resumen {
  venta: number;
  costo: number;
  merma: number;
  ganancia: number;
  tickets: number;
}

/** Números de un rango de fechas, ambos extremos incluidos. */
export function resumen(e: Pick<Estado, "ventas" | "movimientos">, desde: string, hasta: string): Resumen {
  let venta = 0;
  let costo = 0;
  let tickets = 0;
  for (const v of e.ventas) {
    if (v.fecha < desde || v.fecha > hasta) continue;
    tickets++;
    for (const l of v.lineas) {
      venta += l.cant * l.precio;
      costo += l.cant * l.costo;
    }
  }
  const merma = e.movimientos.reduce((s, m) => s + (m.tipo === "merma" && m.fecha >= desde && m.fecha <= hasta ? m.valor : 0), 0);
  return { venta, costo, merma, ganancia: venta - costo - merma, tickets };
}

export function porProducto(e: Pick<Estado, "ventas" | "movimientos" | "recetas">, desde: string, hasta: string) {
  return e.recetas
    .filter((r) => !r.base)
    .map((r) => {
      let cant = 0;
      let venta = 0;
      let costo = 0;
      for (const v of e.ventas) {
        if (v.fecha < desde || v.fecha > hasta) continue;
        for (const l of v.lineas) {
          if (l.ref !== r.id) continue;
          cant += l.cant;
          venta += l.cant * l.precio;
          costo += l.cant * l.costo;
        }
      }
      const merma = e.movimientos.reduce((s, m) => s + (m.tipo === "merma" && m.ref === r.id && m.fecha >= desde && m.fecha <= hasta ? m.valor : 0), 0);
      return { ref: r.id, cant, venta, costo, merma, ganancia: venta - costo - merma };
    })
    .sort((a, b) => b.ganancia - a.ganancia);
}

/** Lo cobrado en un día con cada medio de pago. Se suma en céntimos para que la caja cuadre exacta. */
export function caja(e: Pick<Estado, "ventas">, fecha: string): Record<Venta["pago"] | "total", number> {
  const c = { efectivo: 0, yape: 0, tarjeta: 0, total: 0 };
  for (const v of e.ventas) {
    if (v.fecha !== fecha) continue;
    const n = v.lineas.reduce((s, l) => s + Math.round(l.cant * l.precio * 100), 0);
    c[v.pago] += n;
    c.total += n;
  }
  return { efectivo: c.efectivo / 100, yape: c.yape / 100, tarjeta: c.tarjeta / 100, total: c.total / 100 };
}

/** CSV con punto y coma y BOM, que Excel en español abre bien con doble clic. */
export function csv(filas: (string | number)[][]): string {
  const celda = (c: string | number) => {
    const s = typeof c === "number" ? String(Math.round(c * 100) / 100).replace(".", ",") : c;
    // Un texto que empieza con = + - @ se ejecutaría como fórmula al abrirlo.
    const seguro = typeof c === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[;"\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
  };
  return `\uFEFF${filas.map((f) => f.map(celda).join(";")).join("\r\n")}`;
}
