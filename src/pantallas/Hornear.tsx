import { useMemo, useState } from "react";
import { fechaLarga, hora, sumarDias } from "../motor/fechas";
import { programarHornos, requerimientos, sugerencia } from "../motor/produccion";
import { insumo, nombre, receta } from "../motor/recetas";
import { hacer, HOY, useEstado } from "../tienda";
import { Cantidad, medida } from "../ui";

export function Hornear() {
  const e = useEstado();
  const [manana, setManana] = useState(true);
  const fecha = manana ? sumarDias(HOY, 1) : HOY;
  const sugerido = useMemo(() => sugerencia(e, fecha), [e, fecha]);
  // Hoy ya se horneó el plan: lo de hoy es una hornada extra y empieza en cero.
  const [extra, setExtra] = useState<Record<string, number>>({});
  const plan: Record<string, number> = manana ? { ...sugerido, ...e.planes[fecha] } : extra;
  const hornos = programarHornos({ ...e, apertura: manana ? e.apertura : 1080 }, plan);
  const pide = requerimientos(e, plan, HOY);
  const faltan = pide.filter((p) => p.falta > 0);
  const desde = hornos.length ? Math.floor(Math.min(...hornos.map((h) => h.entra)) / 60) * 60 : 0;
  const hasta = manana ? e.apertura : 1080;
  const x = (m: number) => `${((m - desde) / (hasta - desde)) * 100}%`;
  const marcas = Array.from({ length: Math.floor((hasta - desde) / 60) + 1 }, (_, i) => desde + i * 60).filter((_, i, a) => a.length < 9 || i % 2 === 0);
  const poner = (ref: string, cant: number) => (manana ? hacer({ t: "planear", fecha, ref, cant }) : setExtra((p) => ({ ...p, [ref]: cant })));

  return (
    <>
      <header className="cabeza">
        <h1>Hornear</h1>
        <div className="opciones" role="group" aria-label="Día">
          <label>
            <input type="radio" name="dia" checked={manana} onChange={() => setManana(true)} /> Plan de mañana
          </label>
          <label>
            <input type="radio" name="dia" checked={!manana} onChange={() => setManana(false)} /> Hornada extra de hoy
          </label>
        </div>
        <p>
          {manana
            ? `Para el ${fechaLarga(fecha)}. La sugerencia sale de lo vendido los últimos cuatro ${fechaLarga(fecha).split(" ")[0]}, menos lo que sobra.`
            : "Si algo se está acabando, hornéalo ahora: se descuenta del almacén y pasa a la vitrina."}
        </p>
      </header>
      <div className="dos ancha-izq">
        <section>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                {manana && <th className="num">Sugerido</th>}
                <th className="num">Hornear</th>
                {!manana && <th />}
              </tr>
            </thead>
            <tbody>
              {e.recetas.filter((r) => !r.base).map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.nombre}</th>
                  {manana && (
                    <td className="num">
                      {plan[r.id] === sugerido[r.id] ? (
                        sugerido[r.id]
                      ) : (
                        <button type="button" className="texto" onClick={() => poner(r.id, sugerido[r.id]!)}>
                          Usar {sugerido[r.id]}
                        </button>
                      )}
                    </td>
                  )}
                  <td className="num">
                    <Cantidad valor={plan[r.id] ?? 0} paso={Math.max(1, Math.round(r.porHorno / 4))} cambiar={(n) => poner(r.id, n)} rotulo={r.nombre} />
                  </td>
                  {!manana && (
                    <td className="num">
                      <button
                        type="button"
                        className="fuerte"
                        disabled={!plan[r.id]}
                        onClick={() => hacer({ t: "hornear", fecha: HOY, ref: r.id, cant: plan[r.id]! }, `${plan[r.id]} de ${r.nombre.toLowerCase()} en vitrina.`) && poner(r.id, 0)}
                      >
                        Ya salió
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2>Lo que se necesita</h2>
          {pide.length === 0 && <p className="nota">Pon cantidades para ver los insumos.</p>}
          {faltan.length > 0 && <p className="mal">Con lo que hay no alcanza. <a href="#compras">Ver compras</a></p>}
          <ul className="pide">
            {pide.map((p) => {
              const u = insumo(e, p.ref)!.unidad;
              return (
                <li key={p.ref} className={p.falta ? "falta" : ""}>
                  <span>{nombre(e, p.ref)}</span>
                  <b>{medida(p.cant, u)}</b>
                  <small>{p.falta ? `Faltan ${medida(p.falta, u)}` : `Hay ${medida(p.hay, u)}`}</small>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {hornos.length > 0 && (
        <section>
          <h2>Turno de los hornos</h2>
          <p>Todo sale del horno a las {hora(hasta)} y se calcula hacia atrás. La primera mezcla empieza a las {hora(Math.min(...hornos.map((h) => h.mezcla)))}</p>
          <div className="turno" tabIndex={0} role="region" aria-label="Horario de los hornos">
            <div className="horas" aria-hidden="true">
              {marcas.map((m) => (
                <span key={m} style={{ left: x(m) }}>
                  {hora(m).replace(":00", "")}
                </span>
              ))}
            </div>
            {Array.from({ length: e.hornos }, (_, h) => (
              <div className="pista" key={h}>
                <b>Horno {h + 1}</b>
                <ol>
                  {hornos.filter((b) => b.horno === h).map((b) => (
                    <li key={b.entra} style={{ left: x(b.entra), width: `calc(${((b.sale - b.entra) / (hasta - desde)) * 100}% - 2px)` }} title={`${b.cant} ${receta(e, b.ref)!.nombre}: entra ${hora(b.entra)}, sale ${hora(b.sale)}`}>
                      <span>{receta(e, b.ref)!.nombre}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <details>
            <summary>Ver como lista</summary>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="num">Unidades</th>
                  <th>Mezclar</th>
                  <th>Al horno</th>
                  <th>Sale</th>
                </tr>
              </thead>
              <tbody>
                {[...hornos].sort((a, b) => a.mezcla - b.mezcla).map((b) => (
                  <tr key={`${b.horno}-${b.entra}`}>
                    <th scope="row">{receta(e, b.ref)!.nombre}</th>
                    <td className="num">{b.cant}</td>
                    <td>{hora(b.mezcla)}</td>
                    <td>{hora(b.entra)}, horno {b.horno + 1}</td>
                    <td>{hora(b.sale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}
    </>
  );
}
