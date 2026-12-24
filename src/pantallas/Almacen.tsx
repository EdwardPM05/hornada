import { useMemo, useState } from "react";
import { stock } from "../motor/almacen";
import { consumoPrevisto, diasDeStock } from "../motor/compras";
import { diasEntre, fechaCorta } from "../motor/fechas";
import { insumo, nombre } from "../motor/recetas";
import type { Motivo } from "../motor/tipos";
import { hacer, HOY, useEstado } from "../tienda";
import { medida, soles, Ventana } from "../ui";

const MOTIVOS: Motivo[] = ["vencido", "roto", "consumo interno", "conteo"];
const HORIZONTE = 14;

export function Almacen() {
  const e = useEstado();
  const [busca, setBusca] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const consumo = useMemo(() => consumoPrevisto(e, HOY, HORIZONTE), [e]);
  const valor = e.lotes.reduce((s, l) => s + (insumo(e, l.ref) ? l.cant * l.costo : 0), 0);
  const filas = e.insumos
    .filter((i) => i.nombre.toLowerCase().includes(busca.toLowerCase()))
    .map((i) => {
      const lotes = e.lotes.filter((l) => l.ref === i.id).sort((a, b) => a.vence.localeCompare(b.vence));
      return { i, lotes, hay: stock(e.lotes, i.id, HOY), dias: diasDeStock(e, HOY, i.id, consumo) };
    })
    .sort((a, b) => a.dias - b.dias);

  return (
    <>
      <header className="cabeza">
        <h1>Almacén</h1>
        <p>
          Hay <b>{soles(valor)}</b> en insumos
        </p>
        <label className="buscar">
          Buscar insumo
          <input type="search" value={busca} onChange={(ev) => setBusca(ev.target.value)} />
        </label>
      </header>
      <table className="almacen">
        <thead>
          <tr>
            <th>Insumo</th>
            <th className="num">Hay</th>
            <th>Alcanza para</th>
            <th>Lotes por vencimiento</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(({ i, lotes, hay, dias }) => (
            <tr key={i.id}>
              <th scope="row">{i.nombre}</th>
              <td className="num">{medida(hay, i.unidad)}</td>
              <td>
                <span className={`dias${dias <= i.demora ? " mal" : ""}`}>
                  <i style={{ width: `${(dias / HORIZONTE) * 100}%` }} />
                </span>
                {dias >= HORIZONTE ? "más de 2 semanas" : dias === 1 ? "1 día" : `${dias} días`}
              </td>
              <td className="lotes">
                {lotes.map((l) => {
                  const q = diasEntre(HOY, l.vence);
                  return (
                    <button type="button" key={l.id} className={q < 0 ? "vencido" : q <= 3 ? "pronto" : ""} onClick={() => setAbierto(l.id)} aria-label={`Lote de ${i.nombre}, vence ${fechaCorta(l.vence)}`}>
                      <b>{medida(l.cant, i.unidad)}</b> {q < 0 ? "vencido" : fechaCorta(l.vence)}
                    </button>
                  );
                })}
                {!lotes.length && <span className="nota">Sin stock</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!filas.length && <p className="nota">No hay insumos con ese nombre.</p>}
      {abierto && e.lotes.some((l) => l.id === abierto) && <Retirar id={abierto} cerrar={() => setAbierto(null)} />}
    </>
  );
}

function Retirar({ id, cerrar }: { id: string; cerrar: () => void }) {
  const e = useEstado();
  const l = e.lotes.find((x) => x.id === id)!;
  const i = insumo(e, l.ref)!;
  const [cant, setCant] = useState(String(Math.round(l.cant)));
  const [motivo, setMotivo] = useState<Motivo>(l.vence < HOY ? "vencido" : "roto");
  const n = Math.min(Number(cant), l.cant);
  return (
    <Ventana titulo={`Lote de ${nombre(e, l.ref).toLowerCase()}`} cerrar={cerrar}>
      <p>
        Entró el {fechaCorta(l.entra)}, vence el {fechaCorta(l.vence)}. Quedan {medida(l.cant, i.unidad)}, que costaron {soles(l.cant * l.costo)}.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (hacer({ t: "merma", fecha: HOY, lote: id, cant: n, motivo }, `Retiraste ${medida(n, i.unidad)} de ${i.nombre.toLowerCase()}.`)) cerrar();
        }}
      >
        <label>
          Cantidad a retirar ({i.unidad === "u" ? "unidades" : i.unidad})
          <input inputMode="numeric" value={cant} onChange={(ev) => setCant(ev.target.value.replace(/\D/g, ""))} />
        </label>
        <fieldset className="opciones pares">
          <legend>Motivo</legend>
          {MOTIVOS.map((m) => (
            <label key={m}>
              <input type="radio" name="motivo" checked={motivo === m} onChange={() => setMotivo(m)} /> {m.replace(/^./, (c) => c.toUpperCase())}
            </label>
          ))}
        </fieldset>
        <button className="fuerte grande" disabled={!(n > 0)}>
          Retirar {n > 0 ? soles(n * l.costo) : ""}
        </button>
      </form>
    </Ventana>
  );
}
