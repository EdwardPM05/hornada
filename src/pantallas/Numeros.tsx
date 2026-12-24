import { useMemo, useState } from "react";
import { diaSemana, fechaCorta, sumarDias } from "../motor/fechas";
import { caja, csv, porProducto, resumen } from "../motor/numeros";
import { nombre } from "../motor/recetas";
import { descargar, HOY, useEstado } from "../tienda";
import { medida, pct, soles } from "../ui";

export function Numeros() {
  const e = useEstado();
  const [n, setN] = useState(28);
  const [dia, setDia] = useState<number | null>(null);
  const desde = sumarDias(HOY, -n);
  const ayer = sumarDias(HOY, -1);
  const dias = useMemo(() => Array.from({ length: n }, (_, i) => ({ f: sumarDias(desde, i), ...resumen(e, sumarDias(desde, i), sumarDias(desde, i)) })), [e, n, desde]);
  const r = resumen(e, desde, ayer);
  const previo = resumen(e, sumarDias(desde, -7), sumarDias(desde, -1));
  const prod = porProducto(e, desde, ayer);
  const tope = Math.max(...dias.map((d) => d.venta), 1);
  const topeP = Math.max(...prod.map((p) => p.venta), 1);
  const ver = dias[dia ?? n - 1]!;
  const bajar = () => {
    descargar(`hornada-${desde}-${ayer}.csv`, csv([["Producto", "Unidades", "Venta", "Costo", "Merma", "Ganancia"], ...prod.map((p) => [nombre(e, p.ref), p.cant, p.venta, p.costo, p.merma, p.ganancia])]), "text/csv");
  };
  return (
    <>
      <header className="cabeza">
        <h1>Números</h1>
        <div className="opciones" role="group" aria-label="Periodo">
          {[7, 28].map((x) => (
            <label key={x}>
              <input type="radio" name="n" checked={n === x} onChange={() => (setN(x), setDia(null))} /> {x === 7 ? "Última semana" : "Últimas 4 semanas"}
            </label>
          ))}
        </div>
        <p>
          De <b>{soles(r.venta, 0)}</b> vendidos, <b>{soles(r.costo, 0)}</b> se fueron en insumos y <b>{soles(r.merma, 0)}</b> en merma. Quedan <b>{soles(r.ganancia, 0)}</b>.
          {n === 7 && previo.venta > 0 && ` La venta ${r.venta >= previo.venta ? "subió" : "bajó"} ${pct(Math.abs(r.venta / previo.venta - 1))} frente a la semana anterior.`}
        </p>
      </header>
      <Cierre />
      <section>
        <h2>Venta por día</h2>
        <p className="lectura" aria-live="polite">
          <b>{fechaCorta(ver.f)}</b> {soles(ver.venta)} en {ver.tickets} ventas, quedan {soles(ver.ganancia)}
        </p>
        <div className="barras" onMouseLeave={() => setDia(null)}>
          {dias.map((d, i) => (
            <button type="button" key={d.f} className={[0, 6].includes(diaSemana(d.f)) ? "finde" : ""} onMouseEnter={() => setDia(i)} onFocus={() => setDia(i)} aria-label={`${fechaCorta(d.f)}: ${soles(d.venta)}`}>
              <i style={{ height: `${(d.venta / tope) * 100}%` }} />
              {(n === 7 || i % 7 === 0) && <small>{fechaCorta(d.f)}</small>}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>Por producto</h2>
        <div className="desliza">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Unidades</th>
                <th className="num">Venta</th>
                <th aria-hidden="true" className="leyenda">
                  <i className="gana" /> Queda <i className="gasto" /> Insumos y merma
                </th>
                <th className="num">Merma</th>
                <th className="num">Queda</th>
              </tr>
            </thead>
            <tbody>
              {prod.map((p) => (
                <tr key={p.ref}>
                  <th scope="row">{nombre(e, p.ref)}</th>
                  <td className="num">{medida(p.cant)}</td>
                  <td className="num">{soles(p.venta, 0)}</td>
                  <td className="partes" aria-hidden="true">
                    <i className="gana" style={{ width: `${(Math.max(0, p.ganancia) / topeP) * 100}%` }} />
                    <i className="gasto" style={{ width: `${((p.costo + p.merma) / topeP) * 100}%` }} />
                  </td>
                  <td className="num">{soles(p.merma, 0)}</td>
                  <td className="num">
                    <b>{soles(p.ganancia, 0)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={bajar}>
          Descargar para Excel
        </button>
      </section>
    </>
  );
}

/** Cuadre de la caja de hoy: lo que debería haber en el cajón contra lo que se contó. */
function Cierre() {
  const c = caja(useEstado(), HOY);
  const [sencillo, setSencillo] = useState("50");
  const [contado, setContado] = useState("");
  const debe = c.efectivo + Number(sencillo);
  const dif = Math.round((Number(contado) - debe) * 100) / 100;
  const solo = (t: string) => t.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 9);
  return (
    <section className="cierre">
      <h2>Caja de hoy</h2>
      <dl>
        {([["Efectivo", c.efectivo], ["Yape", c.yape], ["Tarjeta", c.tarjeta], ["Total", c.total]] as const).map(([n, v]) => (
          <div key={n}>
            <dt>{n}</dt>
            <dd>{soles(v)}</dd>
          </div>
        ))}
      </dl>
      <div className="contar">
        <label>
          Sencillo con que abriste
          <input inputMode="decimal" value={sencillo} onChange={(ev) => setSencillo(solo(ev.target.value))} />
        </label>
        <label>
          Efectivo contado
          <input inputMode="decimal" value={contado} onChange={(ev) => setContado(solo(ev.target.value))} />
        </label>
        <p aria-live="polite" className={contado && dif < 0 ? "mal" : ""}>
          {contado ? (dif === 0 ? "La caja cuadra." : dif > 0 ? `Sobran ${soles(dif)}.` : `Faltan ${soles(-dif)}.`) : `En el cajón debe haber ${soles(debe)}.`}
        </p>
      </div>
    </section>
  );
}
