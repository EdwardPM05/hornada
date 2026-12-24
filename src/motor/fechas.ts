/** Las fechas viajan como texto AAAA-MM-DD: se ordenan y comparan sin zonas horarias. */
const aUTC = (f: string) => Date.parse(`${f}T00:00:00Z`);

export const sumarDias = (f: string, n: number) => new Date(aUTC(f) + n * 864e5).toISOString().slice(0, 10);
export const diasEntre = (a: string, b: string) => Math.round((aUTC(b) - aUTC(a)) / 864e5);
export const diaSemana = (f: string) => new Date(aUTC(f)).getUTCDay();

export const hoyLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
export const nombreDia = (f: string) => DIAS[diaSemana(f)]!;
export const fechaLarga = (f: string) => `${nombreDia(f)} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
export const fechaCorta = (f: string) => `${Number(f.slice(8))} ${MESES[Number(f.slice(5, 7)) - 1]!.slice(0, 3)}`;

/** Minutos desde medianoche a "4:05 a. m."; los negativos son de la víspera. */
export function hora(min: number) {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}
