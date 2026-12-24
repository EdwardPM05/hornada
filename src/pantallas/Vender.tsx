import { useState } from "react";
import { stock } from "../motor/almacen";
import { hora } from "../motor/fechas";
import { receta } from "../motor/recetas";
import type { Venta } from "../motor/tipos";
import { hacer, HOY, useEstado } from "../tienda";
import { Cantidad, Foto, Icono, soles } from "../ui";

const PAGOS: [Venta["pago"], string][] = [["efectivo", "Efectivo"], ["yape", "Yape"], ["tarjeta", "Tarjeta"]];

export function Vender() {
  const e = useEstado();
  const [ticket, setTicket] = useState<Record<string, number>>({});
  const [pago, setPago] = useState<Venta["pago"]>("efectivo");
  const [recibe, setRecibe] = useState("");
  const lineas = Object.entries(ticket).filter(([, c]) => c > 0);
  const total = lineas.reduce((s, [ref, c]) => s + c * receta(e, ref)!.precio, 0);
  const poner = (ref: string, c: number) => setTicket((t) => ({ ...t, [ref]: Math.min(c, stock(e.lotes, ref, HOY)) }));
  // Suma sobre el valor más reciente: dos toques seguidos cuentan como dos.
  const agregar = (ref: string) => setTicket((t) => ({ ...t, [ref]: Math.min((t[ref] ?? 0) + 1, stock(e.lotes, ref, HOY)) }));
  const vuelto = Number(recibe) - total;
  const cobrar = () => {
    const d = new Date();
    const ok = hacer({ t: "vender", fecha: HOY, hora: d.getHours() * 60 + d.getMinutes(), pago, lineas: lineas.map(([ref, cant]) => ({ ref, cant })) }, `Venta de ${soles(total)} guardada.`);
    if (!ok) return;
    setTicket({});
    setRecibe("");
  };
  const billetes = [10, 20, 50, 100].filter((b) => b >= total).slice(0, 3);
  const ultimas = e.ventas.filter((v) => v.fecha === HOY).slice(-5).reverse();

  return (
    <div className="caja">
      <section>
        <h1>Vender</h1>
        <ul className="carteles">
          {e.recetas.filter((r) => !r.base).map((r) => {
            const queda = stock(e.lotes, r.id, HOY) - (ticket[r.id] ?? 0);
            return (
              <li key={r.id}>
                <button type="button" onClick={() => agregar(r.id)} disabled={queda <= 0}>
                  <Foto id={r.id} />
                  {(ticket[r.id] ?? 0) > 0 && <em aria-label={`${ticket[r.id]} en el ticket`}>{ticket[r.id]}</em>}
                  <span className="precio-pan">
                    {r.nombre}
                    <strong>{r.precio.toFixed(2)}</strong>
                    <small>{queda > 0 ? `Quedan ${queda}` : "Agotado"}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {lineas.length > 0 && (
        <button type="button" className="fuerte ir-ticket" onClick={() => document.getElementById("ticket")?.scrollIntoView({ behavior: "smooth" })}>
          Ver ticket, {soles(total)}
        </button>
      )}
      <section className="ticket" id="ticket" aria-label="Ticket">
        <h2>Ticket</h2>
        {lineas.length === 0 ? (
          <p className="nota">Sin productos</p>
        ) : (
          <ul>
            {lineas.map(([ref, c]) => {
              const r = receta(e, ref)!;
              return (
                <li key={ref}>
                  <span>{r.nombre}</span>
                  <Cantidad valor={c} cambiar={(n) => poner(ref, n)} max={stock(e.lotes, ref, HOY)} rotulo={r.nombre} />
                  <b>{soles(c * r.precio)}</b>
                </li>
              );
            })}
          </ul>
        )}
        <p className="total">
          <span>Total</span>
          <strong>{soles(total)}</strong>
        </p>
        <fieldset className="opciones">
          <legend>Pago</legend>
          {PAGOS.map(([k, n]) => (
            <label key={k}>
              <input type="radio" name="pago" checked={pago === k} onChange={() => setPago(k)} />
              {n}
            </label>
          ))}
        </fieldset>
        {pago === "efectivo" && total > 0 && (
          <div className="efectivo">
            <label>
              Recibes
              <input inputMode="decimal" value={recibe} onChange={(ev) => setRecibe(ev.target.value.replace(/[^\d.]/g, ""))} />
            </label>
            {billetes.map((b) => (
              <button type="button" key={b} onClick={() => setRecibe(String(b))}>
                {b}
              </button>
            ))}
            {recibe && <p>{vuelto >= -0.001 ? <>Vuelto: <b>{soles(Math.max(0, vuelto))}</b></> : `Faltan ${soles(-vuelto)}`}</p>}
          </div>
        )}
        <button type="button" className="fuerte grande" disabled={!lineas.length || (pago === "efectivo" && recibe !== "" && vuelto < -0.001)} onClick={cobrar}>
          Cobrar
        </button>
        {ultimas.length > 0 && (
          <>
            <h3>Últimas ventas</h3>
            <ul className="ultimas">
              {ultimas.map((v) => (
                <li key={v.id}>
                  <span>{hora(v.hora)}</span>
                  <span>{v.lineas.reduce((s, l) => s + l.cant, 0)} unidades</span>
                  <b>{soles(v.lineas.reduce((s, l) => s + l.cant * l.precio, 0))}</b>
                  <button type="button" className="redondo" onClick={() => hacer({ t: "anular", fecha: HOY, venta: v.id }, `Venta de las ${hora(v.hora)} anulada: los panes volvieron a la vitrina.`)} aria-label={`Anular la venta de las ${hora(v.hora)}`}>
                    <Icono n="cerrar" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
