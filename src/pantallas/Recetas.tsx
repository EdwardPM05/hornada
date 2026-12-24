import { useState } from "react";
import { costoInsumo, costoReceta, insumo, nombre, porcentajes, precioPara, receta } from "../motor/recetas";
import type { Receta } from "../motor/tipos";
import { hacer, useEstado } from "../tienda";
import { Credito, Foto, medida, pct, soles } from "../ui";

export function Recetas() {
  const e = useEstado();
  const [id, setId] = useState("francés");
  const r = receta(e, id)!;
  return (
    <>
      <header className="cabeza">
        <h1>Recetas</h1>
      </header>
      <div className="recetas">
        <ul className="indice">
          {e.recetas.map((x) => {
            const c = costoReceta(e, x.id);
            const m = x.base ? null : (x.precio - c) / x.precio;
            return (
              <li key={x.id}>
                <button type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)}>
                  <Foto id={x.id} />
                  <span>{x.nombre}</span>
                  <small className={m !== null && m < 0.4 ? "mal" : ""}>{m === null ? "Base" : `Margen ${pct(m)}`}</small>
                </button>
              </li>
            );
          })}
        </ul>
        <Editor key={`${id}-${r.precio}`} r={r} />
      </div>
    </>
  );
}

function Editor({ r }: { r: Receta }) {
  const e = useEstado();
  const [b, setB] = useState(r);
  const [escala, setEscala] = useState(r.rinde);
  const previa = { ...e, recetas: e.recetas.map((x) => (x.id === b.id ? b : x)) };
  const costo = b.rinde > 0 ? costoReceta(previa, b.id) : 0;
  const margen = b.precio > 0 ? (b.precio - costo) / b.precio : 0;
  const cambio = JSON.stringify(b) !== JSON.stringify(r);
  const f = b.rinde > 0 ? escala / b.rinde : 0;
  return (
    <section className="editor">
      {!b.base && (
        <div className="muestrario">
          <Foto id={b.id} />
          <div className="cartel">
            <span>{b.nombre}</span>
            <strong>{b.precio.toFixed(2)}</strong>
          </div>
        </div>
      )}
      {!b.base && <Credito id={b.id} />}
      <h2>{b.nombre}</h2>
      <div className="desliza">
      <table>
        <thead>
          <tr>
            <th>Ingrediente</th>
            <th className="num">% panadero</th>
            <th className="num">Receta</th>
            <th className="num">
              <label>
                Para{" "}
                <input className="chico" inputMode="numeric" value={escala} onChange={(ev) => setEscala(Number(ev.target.value.replace(/\D/g, "")))} aria-label={b.base ? "Gramos a preparar" : "Unidades a preparar"} />
              </label>
            </th>
            <th className="num">Costo</th>
          </tr>
        </thead>
        <tbody>
          {porcentajes(previa, b).map((l, k) => {
            const i = insumo(e, l.ref);
            const unit = i ? costoInsumo(e, l.ref) : costoReceta(e, l.ref);
            return (
              <tr key={l.ref}>
                <th scope="row">{nombre(e, l.ref)}</th>
                <td className="num">{l.pct === null ? "" : `${l.pct.toFixed(l.pct < 10 ? 1 : 0)} %`}</td>
                <td className="num">
                  <input
                    className="chico"
                    inputMode="decimal"
                    value={l.cant}
                    aria-label={`${nombre(e, l.ref)}, cantidad`}
                    onChange={(ev) => setB({ ...b, lineas: b.lineas.map((x, j) => (j === k ? { ...x, cant: Number(ev.target.value.replace(/[^\d.]/g, "")) } : x)) })}
                  />{" "}
                  {i?.unidad ?? "g"}
                </td>
                <td className="num">{medida(l.cant * f, i?.unidad ?? "g")}</td>
                <td className="num">{soles(l.cant * f * unit)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      {!b.base && (
        <div className="precio">
          <div>
            <label>
              Precio de venta
              <input type="number" step="0.1" min="0" value={b.precio} onChange={(ev) => setB({ ...b, precio: Math.max(0, Number(ev.target.value)) })} />
            </label>
            <p>
              Cada unidad cuesta <b>{soles(costo)}</b> en insumos y deja <b className={margen < 0.4 ? "mal" : ""}>{pct(margen)}</b>.
            </p>
            {[0.5, 0.6, 0.7].map((m) => (
              <button type="button" key={m} onClick={() => setB({ ...b, precio: precioPara(costo, m) })}>
                {pct(m)}: {soles(precioPara(costo, m))}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="acciones">
        <button type="button" className="fuerte" disabled={!cambio} onClick={() => hacer({ t: "receta", receta: b }, `${b.nombre}: receta guardada.`)}>
          Guardar cambios
        </button>
        {cambio && (
          <button type="button" onClick={() => setB(r)}>
            Descartar
          </button>
        )}
      </p>
    </section>
  );
}
