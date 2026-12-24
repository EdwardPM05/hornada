import { useSyncExternalStore } from "react";
import { aplicar, Rechazo, type Accion } from "./motor/acciones";
import { hoyLocal } from "./motor/fechas";
import { crearMuestra } from "./motor/muestra";
import type { Estado } from "./motor/tipos";

const CLAVE = "hornada";
export const HOY = hoyLocal();

interface Foto {
  estado: Estado;
  aviso: { texto: string; mal?: boolean; deshacer?: boolean } | null;
}

function abrir(): Estado {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    if (g?.dia === HOY) return g.estado;
  } catch {
    /* guardado ilegible o navegador sin almacenamiento: se empieza de la muestra */
  }
  return crearMuestra(HOY);
}

let foto: Foto = { estado: abrir(), aviso: null };
let anterior: Estado | null = null;
let reloj = 0;
const oyentes = new Set<() => void>();

function poner(f: Foto) {
  const cambio = f.estado !== foto.estado;
  foto = f;
  oyentes.forEach((o) => o());
  clearTimeout(reloj);
  if (f.aviso) reloj = window.setTimeout(() => poner({ ...foto, aviso: null }), 6000);
  if (!cambio) return;
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ dia: HOY, estado: f.estado }));
  } catch {
    /* sin espacio: la sesión sigue en memoria */
  }
}

/** Ejecuta una acción. Devuelve false, y avisa por qué, si el motor la rechazó. */
export function hacer(a: Accion, listo?: string): boolean {
  try {
    const estado = aplicar(foto.estado, a);
    anterior = foto.estado;
    poner({ estado, aviso: listo ? { texto: listo, deshacer: true } : foto.aviso });
    return true;
  } catch (err) {
    if (!(err instanceof Rechazo)) console.error(err);
    poner({ ...foto, aviso: { texto: err instanceof Error ? err.message : "No se pudo guardar.", mal: true } });
    return false;
  }
}

export function deshacer() {
  if (!anterior) return;
  poner({ estado: anterior, aviso: { texto: "Deshecho." } });
  anterior = null;
}
export const cerrarAviso = () => poner({ ...foto, aviso: null });
export function reiniciar() {
  anterior = foto.estado;
  poner({ estado: crearMuestra(HOY), aviso: { texto: "Volviste a los datos de muestra.", deshacer: true } });
}

export const useFoto = () => useSyncExternalStore((o) => (oyentes.add(o), () => oyentes.delete(o)), () => foto);
export const useEstado = () => useFoto().estado;
