import { porVencer, stock } from "../motor/almacen";
import { sugerirCompras } from "../motor/compras";
import { fechaLarga, hora, sumarDias } from "../motor/fechas";
import { resumen } from "../motor/numeros";
import { programarHornos, requerimientos, sugerencia } from "../motor/produccion";
import { insumo, nombre } from "../motor/recetas";
import { HOY, useEstado } from "../tienda";
import { medida, pct, soles } from "../ui";

export function Hoy() {
  const e = useEstado();
  const manana = sumarDias(HOY, 1);
  const r = resumen(e, HOY, HOY);
  const antes = resumen(e, sumarDias(HOY, -7), sumarDias(HOY, -7));
  const plan = { ...sugerencia(e, manana), ...e.planes[manana] };
  const hornos = programarHornos(e, plan);
  const inicio = hornos.length ? Math.min(...hornos.map((h) => h.mezcla)) : null;
  const faltan = requerimientos(e, plan, manana).filter((x) => x.falta > 0);
  const vence = porVencer(e, HOY, 2).filter((l) => insumo(e, l.ref));
  const compra = sugerirCompras(e, HOY);
  const urge = compra.filter((c) => c.seAcaba && c.seAcaba <= sumarDias(HOY, 2));
  const camino = e.pedidos.filter((p) => p.estado === "camino");
  const vitrina = e.recetas.filter((x) => !x.base).map((x) => {
    const hizo = e.planes[HOY]?.[x.id] ?? 0;
    return { ...x, queda: stock(e.lotes, x.id, HOY), hizo };
  });
  const tope = Math.max(...vitrina.map((v) => Math.max(v.queda, v.hizo) / (v.porHorno || 1)));

  return (
    <>
      <header className="cabeza">
        <h1>{fechaLarga(HOY)}</h1>
        <p>
          Van <b>{soles(r.venta)}</b> en {r.tickets} ventas. El mismo día de la semana pasada cerró en {soles(antes.venta)}.
        </p>
      </header>
      <div className="dos">
        <section>
          <h2>Por hacer</h2>
          <ul className="tareas">
            {vence.map((l) => (
              <li key={l.id} className={l.quedan < 0 ? "urgente" : ""}>
                <a href="#almacen">
                  <b>
                    {nombre(e, l.ref)} {l.quedan < 0 ? "ya venció" : l.quedan === 0 ? "vence hoy" : l.quedan === 1 ? "vence mañana" : `vence en ${l.quedan} días`}
                  </b>
                  Quedan {medida(l.cant, insumo(e, l.ref)!.unidad)}, {soles(l.cant * l.costo)}
                </a>
              </li>
            ))}
            {urge.length > 0 && (
              <li className="urgente">
                <a href="#compras">
                  <b>Comprar hoy: {urge.map((u) => nombre(e, u.ref).toLowerCase()).join(", ")}</b>
                  No alcanza para pasado mañana
                </a>
              </li>
            )}
            {faltan.length > 0 && (
              <li className="urgente">
                <a href="#hornear">
                  <b>Falta para la hornada de mañana</b>
                  {faltan.map((f) => `${nombre(e, f.ref)}: ${medida(f.falta, insumo(e, f.ref)!.unidad)}`).join(" · ")}
                </a>
              </li>
            )}
            {camino.map((p) => (
              <li key={p.id}>
                <a href="#compras">
                  <b>Recibir pedido de {p.proveedor}</b>
                  {p.llega <= HOY ? "Llega hoy" : `Llega el ${fechaLarga(p.llega)}`}
                </a>
              </li>
            ))}
            {inicio !== null && (
              <li>
                <a href="#hornear">
                  <b>
                    Empezar a mezclar a las {hora(inicio)}
                    {inicio < 0 ? " de esta noche" : ""}
                  </b>
                  {hornos.length} horneadas para abrir a las {hora(e.apertura)}
                </a>
              </li>
            )}
          </ul>
        </section>
        <section>
          <h2>En vitrina</h2>
          <ul className="vitrina">
            {vitrina.map((v) => (
              <li key={v.id}>
                <span>{v.nombre}</span>
                <span className="riel" aria-hidden="true">
                  <i style={{ width: `${(v.hizo / v.porHorno / tope) * 100}%` }} />
                  <i className="queda" style={{ width: `${(v.queda / v.porHorno / tope) * 100}%` }} />
                </span>
                <b>{v.queda}</b>
              </li>
            ))}
          </ul>
          <p className="nota">Amarillo: lo que queda. Gris: lo que se horneó hoy. La barra se mide en horneadas.</p>
          {r.venta > 0 && <p>De cada venta de hoy, {pct((r.venta - r.costo) / r.venta)} queda después de pagar los insumos.</p>}
        </section>
      </div>
    </>
  );
}
