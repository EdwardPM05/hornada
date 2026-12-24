import { useEffect, useRef, type ReactNode } from "react";
import { FOTOS } from "./datos/fotos";
import type { Unidad } from "./motor/tipos";

export const soles = (n: number, dec = 2) => `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
export const pct = (n: number) => `${Math.round(n * 100)} %`;

/** 1500 g → "1.5 kg"; 12 u → "12". */
export function medida(n: number, u: Unidad | "pan" = "pan") {
  const f = (x: number, d: number) => x.toLocaleString("es-PE", { maximumFractionDigits: d });
  if (u === "g") return n >= 1000 ? `${f(n / 1000, 1)} kg` : `${f(n, 0)} g`;
  if (u === "ml") return n >= 1000 ? `${f(n / 1000, 1)} L` : `${f(n, 0)} ml`;
  return f(n, 0);
}

const TRAZOS: Record<string, string> = {
  hoy: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  vender: "M3 9l2-5h14l2 5M4 9v11h16V9M4 9h16M9 20v-6h6v6",
  hornear: "M3 5h18v15H3zM3 9h18M6.500 13h11v4h-11zM7 7h.01M11 7h.01",
  almacen: "M3 8l9-5 9 5v12H3zM8 20v-7h8v7M8 16.500h8",
  recetas: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
  compras: "M2 7h12v10H2zM14 10h4l4 4v3h-8M6.500 17a2 2 0 1 0 .01 0M17.500 17a2 2 0 1 0 .01 0",
  numeros: "M4 20V11M10 20V4M16 20v-7M21 20H2",
  mas: "M12 5v14M5 12h14",
  menos: "M5 12h14",
  cerrar: "M6 6l12 12M18 6L6 18",
};
export const Icono = ({ n }: { n: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={TRAZOS[n]} />
  </svg>
);

/** Foto de un producto. Las bases, como la masa madre, no tienen. */
export const Foto = ({ id, className }: { id: string; className?: string }) =>
  FOTOS[id] ? <img src={`${import.meta.env.BASE_URL}fotos/${FOTOS[id].archivo}.webp`} alt="" className={className} loading="lazy" decoding="async" width="640" height="480" /> : null;
export const Credito = ({ id }: { id: string }) => {
  const f = FOTOS[id];
  return f ? (
    <small className="credito">
      Foto: <a href={f.pagina} target="_blank" rel="noreferrer">{f.autor}</a>, <a href={f.lic_url} target="_blank" rel="noreferrer">{f.licencia}</a>
    </small>
  ) : null;
};

export function Cantidad({ valor, cambiar, paso = 1, max = 99999, rotulo }: { valor: number; cambiar: (n: number) => void; paso?: number; max?: number; rotulo: string }) {
  const poner = (n: number) => cambiar(Math.max(0, Math.min(max, Math.round(n) || 0)));
  return (
    <span className="cantidad">
      <button type="button" onClick={() => poner(valor - paso)} disabled={valor <= 0} aria-label={`Quitar ${paso}: ${rotulo}`}>
        <Icono n="menos" />
      </button>
      <input inputMode="numeric" value={valor} onChange={(e) => poner(Number(e.target.value.replace(/\D/g, "")))} onFocus={(e) => e.target.select()} aria-label={rotulo} />
      <button type="button" onClick={() => poner(valor + paso)} disabled={valor >= max} aria-label={`Agregar ${paso}: ${rotulo}`}>
        <Icono n="mas" />
      </button>
    </span>
  );
}

/** Ventana sobre <dialog>: el navegador se encarga del foco y de cerrar con Escape. */
export function Ventana({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={cerrar} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="titulo-ventana">
      <div className="ventana">
        <header>
          <h2 id="titulo-ventana">{titulo}</h2>
          <button type="button" className="redondo" onClick={() => ref.current?.close()} aria-label="Cerrar">
            <Icono n="cerrar" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
