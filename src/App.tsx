import { useEffect, useState } from "react";
import { Almacen } from "./pantallas/Almacen";
import { Compras } from "./pantallas/Compras";
import { Hornear } from "./pantallas/Hornear";
import { Hoy } from "./pantallas/Hoy";
import { Numeros } from "./pantallas/Numeros";
import { Recetas } from "./pantallas/Recetas";
import { Vender } from "./pantallas/Vender";
import { cerrarAviso, deshacer, reiniciar, useFoto } from "./tienda";
import { Icono } from "./ui";

const PANTALLAS = {
  hoy: ["Hoy", Hoy],
  vender: ["Vender", Vender],
  hornear: ["Hornear", Hornear],
  almacen: ["Almacén", Almacen],
  recetas: ["Recetas", Recetas],
  compras: ["Compras", Compras],
  numeros: ["Números", Numeros],
} as const;
type Clave = keyof typeof PANTALLAS;
const leer = (): Clave => {
  const h = location.hash.slice(1);
  return h in PANTALLAS ? (h as Clave) : "hoy";
};

export function App() {
  const [clave, setClave] = useState(leer);
  const { aviso } = useFoto();
  useEffect(() => {
    const cambio = () => {
      setClave(leer());
      scrollTo(0, 0);
    };
    addEventListener("hashchange", cambio);
    return () => removeEventListener("hashchange", cambio);
  }, []);
  useEffect(() => {
    document.title = `${PANTALLAS[clave][0]} · Hornada`;
  }, [clave]);
  const Pantalla = PANTALLAS[clave][1];
  return (
    <>
      <nav className="menu" aria-label="Secciones">
        <strong className="logo">Hornada</strong>
        <ul>
          {(Object.keys(PANTALLAS) as Clave[]).map((k) => (
            <li key={k}>
              <a href={`#${k}`} aria-current={k === clave ? "page" : undefined}>
                <Icono n={k} />
                {PANTALLAS[k][0]}
              </a>
            </li>
          ))}
        </ul>
        <p className="muestra">
          Panadería de muestra, con datos inventados.{" "}
          <button type="button" className="texto" onClick={reiniciar}>
            Empezar de nuevo
          </button>
        </p>
      </nav>
      <main key={clave}>
        <Pantalla />
      </main>
      <div role="status" className="aviso-zona">
        {aviso && (
          <div className={`aviso${aviso.mal ? " mal" : ""}`}>
            <span>{aviso.texto}</span>
            {aviso.deshacer && (
              <button type="button" onClick={deshacer}>
                Deshacer
              </button>
            )}
            <button type="button" className="redondo" onClick={cerrarAviso} aria-label="Cerrar aviso">
              <Icono n="cerrar" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
