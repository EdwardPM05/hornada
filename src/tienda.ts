import { useSyncExternalStore } from "react";
import { aplicar, Rechazo, type Accion } from "./motor/acciones";
import { hoyLocal } from "./motor/fechas";
import { leerEstado } from "./motor/guardado";
import { crearMuestra } from "./motor/muestra";
import type { Estado } from "./motor/tipos";

const CLAVE = "hornada";
export const HOY = hoyLocal();

interface Foto {
  estado: Estado;
  aviso: { texto: string; mal?: boolean; deshacer?: boolean } | null;
}

/** `propio` marca que ya se trabajó sobre los datos: desde ahí se conservan aunque cambie el día. */
let propio = false;
function leer(texto: string | null): Estado | null {
  try {
    const g = JSON.parse(texto ?? "null");
    if (g?.dia !== HOY && !g?.propio) return null;
    const e = leerEstado(g.estado);
    if (e) propio = !!g.propio;
    return e;
  } catch {
    return null; // guardado ilegible: se empieza de la muestra
  }
}
function abrir(): Estado {
  try {
    return leer(localStorage.getItem(CLAVE)) ?? crearMuestra(HOY);
  } catch {
    return crearMuestra(HOY); // navegador sin almacenamiento
  }
}

let foto: Foto = { estado: abrir(), aviso: null };
let pila: Estado[] = [];
let reloj = 0;
const oyentes = new Set<() => void>();

function poner(f: Foto, guardar = true) {
  const cambio = f.estado !== foto.estado;
  foto = f;
  clearTimeout(reloj);
  if (cambio && guardar) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ dia: HOY, propio, estado: f.estado }));
    } catch {
      foto = { ...f, aviso: { texto: "Este navegador ya no tiene espacio para guardar. Descarga una copia para no perder lo de hoy.", mal: true } };
    }
  }
  oyentes.forEach((o) => o());
  if (foto.aviso) reloj = window.setTimeout(() => poner({ ...foto, aviso: null }), foto.aviso.mal ? 9000 : 6000);
}

/** Ejecuta una acción. Devuelve false, y avisa por qué, si el motor la rechazó. */
export function hacer(a: Accion, listo?: string): boolean {
  try {
    const estado = aplicar(foto.estado, a);
    pila = [...pila.slice(-19), foto.estado];
    propio = true;
    poner({ estado, aviso: listo ? { texto: listo, deshacer: true } : foto.aviso });
    return true;
  } catch (err) {
    if (!(err instanceof Rechazo)) console.error(err);
    poner({ ...foto, aviso: { texto: err instanceof Rechazo ? err.message : "No se pudo guardar.", mal: true } });
    return false;
  }
}

export function deshacer() {
  const antes = pila.at(-1);
  if (!antes) return;
  pila = pila.slice(0, -1);
  poner({ estado: antes, aviso: { texto: "Deshecho.", deshacer: pila.length > 0 } });
}
export const cerrarAviso = () => poner({ ...foto, aviso: null });
export function reiniciar() {
  pila = [...pila.slice(-19), foto.estado];
  propio = false;
  poner({ estado: crearMuestra(HOY), aviso: { texto: "Volviste a los datos de muestra.", deshacer: true } });
}

/** Los datos viven solo en este navegador: la copia es la forma de llevarlos a otro o de recuperarlos. */
export function descargar(nombre: string, texto: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const guardarCopia = () => descargar(`hornada-${HOY}.json`, JSON.stringify(foto.estado), "application/json");
export async function abrirCopia(f: File) {
  let e: Estado | null = null;
  try {
    if (f.size < 60e6) e = leerEstado(JSON.parse(await f.text()));
  } catch {
    /* no es JSON */
  }
  if (!e) return poner({ ...foto, aviso: { texto: "Ese archivo no es una copia de Hornada o está dañado. No se cambió nada.", mal: true } });
  pila = [...pila.slice(-19), foto.estado];
  propio = true;
  poner({ estado: e, aviso: { texto: "Copia abierta.", deshacer: true } });
}

// Otra pestaña guardó algo: esta se pone al día en vez de pisarlo con lo suyo.
addEventListener("storage", (ev) => {
  if (ev.key !== CLAVE) return;
  const e = leer(ev.newValue);
  if (!e) return;
  pila = [];
  poner({ estado: e, aviso: foto.aviso }, false);
});
// La panadería trabaja de madrugada: si la app quedó abierta y cambió la fecha, se vuelve a cargar.
setInterval(() => hoyLocal() !== HOY && location.reload(), 30000);

export const useFoto = () => useSyncExternalStore((o) => (oyentes.add(o), () => oyentes.delete(o)), () => foto);
export const useEstado = () => useFoto().estado;
