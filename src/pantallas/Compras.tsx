import { useState } from "react";
import { sugerirCompras } from "../motor/compras";
import { diasEntre, fechaCorta, fechaLarga } from "../motor/fechas";
import { insumo, nombre } from "../motor/recetas";
import { hacer, HOY, useEstado } from "../tienda";
import { Cantidad, medida, soles } from "../ui";

export function Compras() {
  const e = useEstado();
  const [dias, setDias] = useState(5);
  const [cambios, setCambios] = useState<Record<string, number>>({});
  const sug = sugerirCompras(e, HOY, dias);
  const proveedores = [...new Set(sug.map((s) => s.proveedor))];
  const camino = e.pedidos.filter((p) => p.estado === "camino");
  const packs = (ref: string, n: number) => cambios[ref] ?? n;
  return (
    <>
      <header className="cabeza">
        <h1>Compras</h1>
        <label className="rango">
          Cubrir {dias} días después de que llegue
          <input type="range" min="2" max="14" value={dias} onChange={(ev) => (setDias(Number(ev.target.value)), setCambios({}))} />
        </label>
      </header>
      {camino.length > 0 && (
        <section>
          <h2>En camino</h2>
          <ul className="camino">
            {camino.map((p) => (
              <li key={p.id}>
                <div>
                  <b>{p.proveedor}</b>
                  <p>{p.lineas.map((l) => `${nombre(e, l.ref)}: ${medida(l.packs * insumo(e, l.ref)!.pack.cant, insumo(e, l.ref)!.unidad)}`).join(" · ")}</p>
                  <small>{p.llega <= HOY ? "Llega hoy" : `Llega el ${fechaLarga(p.llega)}`}</small>
                </div>
                <button type="button" className="fuerte" onClick={() => hacer({ t: "recibir", fecha: HOY, pedido: p.id }, `Pedido de ${p.proveedor} ingresado al almacén.`)}>
                  Ya llegó
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Qué pedir</h2>
        {!sug.length && <p>Con lo que hay y lo que viene en camino alcanza. No hace falta comprar.</p>}
        <div className="pedidos">
          {proveedores.map((p) => {
            const items = sug.filter((s) => s.proveedor === p);
            const total = items.reduce((s, x) => s + packs(x.ref, x.packs) * insumo(e, x.ref)!.pack.precio, 0);
            const lineas = items.map((x) => ({ ref: x.ref, packs: packs(x.ref, x.packs) })).filter((l) => l.packs > 0);
            return (
              <article key={p}>
                <h3>{p}</h3>
                <ul>
                  {items.map((s) => {
                    const i = insumo(e, s.ref)!;
                    const q = s.seAcaba ? diasEntre(HOY, s.seAcaba) : 99;
                    return (
                      <li key={s.ref}>
                        <span>
                          <b>{i.nombre}</b>
                          <small className={q <= i.demora ? "mal" : ""}>{q <= i.demora ? `Se acaba el ${fechaCorta(s.seAcaba!)}, antes de que llegue` : `Alcanza hasta el ${fechaCorta(s.seAcaba!)}`}</small>
                        </span>
                        <Cantidad valor={packs(s.ref, s.packs)} cambiar={(n) => setCambios({ ...cambios, [s.ref]: n })} max={99} rotulo={`${i.nombre}, presentaciones`} />
                        <small>× {medida(i.pack.cant, i.unidad)}</small>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" className="fuerte" disabled={!lineas.length} onClick={() => hacer({ t: "pedir", fecha: HOY, proveedor: p, lineas }, `Pedido a ${p} registrado.`) && setCambios({})}>
                  Pedir por {soles(total)}
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
